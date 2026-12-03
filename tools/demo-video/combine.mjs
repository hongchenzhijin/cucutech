// Joins the website demo and the CucuHelp phone-app recording into one video with one look:
//   title card → part 1: website, 3 questions (from cucutech-demo-30s.mp4, its own title/end cards cut)
//   → "Part 2" card → part 2: the real phone recording inside the same phone frame and caption panel
//   → one end card.
//
//   node combine.mjs        → docs/demo/cucutech-demo.mp4
//
// Needs docs/demo/cucutech-demo-30s.mp4 (node record.mjs && node edit.mjs) and the phone screen recording
// (vivo screen recorder, with sound) in docs/demo/. Another take: APP=<file name> node combine.mjs, then
// re-check APP_SEGS / CAPTIONS / TAPS / TTS below against it (they are seconds in the recording).
// The stage CSS is the one in record.mjs; keep the two in step.

import { chromium } from "playwright-core";
import ffmpeg from "ffmpeg-static";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEMO = join(HERE, "../../docs/demo");
const WEB = join(DEMO, "cucutech-demo-30s.mp4");
const APP = join(DEMO, process.env.APP ?? "Screenrecording_20261128_210832.mp4");
const FINAL = join(DEMO, "cucutech-demo.mp4");
const OUT = join(HERE, "out-combined");
const FRAMES = join(OUT, "frames");
const FPS = 30;

// ---- part 1: website (frame numbers in the 30 fps website video) ----
const WEB_FROM = 72; // 2.40 s: first frame after its title card
const WEB_TO = 805; // 26.83 s: last frame before its end card fades in
const WEB_LEN = (WEB_TO - WEB_FROM) / FPS;

// ---- part 2: phone app (seconds in the phone recording, 720×1564) ----
// Kept: tap Help → "Help me" → it asks out loud; [cut: silence before she speaks]; her words appear →
// WhatsApp opens → press and hold → the pin → Done → the chat pinned at the top. Real time, real sound.
const APP_SEGS = [[1.0, 5.9], [8.9, 23.5]];
const STATUS_BAR = 84; // cropped: vivo status bar with the screen recorder's timer
const TTS = [[3.3, 5.9], [11.5, 15.6], [17.6, 22.7]]; // the app speaking (from silencedetect)
const TAPS = [ // her fingers (the screen recorder does not show touches)
  { t: 2.15, x: 635, y: 1130 }, // Help bubble
  { t: 2.9, x: 510, y: 1415 }, // Help me
  { t: 15.75, x: 230, y: 690, hold: 0.55 }, // press and hold the chat
  { t: 18.7, x: 350, y: 122 }, // the pin
  { t: 21.1, x: 360, y: 1439 }, // OK
];
const APP_TAG = "CucuHelp app · Guides her on screen";
const APP_ASK = "I want to pin a WhatsApp chat";
const CAPTIONS = [
  [0, "She presses the green Help button, then “Help me”."],
  [3.0, "CucuHelp asks out loud what she wants to do."],
  [8.9, "She just says it."],
  [11.2, "It opens WhatsApp for her, then gives one step at a time."],
  [17.0, "It circles the exact button to press: the pin at the top."],
  [19.25, "Done. It checked that every step worked."],
];
const WHY_AT = 19.6;
const WHY = "It sees her real screen, so it can show her exactly where to press. Stop and Call family are always there.";

// ---- cards (seconds) ----
const TITLE = 2.6; // fades out over the first website frame
const CHAPTER = 2.4; // fades in over the last website frame, out over the app
const END = 3.6;

const APP_LEN = APP_SEGS.reduce((s, [a, b]) => s + b - a, 0);
const appSrc = (t) => { // app-part time → recording time
  for (const [a, b] of APP_SEGS) { if (t < b - a) return a + t; t -= b - a; }
  return APP_SEGS.at(-1)[1];
};
const appOut = (src) => { // recording time → app-part time
  let acc = 0;
  for (const [a, b] of APP_SEGS) { if (src >= a && src <= b) return acc + src - a; acc += b - a; }
  throw new Error(`${src} s is not in a kept segment`);
};
const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => v * v * (3 - 2 * v);

// Phone geometry on the 1280×720 stage. Same centre and screen height as the website phone; the screen is a
// little wider because the real phone is (720×1480 after cropping the status bar).
const SCREEN_H = 648, SCREEN_W = Math.round((SCREEN_H * 720) / (1564 - STATUS_BAR)), K = SCREEN_W / 720;
const PHONE_LEFT = 330 - (SCREEN_W + 24) / 2, SCREEN_LEFT = PHONE_LEFT + 12, SCREEN_TOP = 36;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });

