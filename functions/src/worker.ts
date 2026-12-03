// The deployed AI server: a Cloudflare Worker (free plan, no card; PLAN.md Q9, D39). It serves the
// same handlers as the localhost dev server (devMiddleware.ts) and adds two things the public site needs:
// a Firebase ID-token check (every visitor has at least an anonymous Firebase account) and CORS for the
// Firebase Hosting origins. The AI key is a Worker secret (`wrangler secret put LLM_API_KEY`).
import { createRemoteJWKSet, jwtVerify } from "jose";
import { createLlmClient } from "./ai/openAiCompatible.ts";
import type { LlmClient } from "./ai/LlmClient.ts";
import { createSpeechClient, type SpeechClient, type SpeechEnv } from "./ai/speech.ts";
import { BadRequest, handleChat, parseRequest } from "./chat.ts";
import { RateLimiter } from "./safety.ts";
import { handleStt, handleTts, speechConfig } from "./voice.ts";
import { BRAND_FACTS, GUIDES } from "./generated/guides.ts";

export interface Env extends SpeechEnv {
  /** Static files in functions/public: the CucuHelp APK (Firebase's free plan refuses APK files). */
  ASSETS: { fetch(req: Request): Promise<Response> };
  /** Firebase project id; ID tokens must be issued for it. */
  FIREBASE_PROJECT_ID: string;
  /** Comma-separated origins allowed to call the API, e.g. https://cucutech.web.app */
  ALLOWED_ORIGINS: string;
}

// Google's public keys for Firebase ID tokens; jose caches them inside the Worker.
const FIREBASE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

// Per Worker instance, so these are soft limits; they stop one runaway page, not a determined attacker.
const chatLimiter = new RateLimiter(60);
const voiceLimiter = new RateLimiter(600); // read-aloud runs on every guide step

let clients: { llm: LlmClient | null; speech: SpeechClient | null } | null = null;
function getClients(env: Env) {
  clients ??= { llm: createLlmClient(env), speech: createSpeechClient(env) };
  return clients;
}

/** Returns the Firebase uid of a valid ID token, or null. */
async function verifyUser(req: Request, env: Env): Promise<string | null> {
  const m = /^Bearer (.+)$/.exec(req.headers.get("Authorization") ?? "");
  if (!m || !env.FIREBASE_PROJECT_ID) return null;
  try {
    const { payload } = await jwtVerify(m[1], FIREBASE_KEYS, {
      issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,
      audience: env.FIREBASE_PROJECT_ID,
      algorithms: ["RS256"],
    });
    return typeof payload.sub === "string" && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

function corsHeaders(req: Request, env: Env): Headers {
  const origin = req.headers.get("Origin") ?? "";
  const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((o) => o.trim());
  const h = new Headers({ Vary: "Origin" });
  if (origin && allowed.includes(origin)) {
    h.set("Access-Control-Allow-Origin", origin);
    h.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    h.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
    h.set("Access-Control-Max-Age", "86400");
  }
  return h;
}

async function readBytes(req: Request, limit: number): Promise<Uint8Array> {
  if (Number(req.headers.get("Content-Length") ?? 0) > limit) throw new BadRequest("request too large");
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > limit) throw new BadRequest("request too large");
  return bytes;
}

async function readJson(req: Request, limit: number): Promise<unknown> {
  return JSON.parse(new TextDecoder().decode(await readBytes(req, limit)));
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(req, env);
    const json = (status: number, body: unknown) => {
      const h = new Headers(cors);
      h.set("Content-Type", "application/json; charset=utf-8");
      return new Response(JSON.stringify(body), { status, headers: h });
    };
    const empty = (status: number) => new Response(null, { status, headers: cors });

    if (req.method === "OPTIONS") return empty(204);
    const path = new URL(req.url).pathname;

    if (path === "/downloads/cucuhelp.apk") {
      const file = await env.ASSETS.fetch(req);
      const h = new Headers(file.headers);
      h.set("Access-Control-Allow-Origin", "*"); // the site's "is it ready" check is a cross-origin HEAD
      if (file.ok) {
        h.set("Content-Type", "application/vnd.android.package-archive");
        h.set("Content-Disposition", 'attachment; filename="CucuHelp.apk"');
        h.set("Cache-Control", "no-cache");
      }
      return new Response(file.body, { status: file.status, headers: h });
    }

    const { llm, speech } = getClients(env);

    // Which languages the server voice covers; public, holds no secrets.
    if (path === "/api/speech") return json(200, speechConfig(speech));
    if (path !== "/api/chat" && path !== "/api/tts" && path !== "/api/stt") return json(404, { error: "not found" });
    if (req.method !== "POST") return json(405, { error: "POST only" });

    const uid = await verifyUser(req, env);
    if (!uid) return json(401, { error: "sign-in required" });

    try {
      if (path === "/api/tts") {
        if (!voiceLimiter.allow(uid)) return json(429, { error: "too many requests, try again later" });
        const audio = await handleTts(await readJson(req, 10_000), speech);
        if (!audio) return empty(204); // use the device voice
        const h = new Headers(cors);
        h.set("Content-Type", "audio/mpeg");
        h.set("Cache-Control", "private, max-age=86400");
        return new Response(audio as Uint8Array<ArrayBuffer>, { status: 200, headers: h });
      }
      if (path === "/api/stt") {
        if (!voiceLimiter.allow(uid)) return json(429, { error: "too many requests, try again later" });
        const text = await handleStt(new URL(req.url).searchParams.get("lang"), await readBytes(req, 2_000_000), speech);
        return text === null ? empty(204) : json(200, { text });
      }
      if (!chatLimiter.allow(uid)) return json(429, { error: "too many messages, try again later" });
      const request = parseRequest(await readJson(req, 3_000_000));
      const response = await handleChat(request, {
        guides: GUIDES,
        brandFacts: (b) => BRAND_FACTS[b] ?? null,
        llm,
        today: new Date().toISOString().slice(0, 10),
      });
      return json(200, response);
    } catch (e) {
      if (e instanceof BadRequest || e instanceof SyntaxError) return json(400, { error: e.message });
      console.error(`[cucutech] ${path} error:`, e instanceof Error ? e.message : e);
      return json(path === "/api/chat" ? 500 : 502, { error: path === "/api/chat" ? "chat failed" : "voice failed" });
    }
  },
};
