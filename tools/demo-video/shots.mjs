// Records the website shots for the 2-minute video, one folder per shot (docs/demo/shots/<id>/).
// The live site on localhost (real ILMU answers, real ILMU voice in and out) runs in a phone frame with
// English captions beside it. Grandma's spoken questions are played into a fake microphone, so the
// site's real voice input (ILMU ASR) hears them; the clips are ILMU's own voice standing in for hers.
//
//   cd tools/demo-video && node shots.mjs              # every shot
//   node shots.mjs 03-press-speak 05-ask-step          # some shots
//
// Needs `npm run dev` running in web/ (with LLM_API_KEY and SPEECH_* in functions/.env.local).
// Each folder gets: shot.mp4 (1920×1080, phone + captions, with sound), phone.mp4 (the phone only,
// for a split screen), voice-in.wav (the stand-in voice) and take.json (what the AI answered).
// The AI's waiting time is cut (shown as about a second of "我想一想…"); nothing else is sped up.

import { chromium } from "playwright-core";
import ffmpeg from "ffmpeg-static";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const SHOTS_DIR = join(ROOT, "docs/demo/shots");
const WORK = join(HERE, "out-shots");
const VOICE_DIR = join(WORK, "voice");
const SITE = process.env.SITE ?? "http://localhost:5173";
const FPS = 30;
const THINK = 0.9; // seconds of "thinking…" kept after she asks

// ---------------------------------------------------------------- what she says (Mandarin)
const VOICE = {
  full: { zh: "我的手机满了，怎么清理？", en: "My phone is full. How do I clean it up?" },
  del: { zh: "我想删掉一个 WhatsApp 聊天", en: "I want to delete a WhatsApp chat." },
  bin: { zh: "我看不到垃圾桶", en: "I don't see the bin." },
  scam: { zh: "我收到这个短信，可以按这个链接吗？", en: "I got this message. Can I press the link?" },
};

const PROFILE = (lang = "zh") => ({
  name: lang === "zh" ? "阿嬷" : "Grandma",
  lang,
  textScale: 2,
  readAloud: true,
  phone: { brand: "honor", model: "Honor X9d" },
  createdAt: new Date().toISOString(),
});