// The first and last website frames, so cards can fade over them.
for (const [name, frame] of [["web-first.png", WEB_FROM], ["web-last.png", WEB_TO - 1]]) {
  execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-i", WEB, "-vf", `select=eq(n\\,${frame})`, "-frames:v", "1", join(OUT, name)]);
}

const STAGE = String.raw`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>stage</title>
<style>
  :root { --bg:#f6f1e8; --ink:#1b2620; --muted:#5d6b63; --green:#1f5e40; --soft:#e3efe7; --line:#e4dccd; }
  * { box-sizing:border-box; margin:0; padding:0; transition:none !important; }
  html,body { width:1280px; height:720px; overflow:hidden; background:var(--bg); color:var(--ink);
    font-family:"Segoe UI","Microsoft YaHei","Noto Sans SC",Arial,sans-serif; }
  body::before { content:""; position:absolute; inset:0; background:radial-gradient(900px 600px at 18% 40%, #fff8 0, transparent 70%); }
  #phone { position:absolute; left:${PHONE_LEFT}px; top:24px; width:${SCREEN_W + 24}px; height:672px; border-radius:46px; background:#18201c;
    padding:12px; box-shadow:0 30px 60px -20px #1b262055, 0 0 0 2px #2b3530 inset; }
  #screen { width:${SCREEN_W}px; height:${SCREEN_H}px; border-radius:34px; overflow:hidden; background:#000; position:relative; }
  #screen video { position:absolute; left:0; top:${-STATUS_BAR * K}px; width:${SCREEN_W}px; height:${1564 * K}px; }
  #panel { position:absolute; left:590px; top:0; width:600px; height:720px; display:flex; flex-direction:column; justify-content:center; gap:22px; }
  .tag { align-self:flex-start; background:var(--green); color:#fff; font-size:22px; font-weight:700; padding:8px 18px; border-radius:999px; }
  #ask { font-size:46px; font-weight:800; line-height:1.25; }
  #en { font-size:24px; color:var(--muted); line-height:1.4; min-height:68px; }
  #why { display:flex; gap:14px; align-items:flex-start; font-size:25px; line-height:1.4; background:#fff; border:2px solid var(--line);
    border-radius:20px; padding:18px 22px; opacity:0; }
  #why .tick { flex:none; width:36px; height:36px; border-radius:50%; background:var(--green); color:#fff; display:grid; place-items:center; font-size:22px; font-weight:800; }
  #speak { align-self:flex-start; display:flex; gap:10px; align-items:center; font-size:20px; color:var(--green); font-weight:700; opacity:0; }
  #speak i { width:6px; height:18px; border-radius:3px; background:var(--green); }
  .brand { position:absolute; right:40px; bottom:28px; display:flex; gap:10px; align-items:center; font-weight:800; color:var(--green); font-size:20px; }
  .logo { width:34px; height:34px; border-radius:10px; background:var(--green); display:grid; place-items:center; }
  .logo b { width:12px; height:20px; border-radius:3px; background:#fff; position:relative; }
  .logo b::after { content:""; position:absolute; left:3px; top:4px; width:6px; height:6px; border-radius:50%; border:2px solid #e8742a; box-sizing:border-box; }
  #shot { position:absolute; inset:0; width:1280px; height:720px; opacity:0; z-index:8; }
  .card { position:absolute; inset:0; background:var(--bg); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:22px;
    text-align:center; opacity:0; z-index:10; }
  .card .logo { width:96px; height:96px; border-radius:28px; }
  .card .logo b { width:34px; height:56px; border-radius:8px; }
  .card .logo b::after { left:8px; top:10px; width:18px; height:18px; border-width:5px; }
  .card h1 { font-size:72px; color:var(--green); letter-spacing:-1px; }
  .card p { font-size:30px; color:var(--ink); max-width:980px; line-height:1.4; }
  .card .small { font-size:20px; color:var(--muted); }
  .card .parts { display:flex; gap:18px; }
  .card .parts div { font-size:24px; background:#fff; border:2px solid var(--line); border-radius:18px; padding:12px 22px; }
  .card .parts b { color:var(--green); }
  .card .tag { align-self:center; }
  .card ul { list-style:none; display:flex; flex-direction:column; gap:14px; text-align:left; }
  .card li { font-size:32px; display:flex; gap:16px; align-items:center; }
  .card li span { width:42px; height:42px; border-radius:50%; background:var(--green); color:#fff; display:grid; place-items:center; font-size:24px; font-weight:800; flex:none; }
  .tap { position:absolute; width:46px; height:46px; margin:-23px 0 0 -23px; border-radius:50%; background:#e8742a55; border:3px solid #e8742a;
    pointer-events:none; z-index:5; opacity:0; }
</style></head><body>
  <div id="phone"><div id="screen"><video id="v" muted preload="auto" src="${pathToFileURL(APP).href}"></video></div></div>
  <div class="tap" id="tap"></div>
  <div id="panel">
    <div class="tag">${APP_TAG}</div>
    <div id="ask">${APP_ASK}</div>
    <div id="en"></div>
    <div id="speak"><i></i><i></i><i></i><i></i>&nbsp;Read aloud to her</div>
    <div id="why"><span class="tick">✓</span><span>${WHY}</span></div>
  </div>
  <div class="brand"><span class="logo"><b></b></span>CucuTech</div>
  <img id="shot" alt="">
  <div class="card" id="title">
    <span class="logo"><b></b></span>
    <h1>CucuTech</h1>
    <p>Grandma asks for help. CucuTech answers for <b>her</b> phone.</p>
    <div class="parts"><div><b>1</b> · The website: ask the AI</div><div><b>2</b> · The CucuHelp app: guides her on screen</div></div>
    <p class="small">Real AI answers · waiting time cut</p>
  </div>
  <div class="card" id="chapter">
    <div class="tag">Part 2</div>
    <h1>CucuHelp app</h1>
    <p>One button. She says what she wants, and it shows her where to press, one step at a time.</p>
    <p class="small">Real phone · real sound · only the pauses cut</p>
  </div>
  <div class="card" id="end">
    <h1>CucuTech</h1>
    <ul>
      <li><span>✓</span>Knows where she’s stuck</li>
      <li><span>✓</span>Knows her phone (Honor first)</li>
      <li><span>✓</span>Stops scams, calls family</li>
      <li><span>✓</span>Guides her on her own screen</li>
    </ul>
    <p class="small">中文 · Bahasa Melayu · தமிழ் · English<br>Website phone screens are mock-ups with made-up names · the app part is a real phone</p>
  </div>
<script>
  const $ = (id) => document.getElementById(id);
  const v = $("v");
  let lastT = -1, lastShot = null;
  window.ready = new Promise((r) => v.readyState >= 2 ? r() : v.addEventListener("loadeddata", r, { once: true }));
  window.setFrame = async (s) => {
    if (s.shot !== lastShot) {
      lastShot = s.shot;
      if (s.shot) { $("shot").src = s.shot; await $("shot").decode(); }
    }
    $("shot").style.opacity = s.shot ? s.shotOpacity : 0;
    for (const id of ["title", "chapter", "end"]) $(id).style.opacity = s.card === id ? s.cardOpacity : 0;
    $("en").textContent = s.en; $("en").style.opacity = s.enOpacity;
    $("why").style.opacity = s.why; $("why").style.transform = "translateY(" + (1 - s.why) * 12 + "px)";
    $("speak").style.opacity = s.speak;
    [...$("speak").children].forEach((b, i) => (b.style.transform = "scaleY(" + s.bars[i] + ")"));
    const tap = $("tap");
    if (s.tap) { tap.style.left = s.tap.x + "px"; tap.style.top = s.tap.y + "px"; tap.style.opacity = s.tap.o; tap.style.transform = "scale(" + s.tap.s + ")"; }
    else tap.style.opacity = 0;
    if (Math.abs(s.videoT - lastT) > 1e-4) {
      lastT = s.videoT;
      const seeked = new Promise((r) => v.addEventListener("seeked", r, { once: true }));
      v.currentTime = s.videoT;
      await seeked;
      await Promise.race([new Promise((r) => v.requestVideoFrameCallback(() => r())), new Promise((r) => setTimeout(r, 300))]);
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  };
</script>
</body></html>`;
writeFileSync(join(OUT, "stage.html"), STAGE);

