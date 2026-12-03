// Builds the cards for the 2-minute video as a PowerPoint deck, then has PowerPoint export each slide
// as a 1920×1080 PNG for the video editor.
//
//   cd tools/demo-video && node slides.mjs
//   → docs/demo/slides/cucutech-video-slides.pptx and docs/demo/slides/png/NN-name.png
//
// Same look as the website and the recorded shots: green on cream, orange only for "the ring that marks
// where to press". Words in [square brackets] are for you to fill in (proof numbers, quote, repo link);
// edit them in PowerPoint and re-export (File → Export → PNG, or run export-slides.ps1).

import pptxgen from "pptxgenjs";
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const OUT = join(ROOT, "docs/demo/slides");
const PNG = join(OUT, "png");
const DECK = join(OUT, "cucutech-video-slides.pptx");

// Icons come from the website's own set (lucide-react), drawn to PNG in Edge.
const webRequire = createRequire(join(ROOT, "web/package.json"));
const React = webRequire("react");
const { renderToStaticMarkup } = webRequire("react-dom/server");
const lucide = webRequire("lucide-react");

const C = {
  green: "1F5E40",
  greenDark: "174A32",
  cream: "F6F1E8",
  ink: "1B2620",
  muted: "5D6B63",
  soft: "E3EFE7",
  line: "E4DCCD",
  orange: "E8742A",
  white: "FFFFFF",
  greyTint: "ECE9E3",
};
const LATIN = "Segoe UI";
const ZH = "Microsoft YaHei";
const TA = "Nirmala UI";

// ---------------------------------------------------------------- images (logo + icons)
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 2 });
async function svgToPng(svg) {
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  const buf = await page.locator("svg").screenshot({ omitBackground: true });
  return "image/png;base64," + buf.toString("base64");
}
const iconCache = new Map();
async function icon(name, color) {
  const key = `${name}-${color}`;
  if (!iconCache.has(key)) {
    const svg = renderToStaticMarkup(React.createElement(lucide[name], { color: `#${color}`, size: 256, strokeWidth: 2 }));
    iconCache.set(key, await svgToPng(svg));
  }
  return iconCache.get(key);
}
const logo = await svgToPng(readFileSync(join(ROOT, "web/public/icon.svg"), "utf8").replace("<svg ", '<svg width="256" height="256" '));

// ---------------------------------------------------------------- deck
const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 × 5.625 in
pres.title = "CucuTech · 2-minute video cards";
pres.theme = { headFontFace: LATIN, bodyFontFace: LATIN };

pres.defineSlideMaster({
  title: "LIGHT",
  background: { color: C.cream },
  objects: [
    { image: { data: logo, x: 8.55, y: 5.08, w: 0.3, h: 0.3 } },
    { text: { text: "CucuTech", options: { x: 8.9, y: 5.06, w: 0.95, h: 0.34, fontFace: LATIN, fontSize: 12, bold: true, color: C.green, margin: 0, valign: "middle" } } },
  ],
});
pres.defineSlideMaster({ title: "DARK", background: { color: C.green } });

const T = (text, opts) => ({ text, options: opts ?? {} });
const zh = (text, opts = {}) => T(text, { fontFace: ZH, ...opts });
function title(slide, text, color = C.ink) {
  slide.addText(text, { x: 0.6, y: 0.35, w: 8.8, h: 0.75, fontFace: LATIN, fontSize: 34, bold: true, color, margin: 0, valign: "middle", isTextBox: true });
}
/** The motif: an orange ring, like the one that circles the button to press on every guide picture. */
function ring(slide, x, y, d, width = 4, transparency = 0) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { type: "none" }, line: { color: C.orange, width, transparency } });
}
async function iconDot(slide, name, x, y, d, bg, fg) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: bg }, line: { type: "none" } });
  const pad = d * 0.24;
  slide.addImage({ data: await icon(name, fg), x: x + pad, y: y + pad, w: d - 2 * pad, h: d - 2 * pad });
}
const shadow = () => ({ type: "outer", color: "1B2620", blur: 8, offset: 2, angle: 90, opacity: 0.12 });