// ---------------------------------------------------------------- the shots
const SHOTS = {
  "01-phone-full": {
    title: "Same question as ChatGPT, answered for her Honor phone",
    voice: "full",
    async run(s) {
      await s.caption({ tag: "Same question · CucuTech", says: VOICE.full, line: "She presses the big button and asks out loud." });
      await s.load("#/", PROFILE());
      await s.wait(1200);
      await s.speakVia(s.site.locator(".big-mic"));
      await s.answered();
      await s.line("An answer for her Honor phone: one step at a time, read aloud.");
      await s.readSteps();
      await s.why("It already knows her phone, so she never has to say “Honor X9d”.");
      await s.openGuideIfOffered();
      await s.wait(1500);
    },
  },

  "02-signup": {
    title: "Sign up once: language, name, phone brand",
    async run(s) {
      await s.caption({ tag: "Sign up once", line: "First visit: no app to install." });
      await s.load("#/", null);
      await s.wait(1600);
      await s.tap(s.site.getByRole("button", { name: /Continue without signing in|不登录|Start|开始/ }).first());
      await s.line("She picks her language.");
      await s.wait(1200);
      await s.tap(s.site.locator("button.choice", { hasText: "中文" }));
      await s.line("Her name.");
      await s.wait(700);
      await s.site.locator("input.input").pressSequentially("阿嬷", { delay: 160 });
      await s.wait(500);
      await s.tap(s.site.getByRole("button", { name: "下一步" }));
      await s.line("Her phone brand: the one question that is required.");
      await s.wait(1600);
      await s.tap(s.site.locator("button.brand-tile", { hasText: "Honor" }));
      await s.line("The model is optional.");
      await s.wait(1000);
      await s.tap(s.site.locator("button.chip", { hasText: "Honor X9d" }));
      await s.wait(500);
      await s.tap(s.site.getByRole("button", { name: "下一步" }));
      await s.line("Text size.");
      await s.wait(900);
      await s.tap(s.site.locator("button.choice", { hasText: "最大" }));
      await s.wait(900);
      await s.tap(s.site.locator("button.choice", { hasText: "更大" }));
      await s.wait(700);
      await s.tap(s.site.getByRole("button", { name: "完成" }));
      await s.line("Her home page: one big button to press and speak.");
      await s.why("From now on every answer and guide is for her Honor X9d.");
      await s.wait(3500);
    },
  },

  "03-press-speak": {
    title: "Press the big button and say it",
    voice: "del",
    async run(s) {
      await s.caption({ tag: "Press and speak", says: VOICE.del, line: "She presses the big button and just says it." });
      await s.load("#/", PROFILE());
      await s.wait(1400);
      await s.speakVia(s.site.locator(".big-mic"));
      await s.answered();
      await s.line("ILMU heard her Mandarin. The answer comes from a CucuTech guide.");
      await s.why("No typing, no menus. She says it in her own language.");
      await s.readSteps();
      await s.openGuideIfOffered();
      await s.wait(1500);
    },
  },

  "04-guide-steps": {
    title: "The guide: one step per screen, button circled, read aloud",
    async run(s) {
      await s.caption({ tag: "One step at a time", line: "One instruction per screen, read aloud to her." });
      await s.load("#/guide/wa-delete-chat", PROFILE());
      await s.waitSpeech();
      await s.wait(600);
      await s.scrollTo(".shot", "center");
      await s.line("The button to press is circled on the picture.");
      await s.wait(2600);
      await s.tap(s.site.getByRole("button", { name: "我做好了" }));
      await s.line("“I did it” brings the next step.");
      await s.waitSpeech();
      await s.wait(500);
      await s.scrollTo(".shot", "center");
      await s.line("A hand shows hard gestures: press and hold.");
      await s.why("Big text, big buttons, one thing to do. Back is always there.");
      await s.wait(3600);
      await s.tap(s.site.getByRole("button", { name: "我做好了" }));
      await s.waitSpeech();
      await s.wait(600);
      await s.scrollTo(".shot", "center");
      await s.wait(2400);
    },
  },

  "05-ask-step": {
    title: "Stuck? “Ask about this step”",
    voice: "bin",
    photo: "docs/demo/q1-chat-list-not-held.png",
    async run(s) {
      await s.caption({ tag: "Stuck? Ask about this step", says: VOICE.bin, line: "Step 3: tap the bin. She can't find it." });
      await s.load("#/guide/wa-delete-chat?step=bin", PROFILE());
      await s.waitSpeech();
      await s.wait(500);
      await s.scrollTo(".help-card", "center");
      await s.wait(700);
      await s.tap(s.site.getByRole("button", { name: "问这一步" }));
      await s.line("One press quotes the step. She adds a photo of her screen…");
      await s.wait(1200);
      await s.pickPhoto(s.site.locator(".sheet").getByRole("button", { name: "加照片" }), this.photo, ".sheet");
      await s.wait(900);
      await s.line("…and says what's wrong.");
      await s.speakVia(s.site.locator(".sheet").getByRole("button", { name: "说话" }));
      await s.answered(".sheet");
      const said = await s.site.locator(".sheet .msg-assistant").last().innerText();
      s.expect(!said.includes("三个点"), "answer sends her to the three-dots menu, not the bin");
      await s.line("It sees the chat was tapped, not held, and sends her back a step.");
      await s.why("She never has to explain where she is. The AI already knows the guide, the step and her phone.");
      await s.readSteps(".sheet");
      const back = s.site.locator(".sheet .msg-actions button", { hasText: "回到第" }).last();
      s.expect((await back.count()) > 0, "no “回到第 n 步” button");
      if (await back.count()) {
        await s.wait(800);
        await s.tap(back);
        await s.line("Back on step 2: press and hold the chat.");
        await s.waitSpeech();
        await s.wait(2500);
      }
    },
  },

  "06-scam-check": {
    title: "Is this a scam? Guard rails",
    voice: "scam",
    photo: "docs/demo/q3-parcel-scam-sms.png",
    async run(s) {
      await s.caption({ tag: "Is this a scam?", says: VOICE.scam, line: "A message from a number she doesn't know. She sends a photo." });
      await s.load("#/", PROFILE());
      await s.wait(1200);
      await s.pickPhoto(s.site.getByRole("button", { name: "发照片" }), this.photo);
      await s.wait(1500);
      await s.line("Then presses “说话” and asks.");
      await s.speakVia(s.site.getByRole("button", { name: "说话" }));
      await s.answered();
      await s.line("It reads the message in the photo and warns her: don't press the link.");
      await s.why("Guard rails for elders: scam warnings, never asks for codes, and “问家人” (ask family) is one press away.");
      const family = s.site.locator(".msg-assistant .msg-actions button", { hasText: "问家人" });
      s.expect((await family.count()) > 0, "no “问家人” (Ask family) button");
      await s.readSteps();
      await s.scrollTo(".msg-assistant .msg-foot", "end");
      await s.wait(3500);
    },
  },

  "07-four-languages": {
    title: "The same step in Mandarin, Malay, Tamil and English",
    async run(s) {
      const langs = [
        ["zh", "中文 · Mandarin"],
        ["ms", "Bahasa Melayu · Malay"],
        ["ta", "தமிழ் · Tamil"],
        ["en", "English"],
      ];
      for (const [i, [lang, label]] of langs.entries()) {
        await s.caption({ tag: "Four languages", line: label });
        await s.load("#/guide/wa-delete-chat?step=pick", PROFILE(lang), i > 0);
        if (lang !== "ta") await s.waitSpeech();
        else await s.wait(1500); // Tamil uses the phone's own voice (not captured here)
        await s.wait(1600);
      }
      await s.why("Every screen and every spoken step in her language.");
      await s.wait(1800);
    },
  },

  "08-home-broll": {
    title: "Home page, still (B-roll under the voice-over)",
    async run(s) {
      await s.caption({ tag: "CucuTech", line: "One big button: press and speak. Or type, or send a photo." });
      await s.load("#/", PROFILE());
      await s.wait(6000);
    },
  },
};