// State of the app stage at app-part time t (seconds).
function appState(t) {
  const src = appSrc(t);
  let ci = 0;
  for (let i = 0; i < CAPTIONS.length; i++) if (src >= CAPTIONS[i][0]) ci = i;
  const capStart = Math.max(0, appOut(Math.max(CAPTIONS[ci][0], APP_SEGS[0][0])));
  const speaking = TTS.some(([a, b]) => src >= a && src <= b);
  const bars = [0, 1, 2, 3].map((i) => speaking ? 0.8 - 0.4 * Math.cos(2 * Math.PI * (t - i * 0.15) / 0.9) : 0.8);
  let tap = null;
  for (const p of TAPS) {
    const d = t - appOut(p.t), hold = p.hold ?? 0;
    if (d < 0 || d > hold + 0.7) continue;
    const x = SCREEN_LEFT + p.x * K, y = SCREEN_TOP + (p.y - STATUS_BAR) * K;
    if (d < hold) tap = { x, y, s: 0.7 + 0.1 * Math.sin(d * 12), o: 0.9 };
    else { const q = (d - hold) / 0.7; tap = { x, y, s: 0.4 + 1.1 * q, o: 1 - q }; }
  }
  return {
    videoT: src,
    en: CAPTIONS[ci][1],
    enOpacity: ci === 0 ? 1 : ease(clamp((t - capStart) / 0.3)),
    why: ease(clamp((t - appOut(WHY_AT)) / 0.45)),
    speak: speaking ? 1 : 0,
    bars,
    tap,
  };
}

