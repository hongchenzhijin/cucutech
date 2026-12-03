// Speech in and out through the provider (ILMU's ilmu-tts / ilmu-asr, or anything else with
// OpenAI-style /audio/speech and /audio/transcriptions). Like the chat client, the key stays here.
import type { Lang } from "../../../web/src/shared/types.ts";
import { LANGS } from "../../../web/src/shared/types.ts";
import type { LlmEnv } from "./LlmClient.ts";

export interface SpeechEnv extends LlmEnv {
  SPEECH_TTS_MODEL?: string;
  SPEECH_STT_MODEL?: string;
  /** Optional voice name; ILMU has a default, OpenAI needs one (e.g. "alloy"). */
  SPEECH_VOICE?: string;
  /** Comma-separated languages to serve, e.g. "zh,ms,en". Others use the device's own voice. */
  SPEECH_LANGS?: string;
}

export interface SpeechClient {
  /** Languages this provider speaks and understands well enough for elders. */
  readonly langs: Lang[];
  /** Returns MP3 audio of the text, read a little slower than normal. */
  synthesize(text: string, lang: Lang): Promise<Uint8Array>;
  /** Returns what was said in a WAV recording ("" if nothing). */
  transcribe(wav: Uint8Array, lang: Lang): Promise<string>;
}

export function createSpeechClient(env: SpeechEnv): SpeechClient | null {
  const key = env.LLM_API_KEY?.trim();
  const tts = env.SPEECH_TTS_MODEL?.trim();
  const stt = env.SPEECH_STT_MODEL?.trim();
  if (!key || !tts || !stt) return null;
  const langs = (env.SPEECH_LANGS ?? "")
    .split(",")
    .map((l) => l.trim())
    .filter((l): l is Lang => LANGS.includes(l as Lang));
  if (!langs.length) return null;
  const baseUrl = (env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, "");
  return new OpenAiStyleSpeech(baseUrl, key, tts, stt, env.SPEECH_VOICE?.trim() || undefined, langs);
}

class OpenAiStyleSpeech implements SpeechClient {
  readonly langs: Lang[];
  private readonly baseUrl: string;
  private readonly key: string;
  private readonly ttsModel: string;
  private readonly sttModel: string;
  private readonly voice: string | undefined;

  constructor(baseUrl: string, key: string, ttsModel: string, sttModel: string, voice: string | undefined, langs: Lang[]) {
    this.baseUrl = baseUrl;
    this.key = key;
    this.ttsModel = ttsModel;
    this.sttModel = sttModel;
    this.voice = voice;
    this.langs = langs;
  }

  async synthesize(text: string, _lang: Lang): Promise<Uint8Array> {
    const res = await fetch(`${this.baseUrl}/audio/speech`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.key}` },
      // speed 0.9: a little slower for elders, same as the device voice.
      body: JSON.stringify({ model: this.ttsModel, input: text, speed: 0.9, response_format: "mp3", ...(this.voice ? { voice: this.voice } : {}) }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`speech provider returned ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  }

  async transcribe(wav: Uint8Array, lang: Lang): Promise<string> {
    const form = new FormData();
    form.append("model", this.sttModel);
    form.append("language", lang); // a hint; ILMU detects the language itself
    form.append("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "speech.wav");
    const res = await fetch(`${this.baseUrl}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.key}` },
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`speech provider returned ${res.status}`);
    const data = (await res.json()) as { text?: string };
    return (data.text ?? "").trim();
  }
}