// ---------------------------------------------------------------- the stage (same look as record.mjs)
const STAGE = String.raw`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>stage</title>
<style>
  :root { --bg:#f6f1e8; --ink:#1b2620; --muted:#5d6b63; --green:#1f5e40; --line:#e4dccd; --orange:#e8742a; }
  * { box-sizing:border-box; margin:0; padding:0; }
  html,body { width:1920px; height:1080px; overflow:hidden; background:var(--bg); color:var(--ink);
    font-family:"Segoe UI","Microsoft YaHei","Noto Sans SC",Arial,sans-serif; }
  /* Laid out at 1280×720 and drawn at 1.5× (1920×1080), so the site inside renders sharp. */
  #stage { position:relative; width:1280px; height:720px; zoom:1.5; overflow:clip; }
  #stage::before { content:""; position:absolute; inset:0; background:radial-gradient(900px 600px at 18% 40%, #fff8 0, transparent 70%); }
  #phone { position:absolute; left:170px; top:24px; width:320px; height:672px; border-radius:46px; background:#18201c;
    padding:12px; box-shadow:0 30px 60px -20px #1b262055, 0 0 0 2px #2b3530 inset; }
  #screen { width:296px; height:648px; border-radius:34px; overflow:clip; background:#f6f1e8; position:relative; }
  #screen iframe { width:390px; height:854px; border:0; transform:scale(0.759); transform-origin:0 0; transition:opacity .3s; }
  #panel { position:absolute; left:590px; top:0; width:600px; height:720px; display:flex; flex-direction:column; justify-content:center; gap:20px; }
  .tag { align-self:flex-start; background:var(--green); color:#fff; font-size:22px; font-weight:700; padding:8px 18px; border-radius:999px; }
  #says { display:none; flex-direction:column; gap:6px; }
  #says.on { display:flex; }
  #says .who { font-size:18px; color:var(--muted); font-weight:600; text-transform:uppercase; letter-spacing:.06em; }
  #says .zh { font-size:40px; font-weight:800; line-height:1.25; }
  #says .en { font-size:23px; color:var(--muted); font-style:italic; }
  #line { font-size:27px; line-height:1.4; min-height:76px; transition:opacity .25s; }
  #why { display:flex; gap:14px; align-items:flex-start; font-size:24px; line-height:1.4; background:#fff; border:2px solid var(--line);
    border-radius:20px; padding:18px 22px; opacity:0; transform:translateY(12px); transition:opacity .45s, transform .45s; }
  #why.on { opacity:1; transform:none; }
  #why .tick { flex:none; width:36px; height:36px; border-radius:50%; background:var(--green); color:#fff; display:grid; place-items:center; font-size:22px; font-weight:800; }
  .ind { align-self:flex-start; display:flex; gap:10px; align-items:center; font-size:20px; font-weight:700; opacity:0; transition:opacity .3s; height:24px; }
  .ind.on { opacity:1; }
  .ind i { width:6px; height:18px; border-radius:3px; animation:bar .9s ease-in-out infinite; }
  .ind i:nth-child(2){animation-delay:.15s} .ind i:nth-child(3){animation-delay:.3s} .ind i:nth-child(4){animation-delay:.45s}
  #speak { color:var(--green); } #speak i { background:var(--green); }
  #hear { color:var(--orange); } #hear i { background:var(--orange); }
  .inds { display:flex; gap:28px; }
  @keyframes bar { 0%,100%{transform:scaleY(.4)} 50%{transform:scaleY(1.2)} }
  .brand { position:absolute; right:40px; bottom:28px; display:flex; gap:10px; align-items:center; font-weight:800; color:var(--green); font-size:20px; }
  .note { position:absolute; left:590px; bottom:32px; font-size:15px; color:var(--muted); }
  .logo { width:34px; height:34px; border-radius:10px; background:var(--green); display:grid; place-items:center; }
  .logo b { width:12px; height:20px; border-radius:3px; background:#fff; position:relative; }
  .logo b::after { content:""; position:absolute; left:3px; top:4px; width:6px; height:6px; border-radius:50%; border:2px solid var(--orange); box-sizing:border-box; }
  .tap { position:absolute; width:46px; height:46px; margin:-23px 0 0 -23px; border-radius:50%; background:#e8742a55; border:3px solid var(--orange);
    pointer-events:none; z-index:5; animation:tap .7s ease-out forwards; }
  @keyframes tap { from{transform:scale(.4);opacity:1} to{transform:scale(1.5);opacity:0} }
</style></head><body><div id="stage">
  <div id="phone"><div id="screen"><iframe id="site" src="about:blank"></iframe></div></div>
  <div id="panel">
    <div class="tag" id="tag"></div>
    <div id="says"><span class="who">She says</span><span class="zh" id="saysZh"></span><span class="en" id="saysEn"></span></div>
    <div id="line"></div>
    <div class="inds">
      <div class="ind" id="hear"><i></i><i></i><i></i><i></i>&nbsp;Listening to her</div>
      <div class="ind" id="speak"><i></i><i></i><i></i><i></i>&nbsp;Read aloud to her</div>
    </div>
    <div id="why"><span class="tick">✓</span><span id="whyText"></span></div>
  </div>
  <div class="note" id="note"></div>
  <div class="brand"><span class="logo"><b></b></span>CucuTech</div>
</div></body></html>`;

