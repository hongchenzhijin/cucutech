// Localhost only: serves POST /api/chat from inside the Vite dev server, so `npm run dev`
// starts the website and the chat server together. The AI key is read here (server side)
// from functions/.env.local and never reaches the browser.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { BrandFacts, BrandId, Guide } from "../../web/src/shared/types.ts";
import { createLlmClient } from "./ai/openAiCompatible.ts";
import { createSpeechClient, type SpeechEnv } from "./ai/speech.ts";
import { BadRequest, handleChat, parseRequest } from "./chat.ts";
import { RateLimiter } from "./safety.ts";
import { handleStt, handleTts, speechConfig } from "./voice.ts";

export interface DevOptions {
  guidesDir: string;
  env: SpeechEnv;
}

function loadGuides(dir: string): Guide[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as Guide);
}

function loadBrandFacts(dir: string, brand: BrandId): BrandFacts | null {
  const file = join(dir, "brands", `${brand}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as BrandFacts) : null;
}

async function readBody(req: IncomingMessage, limit = 3_000_000): Promise<string> {
  return (await readBytes(req, limit)).toString("utf8");
}

function readBytes(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        reject(new BadRequest("request too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export function createChatMiddleware(opts: DevOptions) {
  const llm = createLlmClient(opts.env);
  const speech = createSpeechClient(opts.env);
  const limiter = new RateLimiter(60);
  // Read-aloud runs on every guide step, so voice gets a bigger allowance than chat.
  const voiceLimiter = new RateLimiter(600);
  console.log(llm ? `[cucutech] /api/chat ready, AI model: ${llm.name}` : "[cucutech] /api/chat ready, no LLM_API_KEY: offline answers only");
  console.log(
    speech
      ? `[cucutech] /api/tts + /api/stt ready for ${speech.langs.join(", ")} (${opts.env.SPEECH_TTS_MODEL}, ${opts.env.SPEECH_STT_MODEL}); other languages use the device voice`
      : "[cucutech] no SPEECH_* settings: the device voice is used for read-aloud and voice input",
  );

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const send = (status: number, body: unknown) => {
      res.statusCode = status;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify(body));
    };
    const voiceError = (e: unknown) => {
      if (e instanceof BadRequest || e instanceof SyntaxError) return send(400, { error: e.message });
      console.error("[cucutech] voice error:", e instanceof Error ? e.message : e);
      send(502, { error: "voice failed" });
    };

    if (url.pathname === "/api/speech") return send(200, speechConfig(speech));

    if (url.pathname === "/api/tts" || url.pathname === "/api/stt") {
      if (req.method !== "POST") return send(405, { error: "POST only" });
      if (!voiceLimiter.allow(req.socket.remoteAddress ?? "local")) return send(429, { error: "too many requests, try again later" });
      try {
        if (url.pathname === "/api/tts") {
          const audio = await handleTts(JSON.parse(await readBody(req, 10_000)), speech);
          if (!audio) return send(204, null); // use the device voice
          res.statusCode = 200;
          res.setHeader("Content-Type", "audio/mpeg");
          res.setHeader("Cache-Control", "private, max-age=86400");
          return res.end(audio);
        }
        const text = await handleStt(url.searchParams.get("lang"), await readBytes(req, 2_000_000), speech);
        return text === null ? send(204, null) : send(200, { text });
      } catch (e) {
        return voiceError(e);
      }
    }

    if (url.pathname !== "/api/chat") return next();
    if (req.method !== "POST") return send(405, { error: "POST only" });
    if (!limiter.allow(req.socket.remoteAddress ?? "local")) return send(429, { error: "too many messages, try again later" });
    try {
      const request = parseRequest(JSON.parse(await readBody(req)));
      const response = await handleChat(request, {
        guides: loadGuides(opts.guidesDir),
        brandFacts: (b) => loadBrandFacts(opts.guidesDir, b),
        llm,
        today: new Date().toISOString().slice(0, 10),
      });
      send(200, response);
    } catch (e) {
      if (e instanceof BadRequest || e instanceof SyntaxError) return send(400, { error: e.message });
      console.error("[cucutech] chat error:", e instanceof Error ? e.message : e);
      send(500, { error: "chat failed" });
    }
  };
}