const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 })).newPage();
await page.goto(pathToFileURL(join(OUT, "stage.html")).href);
await page.evaluate(() => window.ready);
const shotUrl = (name) => pathToFileURL(join(OUT, name)).href;

let n = 0;
async function frame(prefix, s) {
  await page.evaluate((st) => window.setFrame(st), s);
  await page.screenshot({ path: join(FRAMES, `${prefix}${String(n++).padStart(5, "0")}.jpg`), type: "jpeg", quality: 92 });
}

// Part A (before the website): title card fading out over the first website frame.
for (let i = 0; i < Math.round(TITLE * FPS); i++) {
  const t = i / FPS;
  await frame("a", { ...appState(0), shot: shotUrl("web-first.png"), shotOpacity: 1, card: "title", cardOpacity: 1 - ease(clamp((t - (TITLE - 0.45)) / 0.45)) });
}
n = 0;
// Part B (after the website): Part 2 card → app → end card.
for (let i = 0; i < Math.round(CHAPTER * FPS); i++) {
  const t = i / FPS, inO = ease(clamp(t / 0.4)), outO = ease(clamp((t - (CHAPTER - 0.45)) / 0.45));
  await frame("b", { ...appState(0), shot: shotUrl("web-last.png"), shotOpacity: inO < 1 ? 1 : 0, card: "chapter", cardOpacity: inO * (1 - outO) });
}
for (let i = 0; i < Math.round(APP_LEN * FPS); i++) {
  await frame("b", { ...appState(i / FPS), shot: null, card: null, cardOpacity: 0 });
  if (i % 60 === 0) console.log(`app ${(i / FPS).toFixed(1)} / ${APP_LEN.toFixed(1)} s`);
}
for (let i = 0; i < Math.round(END * FPS); i++) {
  await frame("b", { ...appState(APP_LEN - 1 / FPS), shot: null, card: "end", cardOpacity: ease(clamp(i / FPS / 0.5)) });
}
await browser.close();

// Assemble: [title] + [website body] + [Part 2 card, app, end card]; sound only in the app part.
const appStart = TITLE + WEB_LEN + CHAPTER;
const total = appStart + APP_LEN + END;
const aSegs = APP_SEGS.map(([a, b], i) =>
  `[3:a]atrim=${a}:${b},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=${(b - a - 0.05).toFixed(3)}:d=0.05[s${i}]`);
const filter = [
  `[0:v]fps=${FPS},scale=1920:1080,setsar=1,format=yuv420p[v0]`,
  `[1:v]trim=start_frame=${WEB_FROM}:end_frame=${WEB_TO},setpts=PTS-STARTPTS,fps=${FPS},scale=1920:1080,setsar=1,format=yuv420p[v1]`,
  `[2:v]fps=${FPS},scale=1920:1080,setsar=1,format=yuv420p[v2]`,
  `[v0][v1][v2]concat=n=3:v=1:a=0[v]`,
  ...aSegs,
  `${APP_SEGS.map((_, i) => `[s${i}]`).join("")}concat=n=${APP_SEGS.length}:v=0:a=1,aresample=48000,` +
    `adelay=${Math.round(appStart * 1000)}:all=1,apad,atrim=0:${total.toFixed(3)}[a]`,
].join(";");
execFileSync(ffmpeg, [
  "-y", "-loglevel", "error",
  "-framerate", String(FPS), "-i", join(FRAMES, "a%05d.jpg"),
  "-i", WEB,
  "-framerate", String(FPS), "-i", join(FRAMES, "b%05d.jpg"),
  "-i", APP,
  "-filter_complex", filter, "-map", "[v]", "-map", "[a]",
  "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-c:a", "aac", "-b:a", "160k", "-ac", "2",
  "-movflags", "+faststart", "-t", total.toFixed(3), FINAL,
], { stdio: "inherit" });
console.log(`wrote ${FINAL} (${total.toFixed(1)} s: title ${TITLE} + website ${WEB_LEN.toFixed(1)} + part 2 ${CHAPTER} + app ${APP_LEN.toFixed(1)} + end ${END})`);