// Runs in every frame. In the site: reports read-aloud audio (the blob it plays, when it starts and stops)
// and when the microphone opens, so the sound can be laid under the video afterwards.
const HOOKS = String.raw`(() => {
  if (location.pathname.startsWith("/__demo-stage")) return;
  const report = (e) => { try { window.__shotEvent(e); } catch {} };
  const watched = new WeakSet();
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const t = Date.now() / 1000;
    const src = this.src || "";
    if (!watched.has(this)) {
      watched.add(this);
      const stop = () => report({ kind: "stop", t: Date.now() / 1000 });
      this.addEventListener("pause", stop);
      this.addEventListener("ended", stop);
    }
    if (src.startsWith("blob:")) {
      fetch(src).then((r) => r.arrayBuffer()).then((buf) => {
        const u = new Uint8Array(buf); let s = "";
        for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
        report({ kind: "play", t, data: btoa(s) });
      });
    }
    return origPlay.apply(this, arguments);
  };
  const md = navigator.mediaDevices;
  if (md && md.getUserMedia) {
    const orig = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => {
      const stream = await orig(c);
      report({ kind: "mic", t: Date.now() / 1000 });
      stream.getTracks().forEach((tr) => tr.addEventListener("ended", () => report({ kind: "micStop", t: Date.now() / 1000 })));
      return stream;
    };
  }
  if (window.speechSynthesis) {
    const origSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = (u) => { report({ kind: "deviceVoice", t: Date.now() / 1000, text: u.text }); return origSpeak(u); };
  }
})();`;

