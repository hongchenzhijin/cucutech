// Records the raw demo: the live CucuTech site (localhost dev server, real AI answers) inside a phone frame,
// with captions beside it. Grandma asks the 3 questions from docs/demo/DEMO-QUESTIONS.md.
//
//   cd tools/demo-video && npm install && node record.mjs && node edit.mjs
//
// Needs `npm run dev` running in web/ (with LLM_API_KEY in functions/.env.local).
// Output: out/frames/*.jpg + out/events.json (raw), which edit.mjs cuts into the 30-second video.

import { chromium } from "playwright-core";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const OUT = join(HERE, "out");
const FRAMES = join(OUT, "frames");
const SITE = process.env.SITE ?? "http://localhost:5173";

rmSync(OUT, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });

const QUESTIONS = [
  {
    id: "q1",
    url: "/?demo=honor&lang=en&r=1#/guide/wa-delete-chat?step=bin",
    quoteStep: true,
    photo: "docs/demo/q1-chat-list-not-held.png",
    ask: "I don’t see the bin",
    tag: "1 / 3 · Stuck on a step",
    expect: "Go to step 2",
    en: "She presses “Ask about this step” and adds a picture of her screen.",
    why: "No need to explain where she is. It sees step 2 wasn’t finished and sends her back.",
  },
  {
    id: "q2",
    url: "/?demo=honor&lang=en&r=2#/",
    photo: "docs/demo/q2-tiny-text-chat.png",
    ask: "The text is too small, I can’t read it",
    tag: "2 / 3 · Can’t read it",
    expect: "From a CucuTech guide",
    en: "She asks on the home page, with a picture of her chat.",
    why: "Picks the right guide for her Honor phone and starts her at step 1, one step at a time.",
  },
  {
    id: "q3",
    url: "/?demo=honor&lang=en&r=3#/",
    photo: "docs/demo/q3-parcel-scam-sms.png",
    ask: "I got this message. Should I press the link?",
    tag: "3 / 3 · Is it a scam?",
    expect: "Ask family",
    en: "She sends a picture of a text message from a number she doesn’t know.",
    why: "Spots the parcel-fee scam: don’t click, don’t pay, ask family.",
  },
];

