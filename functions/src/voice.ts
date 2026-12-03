// GET /api/speech, POST /api/tts, POST /api/stt (docs/DESIGN.md §15). Platform-agnostic like chat.ts:
// the Vite dev server calls these on localhost; a Cloud Function can call the same functions later.
import type { Lang } from "../../web/src/shared/types.ts";
import { LANGS } from "../../web/src/shared/types.ts";
import type { SpeechClient } from "./ai/speech.ts";
import { BadRequest } from "./chat.ts";

export interface SpeechConfig {
  /** Languages read aloud by the server voice; the browser uses its own voice for the rest. */
  tts: Lang[];
  /** Languages the server transcribes; the browser uses its own recognizer for the rest. */
  stt: Lang[];
}

export function speechConfig(speech: SpeechClient | null): SpeechConfig {
  return speech ? { tts: speech.langs, stt: speech.langs } : { tts: [], stt: [] };
}

function parseLang(v: unknown): Lang {
  if (!LANGS.includes(v as Lang)) throw new BadRequest("lang must be one of " + LANGS.join(", "));
  return v as Lang;
}

/** Guide steps are read again and again: keep recent audio so each is fetched once. */
const ttsCache = new Map<string, Uint8Array>();
const TTS_CACHE_MAX = 300;

/** Returns MP3 audio, or null when this language should use the device voice. */
export async function handleTts(body: unknown, speech: SpeechClient | null): Promise<Uint8Array | null> {
  const b = (body ?? {}) as Record<string, unknown>;
  const lang = parseLang(b.lang);
  const text = typeof b.text === "string" ? b.text.trim() : "";
  if (!text) throw new BadRequest("text is required");
  if (text.length > 1200) throw new BadRequest("text too long");
  if (!speech || !speech.langs.includes(lang)) return null;

  const key = `${lang}\u0000${text}`;
  const hit = ttsCache.get(key);
  if (hit) {
    ttsCache.delete(key); // re-insert: most recently used last
    ttsCache.set(key, hit);
    return hit;
  }
  const audio = await speech.synthesize(text, lang);
  ttsCache.set(key, audio);
  if (ttsCache.size > TTS_CACHE_MAX) ttsCache.delete(ttsCache.keys().next().value!);
  return audio;
}

/** Returns what was said, or null when this language should use the device recognizer. */
export async function handleStt(langParam: string | null, wav: Uint8Array, speech: SpeechClient | null): Promise<string | null> {
  const lang = parseLang(langParam);
  // A WAV file starts with "RIFF....WAVE".
  const isWav = wav.length > 44 && String.fromCharCode(...wav.subarray(0, 4)) === "RIFF" && String.fromCharCode(...wav.subarray(8, 12)) === "WAVE";
  if (!isWav) throw new BadRequest("body must be a WAV recording");
  if (!speech || !speech.langs.includes(lang)) return null;
  return (await speech.transcribe(wav, lang)).slice(0, 500);
}