// ---------------------------------------------------------------- helpers
function run(cmd, args) {
  try {
    return execFileSync(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
  } catch (e) {
    throw new Error(`${cmd.split(/[\/]/).pop()} failed: ${e.stderr?.toString() || e.message}`);
  }
}

/** The stand-in voice: ILMU's Mandarin voice, with quiet before (noise level) and after (so listening stops). */
async function voiceWav(key) {
  mkdirSync(VOICE_DIR, { recursive: true });
  const wav = join(VOICE_DIR, `${key}.wav`);
  if (existsSync(wav)) return wav;
  const r = await fetch(`${SITE}/api/tts`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: VOICE[key].zh, lang: "zh" }) });
  if (r.status !== 200) throw new Error(`/api/tts ${r.status}: is SPEECH_* set in functions/.env.local?`);
  const mp3 = join(VOICE_DIR, `${key}.mp3`);
  writeFileSync(mp3, Buffer.from(await r.arrayBuffer()));
  run(ffmpeg, ["-y", "-loglevel", "error", "-f", "lavfi", "-t", "0.6", "-i", "anullsrc=r=48000:cl=mono", "-i", mp3,
    "-f", "lavfi", "-t", "4", "-i", "anullsrc=r=48000:cl=mono", "-filter_complex", "[0][1][2]concat=n=3:v=0:a=1",
    "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le", wav]);
  return wav;
}