const STAGE = String.raw`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>stage</title>
<style>
  :root { --bg:#f6f1e8; --ink:#1b2620; --muted:#5d6b63; --green:#1f5e40; --soft:#e3efe7; --line:#e4dccd; }
  * { box-sizing:border-box; margin:0; padding:0; }
  html,body { width:1280px; height:720px; overflow:hidden; background:var(--bg); color:var(--ink);
    font-family:"Segoe UI","Microsoft YaHei","Noto Sans SC",Arial,sans-serif; }
  body::before { content:""; position:absolute; inset:0; background:radial-gradient(900px 600px at 18% 40%, #fff8 0, transparent 70%); }
  #phone { position:absolute; left:170px; top:24px; width:320px; height:672px; border-radius:46px; background:#18201c;
    padding:12px; box-shadow:0 30px 60px -20px #1b262055, 0 0 0 2px #2b3530 inset; }
  #screen { width:296px; height:648px; border-radius:34px; overflow:hidden; background:#f6f1e8; position:relative; }
  #screen iframe { width:390px; height:854px; border:0; transform:scale(0.759); transform-origin:0 0; transition:opacity .3s; }
  #panel { position:absolute; left:590px; top:0; width:600px; height:720px; display:flex; flex-direction:column; justify-content:center; gap:22px; }
  .tag { align-self:flex-start; background:var(--green); color:#fff; font-size:22px; font-weight:700; padding:8px 18px; border-radius:999px; }
  #ask { font-size:46px; font-weight:800; line-height:1.25; }
  #en { font-size:24px; color:var(--muted); line-height:1.4; }
  #why { display:flex; gap:14px; align-items:flex-start; font-size:25px; line-height:1.4; background:#fff; border:2px solid var(--line);
    border-radius:20px; padding:18px 22px; opacity:0; transform:translateY(12px); transition:opacity .45s, transform .45s; }
  #why.on { opacity:1; transform:none; }
  #why .tick { flex:none; width:36px; height:36px; border-radius:50%; background:var(--green); color:#fff; display:grid; place-items:center; font-size:22px; font-weight:800; }
  #speak { align-self:flex-start; display:flex; gap:10px; align-items:center; font-size:20px; color:var(--green); font-weight:700; opacity:0; transition:opacity .3s; }
  #speak.on { opacity:1; }
  #speak i { width:6px; height:18px; border-radius:3px; background:var(--green); animation:bar .9s ease-in-out infinite; }
  #speak i:nth-child(2){animation-delay:.15s} #speak i:nth-child(3){animation-delay:.3s} #speak i:nth-child(4){animation-delay:.45s}
  @keyframes bar { 0%,100%{transform:scaleY(.4)} 50%{transform:scaleY(1.2)} }
  .brand { position:absolute; right:40px; bottom:28px; display:flex; gap:10px; align-items:center; font-weight:800; color:var(--green); font-size:20px; }
  .logo { width:34px; height:34px; border-radius:10px; background:var(--green); display:grid; place-items:center; }
  .logo b { width:12px; height:20px; border-radius:3px; background:#fff; position:relative; }
  .logo b::after { content:""; position:absolute; left:3px; top:4px; width:6px; height:6px; border-radius:50%; border:2px solid #e8742a; box-sizing:border-box; }
  .card { position:absolute; inset:0; background:var(--bg); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:22px;
    text-align:center; opacity:0; pointer-events:none; transition:opacity .5s; z-index:10; }
  .card.on { opacity:1; }
  .card .logo { width:96px; height:96px; border-radius:28px; }
  .card .logo b { width:34px; height:56px; border-radius:8px; }
  .card .logo b::after { left:8px; top:10px; width:18px; height:18px; border-width:5px; }
  .card h1 { font-size:72px; color:var(--green); letter-spacing:-1px; }
  .card p { font-size:30px; color:var(--ink); max-width:980px; line-height:1.4; }
  .card .small { font-size:20px; color:var(--muted); }
  .card ul { list-style:none; display:flex; flex-direction:column; gap:14px; text-align:left; }
  .card li { font-size:32px; display:flex; gap:16px; align-items:center; }
  .card li span { width:42px; height:42px; border-radius:50%; background:var(--green); color:#fff; display:grid; place-items:center; font-size:24px; font-weight:800; flex:none; }
  .tap { position:absolute; width:46px; height:46px; margin:-23px 0 0 -23px; border-radius:50%; background:#e8742a55; border:3px solid #e8742a;
    pointer-events:none; z-index:5; animation:tap .7s ease-out forwards; }
  @keyframes tap { from{transform:scale(.4);opacity:1} to{transform:scale(1.5);opacity:0} }
</style></head><body>
  <div id="phone"><div id="screen"><iframe id="site" src="about:blank"></iframe></div></div>
  <div id="panel">
    <div class="tag" id="tag"></div>
    <div id="ask"></div>
    <div id="en"></div>
    <div id="speak"><i></i><i></i><i></i><i></i>&nbsp;Read aloud to her</div>
    <div id="why"><span class="tick">✓</span><span id="whyText"></span></div>
  </div>
  <div class="brand"><span class="logo"><b></b></span>CucuTech</div>
  <div class="card" id="title">
    <span class="logo"><b></b></span>
    <h1>CucuTech</h1>
    <p>Grandma asks for help. CucuTech answers for <b>her</b> phone.</p>
    <p class="small">Live website · real AI answers · Honor X9d profile · waiting time cut</p>
  </div>
  <div class="card" id="end">
    <h1>CucuTech</h1>
    <ul>
      <li><span>✓</span>Knows where she’s stuck</li>
      <li><span>✓</span>Knows her phone (Honor first)</li>
      <li><span>✓</span>Stops scams, calls family</li>
    </ul>
    <p class="small">No install · 中文 · Bahasa Melayu · தமிழ் · English<br>Phone screens shown are mock-ups with made-up names</p>
  </div>
</body></html>`;

const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
const page = await context.newPage();
// The stage is served from the site's own origin so the site iframe is same-origin and easy to drive.
await page.route(`${SITE}/__demo-stage`, (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: STAGE }));
await page.goto(`${SITE}/__demo-stage`);

// ---- recording (Chrome DevTools screencast: one JPEG per painted frame, with timestamps) ----
const cdp = await context.newCDPSession(page);
const frames = [];
let n = 0;
cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
  const file = `f${String(n++).padStart(5, "0")}.jpg`;
  writeFileSync(join(FRAMES, file), Buffer.from(data, "base64"));
  frames.push({ t: metadata.timestamp, file });
  try { await cdp.send("Page.screencastFrameAck", { sessionId }); } catch {}
});
const events = {};
const mark = (name) => { events[name] = Date.now() / 1000; console.log(name); };
const wait = (ms) => page.waitForTimeout(ms);

const site = page.frameLocator("#site");
const siteFrame = () => page.frame({ url: (u) => u.startsWith(SITE) && !u.includes("__demo-stage") });