const slides = []; // [file name, slide]

// ---- 1 · Title ------------------------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: "DARK" });
  ring(s, -1.9, 3.75, 3.4, 6, 55);
  ring(s, 8.1, -1.1, 2.8, 6, 55);
  s.addImage({ data: logo, x: 4.4, y: 0.85, w: 1.2, h: 1.2 });
  s.addText("CucuTech", { x: 1, y: 2.2, w: 8, h: 0.95, fontFace: LATIN, fontSize: 54, bold: true, color: C.white, align: "center", margin: 0, isTextBox: true });
  s.addText("The patient grandchild in every phone", { x: 1, y: 3.15, w: 8, h: 0.55, fontFace: LATIN, fontSize: 24, color: C.cream, align: "center", margin: 0, isTextBox: true });
  s.addText("Phone help for elders: for their phone, in their language, one step at a time", { x: 1.2, y: 3.75, w: 7.6, h: 0.45, fontFace: LATIN, fontSize: 15, color: "BFD6C8", align: "center", margin: 0, isTextBox: true });
  s.addText("ILMUcode: Jom Bina Hackathon · YTL AI Labs", { x: 1, y: 4.85, w: 8, h: 0.35, fontFace: LATIN, fontSize: 12, color: "BFD6C8", align: "center", margin: 0, isTextBox: true });
  s.addNotes("0:20–0:24 · Title card. VO: “So I built CucuTech.” (Cucu is Malay for grandchild.)");
  slides.push(["01-title", s]);
}

// ---- 2 · The problem ------------------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: "LIGHT" });
  title(s, "Every week, the same questions");
  const asks = [
    ["这个聊天怎么删？", "How do I delete this chat?"],
    ["手机满了，怎么办？", "My phone is full. What do I do?"],
    ["这个短信是真的吗？", "Is this message real?"],
  ];
  for (const [i, [q, en]] of asks.entries()) {
    const y = 1.35 + i * 1.18;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y, w: 4.7, h: 0.98, rectRadius: 0.16, fill: { color: C.white }, line: { color: C.line, width: 1 }, shadow: shadow() });
    s.addText([zh(`「${q}」`, { fontSize: 22, bold: true, color: C.ink, breakLine: true }), T(en, { fontSize: 14, color: C.muted, italic: true })], {
      x: 0.85, y: y + 0.1, w: 4.3, h: 0.78, fontFace: LATIN, margin: 0, valign: "middle", isTextBox: true,
    });
  }
  const stats = [
    ["80+", "Grandma and grandpa's age"],
    ["2", "Honor phones, set to Mandarin"],
    ["1", "grandchild, not always nearby, not always patient"],
  ];
  for (const [i, [big, label]] of stats.entries()) {
    const y = 1.3 + i * 1.12;
    s.addText(big, { x: 5.9, y, w: 1.25, h: 0.9, fontFace: LATIN, fontSize: 44, bold: true, color: C.green, margin: 0, valign: "middle", isTextBox: true });
    s.addText(label, { x: 7.2, y, w: 2.3, h: 0.9, fontFace: LATIN, fontSize: 15, color: C.ink, margin: 0, valign: "middle", isTextBox: true });
  }
  s.addText("They feel like a burden for asking, so they stop trying.", { x: 5.9, y: 4.45, w: 3.6, h: 0.4, fontFace: LATIN, fontSize: 14, italic: true, color: C.muted, margin: 0, isTextBox: true });
  s.addNotes("0:00–0:10 · Use under (or instead of) the grandparents opening shot. VO: “My grandparents are both over 80. Every week they ask me the same things… And honestly, I'm not always patient.”");
  slides.push(["02-problem", s]);
}