async function recordShot(id, def) {
  const work = join(WORK, id);
  const framesDir = join(work, "frames");
  rmSync(work, { recursive: true, force: true });
  mkdirSync(framesDir, { recursive: true });
  const voice = def.voice ? await voiceWav(def.voice) : null;

  const args = ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"];
  if (voice) args.push(`--use-file-for-fake-audio-capture=${voice}%noloop`);
  const browser = await chromium.launch({ channel: "msedge", headless: true, args });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: "en-US" });
  await context.grantPermissions(["microphone"], { origin: SITE });

  const audio = []; // { kind: "tts" | "voice", t, end?, file }
  const deviceVoice = [];
  let n = 0;
  let speaking = false;
  await context.exposeBinding("__shotEvent", async (_src, e) => {
    if (e.kind === "play") {
      const file = join(work, `tts-${String(audio.length).padStart(2, "0")}.mp3`);
      writeFileSync(file, Buffer.from(e.data, "base64"));
      // A stop that came in before this blob finished downloading belongs to the clip before.
      audio.push({ kind: "tts", t: e.t, file });
      speaking = true;
      void page.evaluate(() => document.getElementById("speak").classList.add("on")).catch(() => {});
    } else if (e.kind === "stop") {
      const open = audio.filter((a) => a.kind === "tts" && a.end == null && a.t <= e.t);
      for (const a of open) a.end = e.t;
      speaking = false;
      void page.evaluate(() => document.getElementById("speak").classList.remove("on")).catch(() => {});
    } else if (e.kind === "mic") {
      if (voice) audio.push({ kind: "voice", t: e.t, file: voice });
      void page.evaluate(() => document.getElementById("hear").classList.add("on")).catch(() => {});
    } else if (e.kind === "micStop") {
      void page.evaluate(() => document.getElementById("hear").classList.remove("on")).catch(() => {});
    } else if (e.kind === "deviceVoice") {
      deviceVoice.push(e);
    }
  });
  await context.addInitScript(HOOKS);

  const page = await context.newPage();
  page.on("pageerror", (err) => console.log(`  [${id}] page error:`, err.message));
  page.on("console", (m) => m.type() === "error" && console.log(`  [${id}] console:`, m.text()));
  await page.route(`${SITE}/__demo-stage`, (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: STAGE }));
  await page.goto(`${SITE}/__demo-stage`);

  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    const file = `f${String(n++).padStart(5, "0")}.jpg`;
    writeFileSync(join(framesDir, file), Buffer.from(data, "base64"));
    frames.push({ t: metadata.timestamp, file });
    try { await cdp.send("Page.screencastFrameAck", { sessionId }); } catch {}
  });

  const events = {};
  const cuts = []; // [from, to] recording time removed (AI waiting)
  const replies = [];
  const problems = [];
  const site = page.frameLocator("#site");
  const siteDoc = (fn, arg) => page.evaluate(([fnSrc, a]) => {
    const d = document.getElementById("site").contentDocument;
    return new Function("d", "a", fnSrc)(d, a);
  }, [fn, arg]);
  const wait = (ms) => page.waitForTimeout(ms);
  const mark = (name) => (events[name] = Date.now() / 1000);

  const s = {
    site,
    wait,
    expect(ok, msg) { if (!ok) problems.push(msg); },
    async caption({ tag, says, line }) {
      await page.evaluate(({ tag, says, line }) => {
        document.getElementById("tag").textContent = tag;
        document.getElementById("says").classList.toggle("on", !!says);
        document.getElementById("saysZh").textContent = says ? `「${says.zh}」` : "";
        document.getElementById("saysEn").textContent = says ? `“${says.en}”` : "";
        document.getElementById("line").textContent = line ?? "";
        document.getElementById("why").classList.remove("on");
      }, { tag, says, line });
    },
    async line(text) {
      await page.evaluate((t) => (document.getElementById("line").textContent = t), text);
    },
    async why(text) {
      await page.evaluate((t) => {
        document.getElementById("whyText").textContent = t;
        document.getElementById("why").classList.add("on");
      }, text);
    },
    async note(text) {
      await page.evaluate((t) => (document.getElementById("note").textContent = t), text);
    },
    /** Opens a site page. profile: seed this profile (null = a first visit, nothing saved). */
    async load(hash, profile, keepScreen = false) {
      if (!keepScreen) await page.evaluate(() => (document.getElementById("site").style.opacity = "0"));
      // Seed localStorage on the site origin (the stage shares it), then load the page fresh.
      await page.evaluate((p) => {
        localStorage.clear();
        if (p) localStorage.setItem("cucutech.profile.v1", JSON.stringify(p));
      }, profile);
      await page.evaluate((src) => {
        const f = document.getElementById("site");
        if (f.contentWindow) f.contentWindow.__old = true;
        f.src = src;
      }, `${SITE}/?r=${Math.random().toString(36).slice(2)}${hash}`);
      await page.waitForFunction(() => {
        const w = document.getElementById("site").contentWindow;
        return w && !w.__old && w.document.readyState === "complete" && w.document.querySelector("main");
      });
      await siteDoc(`const st = d.createElement("style");
        st.textContent = ".dev-tools{display:none!important} html{scroll-behavior:smooth}";
        d.head.appendChild(st);`);
      await wait(600);
      await page.evaluate(() => (document.getElementById("site").style.opacity = "1"));
      await wait(300);
    },
    /**
     * A visible touch ripple, then the click. Scrolling and clicking happen inside the site page itself:
     * Playwright's own geometry is thrown off by the zoomed stage around the scaled phone.
     */
    async tap(locator) {
      await locator.waitFor({ timeout: 15_000 });
      const moved = await locator.evaluate((el) => {
        const r = el.getBoundingClientRect();
        if (r.top >= 8 && r.bottom <= innerHeight - 8) return false;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        return true;
      });
      if (moved) await wait(800);
      const c = await locator.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
      });
      // The site's 390-px page is drawn at 0.759× inside the phone screen, whose corner is at (182, 36).
      await page.evaluate(([x, y]) => {
        const d = document.createElement("div");
        d.className = "tap"; d.style.left = x + "px"; d.style.top = y + "px";
        document.getElementById("stage").appendChild(d); setTimeout(() => d.remove(), 800);
      }, [182 + c[0] * 0.759, 36 + c[1] * 0.759]);
      await wait(140);
      await locator.evaluate((el) => el.click());
      await wait(250);
    },
    /** Taps the photo button (for the picture), then puts the photo straight into its file box. */
    async pickPhoto(button, rel, scope = "body") {
      await s.tap(button); // the file picker itself can't open without a real touch, which is fine here
      await site.locator(`${scope} input[type=file]`).first().setInputFiles(join(ROOT, rel));
    },
    /** Presses a mic button; the fake microphone plays her question; waits until the site has sent it. */
    async speakVia(button) {
      const before = await site.locator(".msg-user").count().catch(() => 0);
      await s.tap(button);
      mark("mic_pressed");
      await site.locator(".msg-user").nth(before).waitFor({ timeout: 30_000 }).catch(async () => {
        // The home page moves to #/chat first; the count starts again from zero there.
        await site.locator(".msg-user").first().waitFor({ timeout: 30_000 });
      });
      await page.evaluate(() => document.getElementById("hear").classList.remove("on"));
      mark("sent");
      const heard = await site.locator(".msg-user").last().innerText();
      replies.push({ heard });
      console.log(`  [${id}] heard: ${heard.replace(/\s+/g, " ")}`);
    },
    /** Waits for the AI answer; the wait (minus a moment of "thinking…") is cut from the video. */
    async answered(scope = "body") {
      const sent = Date.now() / 1000;
      await site.locator(`${scope} .msg-assistant .msg-foot`).last().waitFor({ timeout: 90_000 });
      // Wait for the newest answer, not an older one.
      await page.waitForFunction((sc) => {
        const d = document.getElementById("site").contentDocument;
        return !d.querySelector(`${sc} .thinking`);
      }, scope);
      const got = Date.now() / 1000;
      if (got - sent > THINK + 0.3) cuts.push([sent + THINK, got - 0.05]);
      mark("answer");
      const text = await site.locator(`${scope} .msg-assistant`).last().innerText();
      replies.push({ answer: text });
      console.log(`  [${id}] answer: ${text.replace(/\s+/g, " ").slice(0, 160)}…`);
      await wait(900);
    },
    /** Waits until the current read-aloud has started and finished (or for at most `max` ms). */
    async waitSpeech(max = 20_000) {
      const t0 = Date.now();
      while (!speaking && Date.now() - t0 < 6000) await wait(100);
      while (speaking && Date.now() - t0 < max) await wait(100);
      await wait(300);
    },
    async scrollTo(selector, block = "center") {
      await siteDoc(`const all = d.querySelectorAll(a.sel); const el = all[all.length - 1];
        if (el) el.scrollIntoView({ behavior: "smooth", block: a.block });`, { sel: selector, block });
      await wait(900);
    },
    /** Walks through the answer's step cards (drawn phone screens), then shows its buttons. */
    async readSteps(scope = "body") {
      const card = site.locator(`${scope} .msg-assistant`).last().locator(".steps-card");
      if (await card.count()) {
        await s.scrollTo(`${scope} .msg-assistant .steps-card`, "start");
        await s.waitSpeech(7000); // it reads the whole answer; flip the cards while it goes on
        const next = card.getByRole("button", { name: "下一步" });
        for (let i = 0; i < 2 && (await next.count()) && (await next.isEnabled()); i++) {
          await wait(500);
          await s.tap(next);
          await wait(1800);
        }
      } else {
        await s.waitSpeech();
      }
      const actions = site.locator(`${scope} .msg-assistant`).last().locator(".msg-actions");
      if (await actions.count()) await s.scrollTo(`${scope} .msg-assistant .msg-actions`, "center");
      await wait(1500);
    },
    async openGuideIfOffered() {
      const open = site.locator(".msg-assistant").last().locator(".msg-actions button", { hasText: "打开教学" });
      if (!(await open.count())) return;
      await s.tap(open.first());
      await s.line("It opens the guide made for her phone.");
      await s.waitSpeech();
      await s.scrollTo(".shot", "center");
      await wait(2200);
    },
  };

  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  mark("start");
  await wait(200);
  try {
    await def.run.call(def, s);
  } catch (err) {
    problems.push(String(err.message ?? err).split("\n")[0]);
  }
  mark("end");
  await wait(300);
  await cdp.send("Page.stopScreencast");
  await wait(300);
  await browser.close();
  return { work, framesDir, frames, events, cuts, audio, replies, problems, deviceVoice, voice };
}