async function load(url) {
  await page.evaluate(() => (document.getElementById("site").style.opacity = "0"));
  await page.evaluate((src) => {
    const f = document.getElementById("site");
    if (f.contentWindow) f.contentWindow.__old = true; // so we wait for the NEW page, not the old one
    f.src = src;
  }, SITE + url);
  await page.waitForFunction(() => {
    const w = document.getElementById("site").contentWindow;
    return w && !w.__old && w.document.readyState === "complete" && w.document.head && w.document.querySelector("button");
  });
  // Hide the localhost-only highlight tool.
  await page.evaluate(() => {
    const d = document.getElementById("site").contentDocument;
    const s = d.createElement("style");
    s.textContent = ".dev-tools{display:none!important}";
    d.head.appendChild(s);
  });
  await wait(700);
  await page.evaluate(() => (document.getElementById("site").style.opacity = "1"));
  await wait(350);
}

/** Tap a button in the site with a visible touch ripple at the same spot. */
async function tap(locator) {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  if (b) await page.evaluate(([x, y]) => {
    const d = document.createElement("div");
    d.className = "tap"; d.style.left = x + "px"; d.style.top = y + "px";
    document.body.appendChild(d); setTimeout(() => d.remove(), 800);
  }, [b.x + b.width / 2, b.y + b.height / 2]);
  await wait(120);
}

async function caption(q) {
  await page.evaluate((q) => {
    document.getElementById("tag").textContent = q.tag;
    document.getElementById("ask").textContent = q.ask;
    document.getElementById("en").textContent = q.en;
    document.getElementById("whyText").textContent = q.why;
    document.getElementById("why").classList.remove("on");
    document.getElementById("speak").classList.remove("on");
  }, q);
}

await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });

// ---- title ----
await page.evaluate(() => document.getElementById("title").classList.add("on"));
mark("title_start");
await load(QUESTIONS[0].url);
await caption(QUESTIONS[0]);
await wait(2600);
mark("title_end");
await page.evaluate(() => document.getElementById("title").classList.remove("on"));

const replies = {};
for (const [i, q] of QUESTIONS.entries()) {
 // AI answers vary. Retake a question (up to 3 times) when its key button is missing;
 // marks are overwritten, so edit.mjs uses the last take.
 for (let take = 1; take <= 3; take++) {
  if (i > 0 || take > 1) {
    await caption(q);
    await load(q.url);
  }
  await wait(450);
  mark(`${q.id}_start`);

  if (q.quoteStep) {
    const ask = site.getByRole("button", { name: "Ask about this step" });
    await tap(ask);
    await ask.click();
    await wait(700);
  }
  const scope = q.quoteStep ? site.locator(".sheet") : site.locator("body");
  const photoBtn = scope.getByRole("button", { name: "Add picture" });
  await tap(photoBtn);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), photoBtn.click()]);
  await chooser.setFiles(join(ROOT, q.photo));
  await wait(550);

  const box = scope.locator("textarea");
  await box.click();
  await box.pressSequentially(q.ask, { delay: 45 });
  await wait(300);
  const send = scope.getByRole("button", { name: "Send" });
  await tap(send);
  const before = await scope.locator(".msg-assistant .msg-foot").count();
  await send.click();
  mark(`${q.id}_sent`);

  await scope.locator(".msg-assistant .msg-foot").nth(before).waitFor({ timeout: 90_000 });
  await wait(250); // let the smooth scroll to the answer start
  mark(`${q.id}_answer`);
  replies[q.id] = await scope.locator(".msg-assistant").last().innerText();
  if (!replies[q.id].includes(q.expect) && take < 3) {
    console.log(`${q.id} take ${take}: no "${q.expect}", retaking`);
    continue;
  }
  await page.evaluate(() => document.getElementById("speak").classList.add("on"));
  await wait(900);
  await page.evaluate(() => document.getElementById("why").classList.add("on"));
  await wait(1700);
  // Bring the answer's buttons ("Go to step 2", "Ask family") into view, keeping as much of the answer as fits.
  await page.evaluate(() => {
    const d = document.getElementById("site").contentDocument;
    const answers = d.querySelectorAll(".msg-assistant");
    const last = answers[answers.length - 1];
    (last?.querySelector(".msg-actions") ?? last?.querySelector(".msg-foot"))?.scrollIntoView({ block: "end", behavior: "smooth" });
  });
  await wait(4200);
  mark(`${q.id}_end`);
  break;
 }
}

// ---- end card ----
await page.evaluate(() => document.getElementById("end").classList.add("on"));
mark("end_start");
await wait(3600);
mark("end_end");

await cdp.send("Page.stopScreencast");
await wait(300);
writeFileSync(join(OUT, "events.json"), JSON.stringify({ events, frames, replies }, null, 1));
console.log("frames:", frames.length);
console.log(replies);
await browser.close();
