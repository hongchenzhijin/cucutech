// Read aloud and voice input (docs/DESIGN.md §15).
// For languages the server voice covers (ILMU: zh, ms, en), audio comes from /api/tts and speech is
// recorded here and sent to /api/stt. Other languages (Tamil for now), or when the server voice is
// unavailable, use the browser's own Web Speech API. The AI key never reaches the browser.
import type { Lang } from "../shared/types.ts";
import { apiFetch } from "./api.ts";

const TAG: Record<Lang, string> = { zh: "zh-CN", ms: "ms-MY", ta: "ta-IN", en: "en-GB" };

// ---------- Which languages the server voice covers ----------

interface SpeechConfig {
  tts: Lang[];
  stt: Lang[];
}
const NO_SERVER: SpeechConfig = { tts: [], stt: [] };
let configPromise: Promise<SpeechConfig> | null = null;

function serverConfig(): Promise<SpeechConfig> {
  configPromise ??= apiFetch("/api/speech")
    .then((r) => (r.ok ? (r.json() as Promise<SpeechConfig>) : NO_SERVER))
    .catch(() => NO_SERVER);
  return configPromise;
}
// After a server failure, use the device voice for the rest of the visit instead of failing again.
let serverTtsBroken = false;
let serverSttBroken = false;

// ---------- Read aloud ----------

function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const prefix = TAG[lang].slice(0, 2);
  return voices.find((v) => v.lang.replace("_", "-") === TAG[lang]) ?? voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
}

function canSpeakOnDevice(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function canSpeak(): boolean {
  return typeof window !== "undefined" && (canSpeakOnDevice() || typeof Audio !== "undefined");
}

function speakOnDevice(text: string, lang: Lang): void {
  if (!canSpeakOnDevice()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = TAG[lang];
  const voice = pickVoice(lang);
  if (voice) u.voice = voice;
  u.rate = 0.9; // a little slower for elders
  synth.speak(u);
}

/** One shared <audio> element: phones only let a page play sound on an element a tap has "unlocked". */
let player: HTMLAudioElement | null = null;
function audioPlayer(): HTMLAudioElement {
  if (!player) {
    player = new Audio();
    player.preload = "auto";
  }
  return player;
}
// A tiny silent WAV, played once on the first tap so later read-aloud can start without a tap.
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
if (typeof window !== "undefined") {
  const unlock = () => {
    const p = audioPlayer();
    if (!p.src) {
      p.src = SILENCE;
      p.play().catch(() => {});
    }
    window.removeEventListener("pointerdown", unlock, true);
  };
  window.addEventListener("pointerdown", unlock, true);
}

/** Recent audio by language + text, as object URLs, so a step is fetched once. */
const audioCache = new Map<string, Promise<string | null>>();
const AUDIO_CACHE_MAX = 60;

function fetchAudio(text: string, lang: Lang): Promise<string | null> {
  const key = `${lang}\u0000${text}`;
  let hit = audioCache.get(key);
  if (!hit) {
    hit = apiFetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang }) })
      .then(async (r) => {
        if (r.status === 204) return null; // server says: use the device voice
        if (!r.ok) throw new Error(`tts ${r.status}`);
        return URL.createObjectURL(await r.blob());
      })
      .catch(() => {
        serverTtsBroken = true;
        audioCache.delete(key);
        return null;
      });
    audioCache.set(key, hit);
    if (audioCache.size > AUDIO_CACHE_MAX) {
      const [oldKey, oldUrl] = audioCache.entries().next().value!;
      audioCache.delete(oldKey);
      oldUrl.then((u) => u && URL.revokeObjectURL(u));
    }
  }
  return hit;
}

let speakToken = 0;

export function speak(text: string, lang: Lang): void {
  if (!text) return;
  const token = ++speakToken;
  stopPlayback();
  void (async () => {
    const cfg = await serverConfig();
    const url = !serverTtsBroken && cfg.tts.includes(lang) ? await fetchAudio(text, lang) : null;
    if (token !== speakToken) return; // stopped, or something newer is being said
    if (!url) return speakOnDevice(text, lang);
    const p = audioPlayer();
    p.src = url;
    p.play().catch(() => {
      if (token === speakToken) speakOnDevice(text, lang);
    });
  })();
}

/** Starts fetching the audio for text that will probably be read next (e.g. the next guide step). */
export function preloadSpeech(text: string, lang: Lang): void {
  if (!text || serverTtsBroken) return;
  void serverConfig().then((cfg) => {
    if (cfg.tts.includes(lang)) void fetchAudio(text, lang);
  });
}

function stopPlayback(): void {
  if (player && !player.paused) player.pause();
  if (canSpeakOnDevice()) window.speechSynthesis.cancel();
}

export function stopSpeaking(): void {
  speakToken++;
  stopPlayback();
}

// ---------- Voice input ----------