/** Recording time → video time, given the cut-out stretches. */
function makeTimeline(start, end, cuts) {
  const keep = [];
  let a = start;
  for (const [c0, c1] of cuts.sort((x, y) => x[0] - y[0])) {
    if (c0 > a) keep.push([a, c0]);
    a = Math.max(a, c1);
  }
  if (end > a) keep.push([a, end]);
  const length = keep.reduce((s, [x, y]) => s + y - x, 0);
  const outAt = (t) => {
    let acc = 0;
    for (const [x, y] of keep) {
      if (t < x) return acc;
      if (t <= y) return acc + t - x;
      acc += y - x;
    }
    return acc;
  };
  const srcAt = (o) => {
    for (const [x, y] of keep) {
      if (o <= y - x) return x + o;
      o -= y - x;
    }
    return end;
  };
  return { keep, length, outAt, srcAt };
}

function buildVideo(id, rec, attempt) {
  const dest = join(SHOTS_DIR, id);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  const { frames, framesDir, work, events } = rec;
  const tl = makeTimeline(events.start, events.end, rec.cuts);

  // Constant 30 fps: each output frame shows the newest captured frame at that moment.
  const times = frames.map((f) => f.t);
  const frameAt = (t) => {
    let lo = 0, hi = times.length - 1;
    if (t <= times[0]) return frames[0].file;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (times[mid] <= t) lo = mid; else hi = mid - 1;
    }
    return frames[lo].file;
  };
  const total = Math.floor(tl.length * FPS);
  const lines = [];
  for (let i = 0; i < total; i++) lines.push(`file '${join(framesDir, frameAt(tl.srcAt(i / FPS))).replace(/\\/g, "/")}'`, `duration ${(1 / FPS).toFixed(6)}`);
  lines.push(lines[lines.length - 2]);
  const list = join(work, "list.txt");
  writeFileSync(list, lines.join("\n"));

  // Sound: each clip, split by the kept stretches, delayed to its place in the video.
  const inputs = [];
  const parts = [];
  for (const a of rec.audio) {
    const end = a.end ?? a.t + 60;
    for (const [x, y] of tl.keep) {
      const from = Math.max(a.t, x), to = Math.min(end, y);
      if (to - from < 0.05) continue;
      const idx = inputs.length / 2;
      inputs.push("-i", a.file);
      const delay = Math.round(tl.outAt(from) * 1000);
      parts.push(`[${idx + 1}:a]atrim=start=${(from - a.t).toFixed(3)}:end=${(to - a.t).toFixed(3)},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,adelay=${delay}|${delay}[a${parts.length}]`);
    }
  }
  const len = (total / FPS).toFixed(3);
  const mp4 = join(dest, "shot.mp4");
  const phone = join(dest, "phone.mp4");
  const audioArgs = parts.length
    ? ["-filter_complex", `${parts.join(";")};${parts.map((_, i) => `[a${i}]`).join("")}amix=inputs=${parts.length}:normalize=0:dropout_transition=0,apad,atrim=end=${len}[aout]`, "-map", "0:v", "-map", "[aout]", "-c:a", "aac", "-b:a", "160k"]
    : ["-map", "0:v"];
  const common = ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, ...inputs];
  run(ffmpeg, [...common, ...audioArgs, "-vf", `fps=${FPS},format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-movflags", "+faststart", "-t", len, mp4]);
  // The phone alone (frame included), from the same frames: 320×672 at (170, 24) on the 1280×720 stage, ×1.5.
  run(ffmpeg, [...common, ...audioArgs, "-vf", `fps=${FPS},crop=480:1008:255:36,format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-movflags", "+faststart", "-t", len, phone]);
  if (rec.voice) copyFileSync(rec.voice, join(dest, "voice-in.wav"));

  const take = {
    shot: id,
    title: SHOTS[id].title,
    seconds: Number(len),
    aiWaitCut: rec.cuts.map(([a, b]) => Number((b - a).toFixed(2))),
    readAloudClips: rec.audio.filter((a) => a.kind === "tts").length,
    deviceVoice: rec.deviceVoice.map((d) => d.text),
    conversation: rec.replies,
    problems: rec.problems,
    take: attempt, // AI answers vary: a take is redone (up to 3) when the answer lacks the shot's key button
    recordedAt: new Date().toISOString(),
  };
  writeFileSync(join(dest, "take.json"), JSON.stringify(take, null, 2));
  rmSync(framesDir, { recursive: true, force: true }); // about 200 MB per shot
  return take;
}

// ---------------------------------------------------------------- main
const wanted = process.argv.slice(2);
const ids = wanted.length ? wanted : Object.keys(SHOTS);
for (const id of ids) if (!SHOTS[id]) throw new Error(`No shot "${id}". Shots: ${Object.keys(SHOTS).join(", ")}`);
const ping = await fetch(SITE).catch(() => null);
if (!ping?.ok) throw new Error(`${SITE} is not running: start \`npm run dev\` in web/`);

for (const id of ids) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    console.log(`${id}: take ${attempt}`);
    const rec = await recordShot(id, SHOTS[id]);
    if (rec.problems.length && attempt < 3) {
      console.log(`  retaking: ${rec.problems.join("; ")}`);
      continue;
    }
    const take = buildVideo(id, rec, attempt);
    console.log(`  → docs/demo/shots/${id}/shot.mp4 (${take.seconds} s, ${take.readAloudClips} read-aloud clips${take.problems.length ? `, PROBLEMS: ${take.problems.join("; ")}` : ""})`);
    break;
  }
}