// ---- 3 · Split screen frame -----------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: "LIGHT" });
  title(s, "Same question. Two answers.");
  const cols = [
    { x: 0.6, label: "Asking ChatGPT", pill: C.muted, slotFill: C.greyTint, hint: "Put the ChatGPT screen recording here",
      icon: "X", iconBg: "F6DCCB", iconFg: C.orange,
      points: ["Doesn't know which phone she has", "Menus for “Android” in general", "A long list to remember"] },
    { x: 5.1, label: "CucuTech", pill: C.green, slotFill: C.soft, hint: "Put shots/01-phone-full/phone.mp4 here",
      icon: "Check", iconBg: C.soft, iconFg: C.green,
      points: ["Knows her Honor X9d", "Guides made for her brand", "One step, button circled, read aloud"] },
  ];
  for (const c of cols) {
    s.addText(c.label, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.17, x: c.x, y: 1.2, w: 1.9, h: 0.38, fill: { color: c.pill }, fontFace: LATIN, fontSize: 14, bold: true, color: C.white, align: "center", valign: "middle", margin: 0 });
    // Phone-shaped slot, same shape as phone.mp4 (480 × 1008).
    s.addText(c.hint, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.2, x: c.x, y: 1.75, w: 1.67, h: 3.5, fill: { color: c.slotFill }, line: { color: C.line, width: 1.5, dashType: "dash" }, fontFace: LATIN, fontSize: 11, color: C.muted, align: "center", valign: "middle", margin: 0.15 });
    for (const [i, p] of c.points.entries()) {
      const y = 2.0 + i * 0.95;
      await iconDot(s, c.icon, c.x + 1.95, y, 0.42, c.iconBg, c.iconFg);
      s.addText(p, { x: c.x + 2.5, y: y - 0.1, w: 1.75, h: 0.62, fontFace: LATIN, fontSize: 14, color: C.ink, margin: 0, valign: "middle", isTextBox: true });
    }
  }
  s.addNotes("0:10–0:20 · Lay the ChatGPT phone recording over the left slot and docs/demo/shots/01-phone-full/phone.mp4 over the right one (same question: 我的手机满了，怎么清理？). Check the left-hand points against what ChatGPT actually answered before using them. VO: “They could ask ChatGPT. But it doesn't know she has an Honor phone…”");
  slides.push(["03-split-screen", s]);
}

// ---- 4 · Chapter: the CucuHelp app ----------------------------------------------------------
{
  const s = pres.addSlide({ masterName: "DARK" });
  // A simple phone with the orange ring around "the button".
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.95, y: 0.7, w: 2.2, h: 4.25, rectRadius: 0.3, fill: { color: C.greenDark }, line: { color: "0F3323", width: 3 } });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 1.1, y: 0.9, w: 1.9, h: 3.85, rectRadius: 0.18, fill: { color: C.cream }, line: { type: "none" } });
  for (let i = 0; i < 5; i++) s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 1.3, y: 1.15 + i * 0.6, w: 1.5, h: 0.36, rectRadius: 0.08, fill: { color: i === 2 ? C.white : "E7E1D5" }, line: { type: "none" } });
  ring(s, 1.75, 2.13, 0.6, 4);
  s.addShape(pres.shapes.OVAL, { x: 2.35, y: 4.05, w: 0.48, h: 0.48, fill: { color: C.green }, line: { color: C.white, width: 2 } });
  s.addText("For families who want more", { x: 3.75, y: 0.75, w: 5.7, h: 0.5, fontFace: LATIN, fontSize: 16, color: "BFD6C8", margin: 0, isTextBox: true });
  s.addText("The CucuHelp app", { x: 3.75, y: 1.2, w: 5.7, h: 0.8, fontFace: LATIN, fontSize: 38, bold: true, color: C.white, margin: 0, isTextBox: true });
  const rows = [
    ["ScanEye", "Sees her real screen"],
    ["MousePointerClick", "Circles the real button to press"],
    ["HandHelping", "Can do it for her, and always asks before deleting"],
  ];
  for (const [i, [ic, text]] of rows.entries()) {
    const y = 2.3 + i * 0.75;
    await iconDot(s, ic, 3.75, y, 0.5, C.cream, C.green);
    s.addText(text, { x: 4.45, y, w: 5.0, h: 0.5, fontFace: LATIN, fontSize: 17, color: C.white, margin: 0, valign: "middle", isTextBox: true });
  }
  s.addText("Optional · Android · installed by family", { x: 3.75, y: 4.6, w: 5.7, h: 0.35, fontFace: LATIN, fontSize: 12, color: "BFD6C8", margin: 0, isTextBox: true });
  s.addNotes("1:08–1:10 · Card before your own CucuHelp phone recording. VO: “For families who want more, the optional CucuHelp app sees her real screen, points at the real button, and can do it for her, always asking before anything is deleted.”");
  slides.push(["04-cucuhelp-chapter", s]);
}