type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function recognitionCtor(): (new () => Recognition) | undefined {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

function canRecord(): boolean {
  return typeof window !== "undefined" && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== "undefined";
}

/** Voice input needs a secure page (https or localhost) and either a microphone recorder or Chrome's recognizer. */
export function canListen(): boolean {
  return typeof window !== "undefined" && window.isSecureContext && (canRecord() || !!recognitionCtor());
}

export interface Listening {
  result: Promise<string>;
  stop(): void;
}

/** Listens once; resolves with what was heard ("" if nothing). Stops after 12 s (PLAN.md D15). */
export function listen(lang: Lang): Listening {
  stopSpeaking();
  let stopNow: () => void = () => {};
  let stopped = false;
  const result = (async () => {
    const cfg = await serverConfig();
    const useServer = !serverSttBroken && cfg.stt.includes(lang) && canRecord();
    if (!useServer && !recognitionCtor()) throw new Error("unsupported");
    const l = useServer ? recordAndTranscribe(lang) : listenOnDevice(lang);
    stopNow = l.stop;
    if (stopped) l.stop();
    return l.result;
  })();
  return {
    result,
    stop: () => {
      stopped = true;
      stopNow();
    },
  };
}

function listenOnDevice(lang: Lang): Listening {
  const Ctor = recognitionCtor()!;
  const rec = new Ctor();
  rec.lang = TAG[lang];
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.continuous = false;
  let heard = "";
  const result = new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => rec.stop(), 12_000);
    rec.onresult = (e) => {
      heard = Array.from(e.results).map((r) => r[0]?.transcript ?? "").join(" ").trim();
    };
    rec.onerror = (e) => {
      clearTimeout(timer);
      if (e.error === "no-speech" || e.error === "aborted") resolve("");
      else reject(new Error(e.error));
    };
    rec.onend = () => {
      clearTimeout(timer);
      resolve(heard);
    };
    rec.start();
  });
  return { result, stop: () => rec.stop() };
}

// Elders pause while thinking: wait 2 s of quiet after speech before stopping (Android uses 2.5 s).
const MAX_MS = 12_000;
const NO_SPEECH_MS = 7_000;
const SILENCE_AFTER_SPEECH_MS = 2_000;
const TARGET_RATE = 16_000;

/** Records from the microphone until the person stops talking, then sends a WAV to /api/stt. */
function recordAndTranscribe(lang: Lang): Listening {
  let finished = false;
  // Replaced once recording starts; a stop before then is remembered in `finished`.
  let finish: () => void = () => {
    finished = true;
  };
  const result = (async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(stream);
    // ScriptProcessor is old but works in every browser, including Safari on iPhone.
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const chunks: Float32Array[] = [];
    const start = performance.now();
    let noiseFloor = 0;
    let frames = 0;
    let heardSpeech = false;
    let lastLoud = start;

    await new Promise<void>((resolve) => {
      finish = () => {
        if (finished) return;
        finished = true;
        resolve();
      };
      if (finished) resolve();
      proc.onaudioprocess = (e) => {
        const data = e.inputBuffer.getChannelData(0);
        chunks.push(new Float32Array(data));
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
        const rms = Math.sqrt(sum / data.length);
        const now = performance.now();
        // The first ~0.3 s sets the room's noise level; speech is clearly louder than that. The cap
        // keeps someone who starts talking at once from being taken as "noise".
        if (frames++ < 3) noiseFloor = Math.max(noiseFloor, rms);
        if (rms > Math.max(0.015, Math.min(noiseFloor * 2.5, 0.05))) {
          heardSpeech = true;
          lastLoud = now;
        }
        const elapsed = now - start;
        if (elapsed > MAX_MS || (!heardSpeech && elapsed > NO_SPEECH_MS) || (heardSpeech && now - lastLoud > SILENCE_AFTER_SPEECH_MS)) finish();
      };
      source.connect(proc);
      proc.connect(ctx.destination); // needed for the processor to run; it outputs silence
    });

    proc.onaudioprocess = null;
    source.disconnect();
    proc.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    const rate = ctx.sampleRate;
    void ctx.close();
    if (!heardSpeech) return "";

    const wav = encodeWav(downsample(chunks, rate, TARGET_RATE), TARGET_RATE);
    try {
      const r = await apiFetch(`/api/stt?lang=${lang}`, { method: "POST", headers: { "Content-Type": "audio/wav" }, body: wav });
      if (!r.ok) throw new Error(`stt ${r.status}`);
      if (r.status === 204) return "";
      return ((await r.json()) as { text?: string }).text?.trim() ?? "";
    } catch {
      // The recording is gone; ask them to say it again, and use the device recognizer next time.
      serverSttBroken = true;
      return "";
    }
  })();
  return { result, stop: () => finish() };
}

function downsample(chunks: Float32Array[], from: number, to: number): Float32Array {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const input = new Float32Array(total);
  let o = 0;
  for (const c of chunks) {
    input.set(c, o);
    o += c.length;
  }
  if (from <= to) return input;
  const ratio = from / to;
  const out = new Float32Array(Math.floor(total / ratio));
  for (let i = 0; i < out.length; i++) {
    // Average the samples that fall into this output sample (a simple low-pass).
    const a = Math.floor(i * ratio);
    const b = Math.min(total, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = a; j < b; j++) sum += input[j];
    out[i] = sum / Math.max(1, b - a);
  }
  return out;
}

function encodeWav(samples: Float32Array, rate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const text = (at: number, s: string) => [...s].forEach((ch, i) => v.setUint8(at + i, ch.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  v.setUint32(16, 16, true); // fmt chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); // bytes per second
  v.setUint16(32, 2, true); // bytes per sample
  v.setUint16(34, 16, true); // bits per sample
  text(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}