// ---- 5 · Proof of use (fill in after the session) -------------------------------------------
{
  const s = pres.addSlide({ masterName: "LIGHT" });
  title(s, "Grandma and grandpa tried it");
  s.addText("[Photo of grandma or grandpa using it, with their permission]", { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.2, x: 0.6, y: 1.3, w: 3.3, h: 3.65, fill: { color: C.soft }, line: { color: C.line, width: 1.5, dashType: "dash" }, fontFace: LATIN, fontSize: 12, color: C.muted, align: "center", valign: "middle", margin: 0.2 });
  const stats = [["[N]", "tasks done on their own"], ["[N]", "times they had to ask me"], ["[N] s", "per task, on average"]];
  for (const [i, [big, label]] of stats.entries()) {
    const x = 4.3 + i * 1.75;
    s.addText(big, { x, y: 1.3, w: 1.6, h: 0.75, fontFace: LATIN, fontSize: 36, bold: true, color: C.green, margin: 0, isTextBox: true });
    s.addText(label, { x, y: 2.05, w: 1.55, h: 0.6, fontFace: LATIN, fontSize: 13, color: C.ink, margin: 0, valign: "top", isTextBox: true });
  }
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 4.3, y: 2.95, w: 5.1, h: 1.95, rectRadius: 0.16, fill: { color: C.white }, line: { color: C.line, width: 1 }, shadow: shadow() });
  s.addText([zh("「[她的原话]」", { fontSize: 22, bold: true, color: C.ink, breakLine: true }), T("“[Her words, in English]”", { fontSize: 15, italic: true, color: C.muted, breakLine: true }), T("— Grandma, [age]", { fontSize: 13, color: C.green, bold: true })], {
    x: 4.6, y: 3.1, w: 4.6, h: 1.65, fontFace: LATIN, margin: 0, valign: "middle", paraSpaceAfter: 4, isTextBox: true,
  });
  s.addNotes("1:25–1:40 · Fill in the brackets from docs/INTERVIEWS.md after the test session, then re-export. Only real numbers. VO: “This week, grandma and grandpa tried it on their own phones.” Then let her quote play.");
  slides.push(["05-proof-FILL-IN", s]);
}

// ---- 6 · How it works -----------------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: "LIGHT" });
  title(s, "How it works");
  const boxes = [
    { icon: "Smartphone", head: "Her phone", lines: ["The CucuTech website", "No install", "Speak, type or send a photo"], fill: C.white },
    { icon: "ShieldCheck", head: "CucuTech server", lines: ["The AI key never reaches the phone", "Checks every answer before she sees it", "Safety rules: no codes, no money transfers"], fill: C.white },
    { icon: "Sparkles", head: "ILMU · YTL AI Labs", lines: ["ilmu-v3.1: the chat", "ilmu-asr-v4.2: listens", "ilmu-tts-v2.1: reads aloud"], fill: C.soft },
  ];
  for (const [i, b] of boxes.entries()) {
    const x = 0.6 + i * 3.05;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.25, w: 2.7, h: 2.85, rectRadius: 0.16, fill: { color: b.fill }, line: { color: C.line, width: 1 }, shadow: shadow() });
    await iconDot(s, b.icon, x + 0.25, 1.5, 0.55, C.green, C.white);
    s.addText(b.head, { x: x + 0.25, y: 2.15, w: 2.3, h: 0.42, fontFace: LATIN, fontSize: 17, bold: true, color: C.ink, margin: 0, isTextBox: true });
    s.addText(b.lines.map((l, j) => T(l, { bullet: true, breakLine: j < b.lines.length - 1 })), { x: x + 0.25, y: 2.6, w: 2.35, h: 1.4, fontFace: LATIN, fontSize: 12, color: C.ink, margin: 0, valign: "top", paraSpaceAfter: 4, isTextBox: true });
    if (i < 2) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.75, y: 2.45, w: 0.25, h: 0.3, fill: { color: C.orange }, line: { type: "none" } });
  }
  s.addText("Guides for her brand: Honor first, then Samsung, Xiaomi, OPPO, vivo and more", { x: 0.6, y: 4.25, w: 8.8, h: 0.35, fontFace: LATIN, fontSize: 14, color: C.ink, margin: 0, isTextBox: true });
  const langs = [["中文", ZH], ["Bahasa Melayu", LATIN], ["தமிழ்", TA], ["English", LATIN]];
  let lx = 0.6;
  for (const [l, font] of langs) {
    const w = 0.35 + l.length * (font === LATIN ? 0.1 : 0.2);
    s.addText(l, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.16, x: lx, y: 4.7, w, h: 0.36, fill: { color: C.green }, fontFace: font, fontSize: 13, bold: true, color: C.white, align: "center", valign: "middle", margin: 0 });
    lx += w + 0.15;
  }
  s.addNotes("1:40–1:52 · VO: “The chat runs on ILMU's ilmu-v3.1, and ILMU's speech models listen and read aloud. It works in Mandarin, Malay, Tamil and English.” (Tamil read-aloud uses the phone's own voice for now.)");
  slides.push(["06-how-it-works", s]);
}

// ---- 7 · End card ---------------------------------------------------------------------------
{
  const s = pres.addSlide({ masterName: "DARK" });
  ring(s, 7.9, 3.3, 3.4, 6, 55);
  s.addImage({ data: logo, x: 0.8, y: 0.9, w: 0.95, h: 0.95 });
  s.addText("CucuTech", { x: 1.95, y: 0.92, w: 6, h: 0.9, fontFace: LATIN, fontSize: 44, bold: true, color: C.white, margin: 0, valign: "middle", isTextBox: true });
  s.addText("No install. No scary permissions.", { x: 0.8, y: 2.1, w: 8.4, h: 0.5, fontFace: LATIN, fontSize: 22, color: C.cream, margin: 0, isTextBox: true });
  s.addText([T("Try it  ", { color: "BFD6C8", fontSize: 18 }), T("ilmu-b34ed.web.app", { color: C.white, fontSize: 28, bold: true })], { x: 0.8, y: 2.85, w: 8.4, h: 0.6, fontFace: LATIN, margin: 0, valign: "middle", isTextBox: true });
  s.addText([T("Code  ", { color: "BFD6C8", fontSize: 18 }), T("github.com/[your-repo]", { color: C.white, fontSize: 20 })], { x: 0.8, y: 3.5, w: 8.4, h: 0.5, fontFace: LATIN, margin: 0, valign: "middle", isTextBox: true });
  s.addText("Built for my grandparents, both 80+  ·  中文 · Bahasa Melayu · தமிழ் · English", { x: 0.8, y: 4.75, w: 8.4, h: 0.35, fontFace: LATIN, fontSize: 12, color: "BFD6C8", margin: 0, isTextBox: true });
  s.addNotes("1:52–2:00 · Put the real GitHub repo link in. VO: “No install. No scary permissions. CucuTech.”");
  slides.push(["07-end", s]);
}

await browser.close();

mkdirSync(PNG, { recursive: true });
await pres.writeFile({ fileName: DECK });
console.log("wrote", DECK);

// PowerPoint draws the PNGs, so they look exactly like the deck.
execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(HERE, "export-slides.ps1"), DECK, PNG, slides.map(([n]) => n).join(",")], { stdio: "inherit" });
