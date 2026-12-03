// Draws an illustrated phone screen (SVG) for every guide step and writes the matching
// highlight box into the guide JSON. These pictures stand in until real screenshots exist:
// a real .webp/.png/.jpg in the same folder always wins over the .svg (see imageCandidates).
//
//   node scripts/guide-art.mjs        (or: npm run guide-art)
//
// Output: public/guides/img/<brand|default>/<guideId>/<stepId>.svg
// All names and messages are made up. Labels are English, matching the guide texts.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const IMG = join(WEB, "public/guides/img");
const GUIDES = join(WEB, "src/guides");

const W = 360;
const H = 760;
const FONT = "Roboto,'Segoe UI','Noto Sans','Noto Sans SC','Microsoft YaHei',Arial,sans-serif";
const C = { green: "#1DAA61", waGreen: "#25D366", fb: "#1877F2", grey: "#667781", line: "#E9EDEF", ink: "#111B21" };

// ---------- drawing helpers ----------

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const r3 = (n) => Math.round(n * 1000) / 1000;
/** Highlight box in image fractions, as the guide JSON wants it. */
const box = (x, y, w, h) => [r3(x / W), r3(y / H), r3(w / W), r3(h / H)];

function text(x, y, s, { size = 16, weight = 400, fill = C.ink, anchor = "start" } = {}) {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`;
}
const rect = (x, y, w, h, fill, rx = 0, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
const circle = (cx, cy, r, fill, extra = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const chevron = (x, y, stroke = "#9AA0A6") => `<path d="M${x} ${y - 6} l6 6 -6 6" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const back = (x, y, stroke = C.ink) => `<path d="M${x + 14} ${y} H${x} M${x + 7} ${y - 7} L${x} ${y} L${x + 7} ${y + 7}" fill="none" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const dots = (x, y, fill = C.ink) => [0, 1, 2].map((i) => circle(x, y - 7 + i * 7, 2.2, fill)).join("");

function statusBar(dark = false) {
  const f = dark ? "#fff" : C.ink;
  const bars = [0, 1, 2, 3].map((i) => rect(282 + i * 5, 18 - i * 3, 3, 4 + i * 3, f, 1)).join("");
  return `${text(22, 22, "10:30", { size: 14, weight: 500, fill: f })}${bars}
    <path d="M308 13 q8 -6 16 0 M311 16 q5 -4 10 0" fill="none" stroke="${f}" stroke-width="1.8" stroke-linecap="round"/>${circle(316, 19, 1.6, f)}
    ${rect(330, 11, 20, 10, "none", 2.5, `stroke="${f}" stroke-width="1.4"`)}${rect(332, 13, 13, 6, f, 1)}`;
}
const navPill = (dark = false) => rect(W / 2 - 54, H - 14, 108, 4, dark ? "#fff" : "#1f1f1f", 2, 'opacity="0.55"');

function screen(body, { bg = "#fff", dark = false } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
<defs>
  <linearGradient id="wall" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#3a6ea5"/><stop offset="0.55" stop-color="#4e9ab0"/><stop offset="1" stop-color="#7cc4a8"/></linearGradient>
</defs>
${rect(0, 0, W, H, bg)}
${body}
${statusBar(dark)}
${navPill(dark)}
</svg>
`;
}

// ---------- app icons (simple drawings, not logos) ----------

function gear(cx, cy, r, fill) {
  const teeth = Array.from({ length: 8 }, (_, i) => `<rect x="${cx - r * 0.18}" y="${cy - r * 1.05}" width="${r * 0.36}" height="${r * 0.5}" rx="2" fill="${fill}" transform="rotate(${i * 45} ${cx} ${cy})"/>`).join("");
  return `${teeth}${circle(cx, cy, r * 0.78, fill)}${circle(cx, cy, r * 0.32, "#8E9AA6")}`;
}
function chatBubble(cx, cy, s, fill, inner) {
  // round speech bubble with a small tail at the bottom left and a phone handset inside
  return `<path d="M${cx - s * 0.62} ${cy + s * 0.62} l${s * 0.16} -${s * 0.36} a${s * 0.58} ${s * 0.58} 0 1 1 ${s * 0.22} ${s * 0.2} z" fill="${fill}"/>
    <path d="M${cx - s * 0.2} ${cy - s * 0.26} q-0.1 ${s * 0.36} ${s * 0.42} ${s * 0.5} l${s * 0.1} -${s * 0.12} -${s * 0.16} -${s * 0.1} -${s * 0.08} ${s * 0.07} q-${s * 0.16} -${s * 0.08} -${s * 0.2} -${s * 0.2} l${s * 0.07} -${s * 0.08} -${s * 0.1} -${s * 0.16} z" fill="${inner}"/>`;
}

const ICONS = {
  settings: (x, y, s) => rect(x, y, s, s, "#8E9AA6", s * 0.26) + gear(x + s / 2, y + s / 2, s * 0.3, "#fff"),
  whatsapp: (x, y, s) => rect(x, y, s, s, C.waGreen, s * 0.26) + chatBubble(x + s / 2, y + s / 2, s * 0.62, "#fff", C.waGreen),
  facebook: (x, y, s) => rect(x, y, s, s, C.fb, s * 0.26) + text(x + s * 0.56, y + s * 0.86, "f", { size: s * 0.82, weight: 700, fill: "#fff", anchor: "middle" }),
  phone: (x, y, s) => rect(x, y, s, s, "#34A853", s * 0.26) + `<path d="M${x + s * 0.32} ${y + s * 0.26} q-${s * 0.04} ${s * 0.32} ${s * 0.4} ${s * 0.46} l${s * 0.06} -${s * 0.12} -${s * 0.14} -${s * 0.1} -${s * 0.06} ${s * 0.06} q-${s * 0.12} -${s * 0.06} -${s * 0.16} -${s * 0.16} l${s * 0.06} -${s * 0.06} -${s * 0.1} -${s * 0.14} z" fill="#fff"/>`,
  messages: (x, y, s) => rect(x, y, s, s, "#1A73E8", s * 0.26) + rect(x + s * 0.22, y + s * 0.26, s * 0.56, s * 0.4, "#fff", s * 0.1) + `<path d="M${x + s * 0.32} ${y + s * 0.64} l0 ${s * 0.12} ${s * 0.14} -${s * 0.12} z" fill="#fff"/>`,
  camera: (x, y, s) => rect(x, y, s, s, "#3C4043", s * 0.26) + rect(x + s * 0.2, y + s * 0.32, s * 0.6, s * 0.42, "#fff", s * 0.08) + circle(x + s / 2, y + s * 0.53, s * 0.13, "#3C4043"),
  browser: (x, y, s) => rect(x, y, s, s, "#fff", s * 0.26) + circle(x + s / 2, y + s / 2, s * 0.3, "none", `stroke="#1A73E8" stroke-width="${s * 0.08}"`) + `<path d="M${x + s * 0.2} ${y + s / 2} H${x + s * 0.8} M${x + s / 2} ${y + s * 0.2} V${y + s * 0.8}" stroke="#1A73E8" stroke-width="${s * 0.05}"/>`,
  clock: (x, y, s) => rect(x, y, s, s, "#202124", s * 0.26) + circle(x + s / 2, y + s / 2, s * 0.3, "#fff") + `<path d="M${x + s / 2} ${y + s * 0.3} V${y + s / 2} H${x + s * 0.64}" stroke="#202124" stroke-width="${s * 0.05}" fill="none" stroke-linecap="round"/>`,
  calendar: (x, y, s) => rect(x, y, s, s, "#fff", s * 0.26) + rect(x + s * 0.2, y + s * 0.22, s * 0.6, s * 0.16, "#EA4335", s * 0.04) + text(x + s / 2, y + s * 0.76, "28", { size: s * 0.34, weight: 700, fill: "#202124", anchor: "middle" }),
  gallery: (x, y, s) => rect(x, y, s, s, "#F9AB00", s * 0.26) + `<path d="M${x + s * 0.18} ${y + s * 0.74} L${x + s * 0.4} ${y + s * 0.44} L${x + s * 0.56} ${y + s * 0.62} L${x + s * 0.66} ${y + s * 0.52} L${x + s * 0.82} ${y + s * 0.74} Z" fill="#fff"/>` + circle(x + s * 0.68, y + s * 0.3, s * 0.07, "#fff"),
  weather: (x, y, s) => rect(x, y, s, s, "#4FC3F7", s * 0.26) + circle(x + s * 0.42, y + s * 0.44, s * 0.17, "#FFEB3B") + rect(x + s * 0.3, y + s * 0.54, s * 0.46, s * 0.18, "#fff", s * 0.09),
  store: (x, y, s) => rect(x, y, s, s, "#fff", s * 0.26) + `<path d="M${x + s * 0.32} ${y + s * 0.22} L${x + s * 0.78} ${y + s / 2} L${x + s * 0.32} ${y + s * 0.78} Z" fill="#00A86B"/>`,
  notes: (x, y, s) => rect(x, y, s, s, "#FBBC04", s * 0.26) + [0, 1, 2].map((i) => rect(x + s * 0.24, y + s * (0.3 + i * 0.16), s * 0.52, s * 0.06, "#fff", 2)).join(""),
  files: (x, y, s) => rect(x, y, s, s, "#1E88E5", s * 0.26) + `<path d="M${x + s * 0.2} ${y + s * 0.3} h${s * 0.22} l${s * 0.06} ${s * 0.07} h${s * 0.32} v${s * 0.36} h-${s * 0.6} z" fill="#fff"/>`,
  calculator: (x, y, s) => rect(x, y, s, s, "#FF7043", s * 0.26) + text(x + s / 2, y + s * 0.66, "+ −", { size: s * 0.34, weight: 700, fill: "#fff", anchor: "middle" }),
  music: (x, y, s) => rect(x, y, s, s, "#E91E63", s * 0.26) + text(x + s / 2, y + s * 0.7, "♪", { size: s * 0.5, weight: 700, fill: "#fff", anchor: "middle" }),
  health: (x, y, s) => rect(x, y, s, s, "#fff", s * 0.26) + text(x + s / 2, y + s * 0.72, "♥", { size: s * 0.5, fill: "#E53935", anchor: "middle" }),
  video: (x, y, s) => rect(x, y, s, s, "#E53935", s * 0.26) + `<path d="M${x + s * 0.4} ${y + s * 0.32} L${x + s * 0.7} ${y + s / 2} L${x + s * 0.4} ${y + s * 0.68} Z" fill="#fff"/>`,
};

// ---------- home screen ----------

const GRID = [
  ["clock", "Clock"], ["calendar", "Calendar"], ["gallery", "Gallery"], ["weather", "Weather"],
  ["settings", "Settings"], ["whatsapp", "WhatsApp"], ["facebook", "Facebook"], ["store", "Play Store"],
  ["notes", "Notes"], ["files", "Files"], ["calculator", "Calculator"], ["music", "Music"],
];
const ICON = 58;
const colX = (c) => 51 + c * 86; // icon centre x
const rowY = (r) => 236 + r * 108; // icon top y

/** Home screen with app icons; returns the box around `target` (icon + name). */
function home(target) {
  let body = rect(0, 0, W, H, "url(#wall)");
  body += text(W / 2, 112, "10:30", { size: 64, weight: 300, fill: "#fff", anchor: "middle" });
  body += text(W / 2, 146, "Saturday, 28 November · 31°C", { size: 15, fill: "#fff", anchor: "middle" });
  let hl;
  GRID.forEach(([icon, label], i) => {
    const c = i % 4, r = Math.floor(i / 4);
    const x = colX(c) - ICON / 2, y = rowY(r);
    body += ICONS[icon](x, y, ICON);
    body += text(colX(c), y + ICON + 22, label, { size: 13.5, fill: "#fff", anchor: "middle" });
    if (icon === target) hl = box(colX(c) - 42, y - 8, 84, ICON + 40);
  });
  body += rect(16, 618, W - 32, 92, "#ffffff", 30, 'opacity="0.22"');
  ["phone", "messages", "camera", "browser"].forEach((icon, c) => (body += ICONS[icon](colX(c) - ICON / 2, 635, ICON)));
  return { svg: screen(body, { dark: true }), hl };
}

// ---------- WhatsApp ----------

const CHATS = [
  { name: "Family 家庭", msg: "Mei: Dinner at 7 ya", time: "10:15", color: "#7E57C2", unread: 3 },
  { name: "Mei Ling", msg: "Ma, I will call you tonight", time: "9:52", color: "#EC407A" },
  { name: "Ah Kow", msg: "Ok, see you on Sunday", time: "Yesterday", color: "#26A69A" },
  { name: "Kumar", msg: "Happy birthday uncle!", time: "Yesterday", color: "#FFA726" },
  { name: "Promo Shop", msg: "Big sale this weekend only!", time: "Thursday", color: "#78909C" },
  { name: "Siti", msg: "Thank you, take care", time: "25/11", color: "#5C6BC0" },
];
const ROW0 = 184;
const ROWH = 74;

function binIcon(cx, cy, s = C.ink) {
  return `<path d="M${cx - 8} ${cy - 6} h16 M${cx - 3} ${cy - 6} v-3 h6 v3 M${cx - 6} ${cy - 6} l1 15 h10 l1 -15" fill="none" stroke="${s}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
}
function pinIcon(cx, cy, s = C.ink) {
  return `<g transform="rotate(40 ${cx} ${cy})" fill="none" stroke="${s}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M${cx - 4} ${cy - 9} h8 M${cx - 3} ${cy - 9} v6 l-4 4 h14 l-4 -4 v-6 M${cx} ${cy + 1} v9"/></g>`;
}
function muteIcon(cx, cy, s = C.ink) {
  return `<g fill="none" stroke="${s}" stroke-width="2" stroke-linecap="round"><path d="M${cx - 7} ${cy + 4} h14 l-2 -3 v-4 a5 5 0 0 0 -10 0 v4 z M${cx - 2} ${cy + 7} h4 M${cx - 9} ${cy - 9} l18 18"/></g>`;
}
function archiveIcon(cx, cy, s = C.ink) {
  return `<g fill="none" stroke="${s}" stroke-width="2" stroke-linejoin="round"><rect x="${cx - 9}" y="${cy - 8}" width="18" height="5" rx="1"/><path d="M${cx - 7} ${cy - 3} v11 h14 v-11 M${cx - 3} ${cy + 1} h6"/></g>`;
}
function videoIcon(cx, cy, s = C.ink) {
  return `<g fill="none" stroke="${s}" stroke-width="2" stroke-linejoin="round"><rect x="${cx - 11}" y="${cy - 7}" width="15" height="14" rx="3"/><path d="M${cx + 4} ${cy - 2} l7 -4 v12 l-7 -4 z"/></g>`;
}
function callIcon(cx, cy, s = C.ink) {
  return `<path d="M${cx - 7} ${cy - 8} q-1 10 13 15 l2 -4 -4 -3 -2 2 q-4 -2 -5 -6 l2 -2 -3 -4 z" fill="none" stroke="${s}" stroke-width="2" stroke-linejoin="round"/>`;
}

/**
 * WhatsApp chat list. `selected`: index of a long-pressed chat (top bar turns into actions).
 * Returns boxes for rows and for the action icons.
 */
function waList({ selected = -1 } = {}) {
  let b = "";
  const boxes = { rows: [], pin: null, bin: null };
  if (selected < 0) {
    b += text(18, 66, "WhatsApp", { size: 25, weight: 700, fill: C.green });
    b += `<g fill="none" stroke="${C.ink}" stroke-width="2"><rect x="282" y="48" width="20" height="15" rx="3"/>${circle(292, 55.5, 4, "none")}</g>`;
    b += dots(336, 56);
  } else {
    b += back(18, 58);
    b += text(52, 65, "1", { size: 21, weight: 500 });
    const icons = [["pin", 174, pinIcon], ["bin", 216, binIcon], ["mute", 258, muteIcon], ["archive", 298, archiveIcon]];
    for (const [id, cx, draw] of icons) {
      b += draw(cx, 57);
      if (id === "pin" || id === "bin") boxes[id] = box(cx - 21, 35, 42, 44);
    }
    b += dots(338, 57);
  }
  b += rect(14, 90, W - 28, 42, "#F0F2F5", 21);
  b += `<g fill="none" stroke="${C.grey}" stroke-width="2"><circle cx="38" cy="110" r="7"/><path d="M43 115 l6 6" stroke-linecap="round"/></g>`;
  b += text(58, 116, "Search", { size: 16, fill: C.grey });
  [["All", true], ["Unread", false], ["Favourites", false], ["Groups", false]].forEach(([label, on], i) => {
    const x = [14, 66, 146, 252][i], w = [44, 72, 98, 72][i];
    b += rect(x, 142, w, 32, on ? "#D9FDD3" : "#F0F2F5", 16) + text(x + w / 2, 163, label, { size: 14, weight: 500, fill: on ? "#0A7B44" : C.grey, anchor: "middle" });
  });
  CHATS.forEach((c, i) => {
    const y = ROW0 + i * ROWH;
    if (i === selected) b += rect(0, y, W, ROWH, "#E7F8EE");
    b += circle(42, y + ROWH / 2, 25, c.color) + text(42, y + ROWH / 2 + 7, c.name[0], { size: 20, weight: 600, fill: "#fff", anchor: "middle" });
    if (i === selected) b += circle(60, y + ROWH / 2 + 18, 10, C.waGreen, 'stroke="#fff" stroke-width="2"') + `<path d="M55 ${y + ROWH / 2 + 18} l3.5 3.5 6 -6.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`;
    b += text(80, y + 31, c.name, { size: 17, weight: 600 });
    b += text(80, y + 55, c.msg, { size: 14.5, fill: C.grey });
    b += text(344, y + 30, c.time, { size: 12.5, fill: c.unread ? C.green : C.grey, anchor: "end" });
    if (c.unread) b += circle(334, y + 50, 10, C.waGreen) + text(334, y + 55, String(c.unread), { size: 12, weight: 700, fill: "#fff", anchor: "middle" });
    boxes.rows.push(box(0, y, W, ROWH));
  });
  b += rect(286, 620, 58, 58, C.waGreen, 18) + rect(301, 636, 24, 20, "#fff", 5) + `<path d="M313 650 v-8 M309 646 h8" stroke="${C.waGreen}" stroke-width="2.2" stroke-linecap="round"/>`;
  b += rect(0, 688, W, 72, "#fff") + `<line x1="0" y1="688" x2="${W}" y2="688" stroke="${C.line}"/>`;
  ["Chats", "Updates", "Communities", "Calls"].forEach((label, i) => {
    const cx = 45 + i * 90;
    if (i === 0) b += rect(cx - 30, 696, 60, 30, "#D9FDD3", 15);
    b += rect(cx - 9, 703, 18, 15, "none", 4, `stroke="${i === 0 ? "#0A7B44" : C.ink}" stroke-width="2"`);
    b += text(cx, 742, label, { size: 12.5, weight: i === 0 ? 700 : 400, anchor: "middle" });
  });
  return { b, boxes };
}

function waConfirm() {
  const { b } = waList({ selected: 4 });
  let d = b + rect(0, 0, W, H, "#000", 0, 'opacity="0.45"');
  d += rect(28, 286, W - 56, 196, "#fff", 26);
  d += text(54, 330, "Delete this chat?", { size: 21, weight: 600 });
  d += rect(54, 354, 20, 20, "none", 3, `stroke="${C.grey}" stroke-width="2"`);
  d += text(86, 369, "Also delete media received", { size: 15, fill: "#3B4A54" });
  d += text(86, 389, "in this chat from this phone", { size: 15, fill: "#3B4A54" });
  d += text(178, 450, "Cancel", { size: 16, weight: 600, fill: C.green, anchor: "middle" });
  d += text(272, 450, "Delete chat", { size: 16, weight: 600, fill: C.green, anchor: "middle" });
  return { svg: screen(d), hl: box(222, 422, 102, 44) };
}

function waChat() {
  let b = rect(0, 0, W, H, "#EFE7DE");
  for (let i = 0; i < 26; i++) b += circle((i * 97) % W, 120 + ((i * 53) % 560), 3, "#E2D8CC");
  b += rect(0, 0, W, 86, "#fff");
  b += back(14, 58);
  b += circle(58, 58, 19, CHATS[1].color) + text(58, 65, "M", { size: 17, weight: 600, fill: "#fff", anchor: "middle" });
  b += text(86, 54, "Mei Ling", { size: 18, weight: 600 }) + text(86, 74, "online", { size: 13, fill: C.grey });
  b += videoIcon(256, 58) + callIcon(300, 58) + dots(340, 58);
  const bubble = (y, s, out, time) => {
    const w = Math.min(240, s.length * 8.2 + 64);
    const x = out ? W - 12 - w : 12;
    return rect(x, y, w, 44, out ? "#D9FDD3" : "#fff", 10) + text(x + 12, y + 27, s, { size: 15.5 }) + text(x + w - 10, y + 37, time, { size: 11, fill: C.grey, anchor: "end" });
  };
  b += rect(W / 2 - 40, 110, 80, 26, "#fff", 8) + text(W / 2, 128, "Today", { size: 13, fill: C.grey, anchor: "middle" });
  b += bubble(152, "Ma, have you eaten?", false, "9:40");
  b += bubble(206, "Yes, just now", true, "9:45");
  b += bubble(260, "Ma, I will call you tonight", false, "9:52");
  b += bubble(314, "OK", true, "9:53");
  b += rect(10, 682, 286, 50, "#fff", 25) + text(48, 713, "Message", { size: 16, fill: C.grey });
  b += circle(324, 707, 25, C.waGreen) + rect(318, 696, 12, 16, "#fff", 6) + `<path d="M314 707 a10 10 0 0 0 20 0 M324 717 v4" fill="none" stroke="#fff" stroke-width="2"/>`;
  return { svg: screen(b), hl: box(232, 36, 46, 44) };
}

// ---------- Facebook ----------

function fbFeed() {
  let b = rect(0, 0, W, H, "#E4E6EB");
  b += rect(0, 0, W, 136, "#fff");
  b += text(16, 70, "facebook", { size: 30, weight: 700, fill: C.fb });
  [[254, "+"], [294, ""], [334, ""]].forEach(([cx, t], i) => {
    b += circle(cx, 60, 17, "#E4E6EB");
    if (i === 0) b += text(cx, 67, t, { size: 22, weight: 700, anchor: "middle" });
    if (i === 1) b += `<g fill="none" stroke="${C.ink}" stroke-width="2"><circle cx="${cx - 2}" cy="58" r="6"/><path d="M${cx + 3} 63 l5 5" stroke-linecap="round"/></g>`;
    if (i === 2) b += chatBubble(cx, 60, 20, C.ink, "#E4E6EB");
  });
  b += circle(36, 110, 18, "#B0BEC5") + rect(66, 94, 278, 34, "#F0F2F5", 17) + text(82, 116, "What's on your mind?", { size: 15, fill: "#65676B" });
  b += rect(0, 146, W, 470, "#fff");
  b += circle(36, 186, 20, "#43A047") + text(36, 193, "H", { size: 17, weight: 700, fill: "#fff", anchor: "middle" });
  b += text(66, 182, "Healthy Tips Daily", { size: 16, weight: 600 }) + text(66, 202, "2 h · Suggested for you", { size: 13, fill: "#65676B" });
  b += [0, 1, 2].map((i) => circle(292 + i * 7, 184, 2.4, "#65676B")).join("");
  b += `<path d="M328 177 l12 12 M340 177 l-12 12" stroke="#65676B" stroke-width="2" stroke-linecap="round"/>`;
  b += text(16, 240, "Eat this one fruit every day and", { size: 16 }) + text(16, 262, "you will never be sick again!", { size: 16 });
  b += rect(0, 278, W, 270, "#C8E6C9");
  b += circle(250, 340, 30, "#FFF59D") + `<path d="M0 548 L90 410 L160 480 L240 380 L360 520 L360 548 Z" fill="#81C784"/>`;
  b += text(16, 578, "👍 1.2K", { size: 13, fill: "#65676B" }) + text(344, 578, "86 comments", { size: 13, fill: "#65676B", anchor: "end" });
  ["Like", "Comment", "Share"].forEach((l, i) => (b += text(60 + i * 120, 606, l, { size: 14, weight: 600, fill: "#65676B", anchor: "middle" })));
  b += rect(0, 626, W, 120, "#fff") + circle(36, 666, 20, "#5C6BC0") + text(66, 662, "Choir Friends", { size: 16, weight: 600 }) + text(66, 682, "5 h", { size: 13, fill: "#65676B" });
  return { b, hl: box(276, 162, 48, 44) };
}

function fbSheet() {
  const { b } = fbFeed();
  let d = b + rect(0, 0, W, H, "#000", 0, 'opacity="0.45"');
  d += rect(0, 300, W, 470, "#fff", 20);
  d += rect(W / 2 - 20, 312, 40, 4, "#CED0D4", 2);
  const items = [
    ["Interested", "More of these posts will appear in your feed", "+"],
    ["Not interested", "Fewer of these posts will appear in your feed", "−"],
    ["Save post", "Add this to your saved items", "□"],
    ["Hide post", "See fewer posts like this", "×"],
    ["Report post", "We won't tell the person who reported this", "!"],
  ];
  let hl;
  items.forEach(([title, sub, glyph], i) => {
    const y = 332 + i * 76;
    d += circle(38, y + 32, 18, "#E4E6EB") + text(38, y + 39, glyph, { size: 19, weight: 700, anchor: "middle" });
    d += text(70, y + 29, title, { size: 17, weight: 600 }) + text(70, y + 50, sub, { size: 12.5, fill: "#65676B" });
    if (i === 1) hl = box(8, y + 2, W - 16, 68);
  });
  return { svg: screen(d), hl };
}

// ---------- Settings (one look; labels per brand) ----------

const ICON_COLORS = ["#1A73E8", "#1E88E5", "#34A853", "#00897B", "#F9A825", "#7E57C2", "#EF5350", "#26A69A", "#5C6BC0", "#43A047", "#FB8C00", "#8D6E63", "#546E7A"];

/** Card-style list rows. groups: [[label, ...], ...]. Returns svg and a map label → box. */
function list(groups, startY, { rowH = 56, icons = true, sub = {} } = {}) {
  let b = "";
  const boxes = {};
  let y = startY, k = 0;
  for (const g of groups) {
    const h = g.length * rowH + 8;
    b += rect(12, y, W - 24, h, "#fff", 18);
    g.forEach((label, i) => {
      const ry = y + 4 + i * rowH;
      const mid = ry + rowH / 2;
      if (icons) b += circle(42, mid, 14, ICON_COLORS[k++ % ICON_COLORS.length]) + circle(42, mid, 5, "#fff", 'opacity="0.9"');
      const tx = icons ? 70 : 28;
      if (sub[label]) {
        b += text(tx, mid - 3, label, { size: 17 }) + text(tx, mid + 17, sub[label], { size: 13, fill: "#80868B" });
      } else b += text(tx, mid + 6, label, { size: 17 });
      b += chevron(330, mid);
      if (i < g.length - 1) b += `<line x1="${tx}" y1="${ry + rowH}" x2="${W - 24}" y2="${ry + rowH}" stroke="#EEF0F2"/>`;
      boxes[label] = box(14, ry, W - 28, rowH);
    });
    y += h + 12;
  }
  return { b, boxes };
}

const SETTINGS_LISTS = {
  default: [["Wi-Fi", "Bluetooth", "Mobile network"], ["Wallpaper", "Display", "Sound", "Notifications"], ["Security", "Apps", "Battery", "Storage"], ["Privacy"]],
  honor: [["WLAN", "Bluetooth", "Mobile network"], ["Home screen & wallpaper", "Display & brightness", "Sounds & vibration", "Notifications & status bar"], ["Biometrics & password", "Apps", "Battery", "Storage"], ["Security"]],
  xiaomi: [["Wi-Fi", "Bluetooth", "Mobile networks"], ["Lock screen", "Display & brightness", "Sound & vibration", "Notifications"], ["Fingerprints & passwords", "Apps", "Battery", "Storage"], ["Privacy protection"]],
};
function settingsHome(brand, target) {
  const { b, boxes } = list(SETTINGS_LISTS[brand], 44);
  if (!boxes[target]) throw new Error(`settings ${brand}: no row "${target}"`);
  return { svg: screen(rect(0, 0, W, H, "#F1F3F5") + b, {}), hl: boxes[target] };
}

function subPage(title, groups, target, { startY = 104, opts = {}, extra = "" } = {}) {
  let b = rect(0, 0, W, H, "#F1F3F5");
  b += back(18, 66) + text(50, 73, title, { size: 22, weight: 600 });
  const { b: lb, boxes } = list(groups, startY, { icons: false, rowH: 62, ...opts });
  if (target && !boxes[target]) throw new Error(`${title}: no row "${target}"`);
  return { svg: screen(b + lb + extra), hl: target ? boxes[target] : null };
}

const DISPLAY_PAGES = {
  default: ["Display", [["Brightness", "Dark mode", "Night light", "Font size", "Display size", "Screen timeout"]], "Font size"],
  honor: ["Display & brightness", [["Brightness", "Dark mode", "Eye comfort", "Text and display size", "Screen resolution", "Screen refresh rate"]], "Text and display size"],
  samsung: ["Display", [["Light / Dark mode", "Brightness", "Eye comfort shield", "Font size and style", "Screen zoom", "Screen timeout"]], "Font size and style"],
  xiaomi: ["Display & brightness", [["Brightness level", "Dark mode", "Reading mode", "Text size", "Screen refresh rate", "Colour scheme"]], "Text size"],
};

function textSize() {
  let b = rect(0, 0, W, H, "#F1F3F5");
  b += back(18, 66) + text(50, 73, "Text size", { size: 22, weight: 600 });
  b += rect(12, 100, W - 24, 250, "#fff", 18);
  b += rect(28, 120, 230, 44, "#E3F2FD", 14) + text(42, 148, "Hello! 你好！", { size: 17 });
  b += rect(102, 176, 230, 44, "#E8F5E9", 14) + text(116, 204, "Apa khabar?", { size: 17 });
  b += text(28, 262, "This is how big the words", { size: 17, fill: "#3C4043" });
  b += text(28, 288, "on your phone will look.", { size: 17, fill: "#3C4043" });
  b += rect(12, 366, W - 24, 140, "#fff", 18);
  b += text(28, 400, "Text size", { size: 17, weight: 600 });
  const x0 = 60, x1 = 300, y = 452;
  b += text(36, y + 6, "A", { size: 14, fill: "#5F6368", anchor: "middle" }) + text(326, y + 9, "A", { size: 26, fill: "#5F6368", anchor: "middle" });
  b += rect(x0, y - 3, x1 - x0, 6, "#DADCE0", 3) + rect(x0, y - 3, 48, 6, "#1A73E8", 3);
  for (let i = 0; i <= 5; i++) b += circle(x0 + i * 48, y, 4, i <= 1 ? "#1A73E8" : "#BDC1C6");
  b += `<path d="M140 ${y - 26} H226 M216 ${y - 34} l10 8 -10 8" fill="none" stroke="#FF7A00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="7 6"/>`;
  b += circle(x0 + 48, y, 13, "#1A73E8", 'stroke="#fff" stroke-width="3"');
  b += rect(12, 522, W - 24, 90, "#fff", 18) + text(28, 556, "Display size", { size: 17, weight: 600 });
  b += rect(x0, 583, x1 - x0, 6, "#DADCE0", 3) + circle(x0 + 96, 586, 11, "#9AA0A6");
  return { svg: screen(b), hl: box(x0 + 48 - 28, y - 28, 56, 56) };
}

// ---------- Apps / App info (wa-clear-cache) ----------

const APP_ROWS = [["gallery", "Gallery", "64 MB"], ["messages", "Messages", "88 MB"], ["music", "Music", "42 MB"], ["notes", "Notes", "31 MB"], ["phone", "Phone", "56 MB"], ["store", "Play Store", "120 MB"], ["weather", "Weather", "38 MB"], ["whatsapp", "WhatsApp", "1.9 GB"], ["video", "YouTube", "310 MB"]];
function appList() {
  let b = rect(0, 0, W, H, "#F1F3F5");
  b += back(18, 66) + text(50, 73, "Apps", { size: 22, weight: 600 });
  b += rect(14, 92, W - 28, 42, "#E6E8EB", 21) + text(48, 118, "Search apps", { size: 15, fill: "#80868B" });
  b += rect(12, 146, W - 24, APP_ROWS.length * 62 + 8, "#fff", 18);
  let hl;
  APP_ROWS.forEach(([icon, name, size], i) => {
    const y = 150 + i * 62;
    b += ICONS[icon](28, y + 11, 40) + text(84, y + 28, name, { size: 17 }) + text(84, y + 48, size, { size: 13, fill: "#80868B" });
    b += chevron(330, y + 31);
    if (name === "WhatsApp") hl = box(14, y, W - 28, 62);
  });
  return { svg: screen(b), hl };
}

function appInfoHeader(b) {
  b += back(18, 66) + text(50, 73, "App info", { size: 22, weight: 600 });
  b += ICONS.whatsapp(W / 2 - 34, 104, 68) + text(W / 2, 204, "WhatsApp", { size: 20, weight: 600, anchor: "middle" });
  return b;
}
function appInfo() {
  let b = appInfoHeader(rect(0, 0, W, H, "#F1F3F5"));
  b += rect(24, 226, 148, 48, "#fff", 24) + text(98, 256, "Uninstall", { size: 16, weight: 500, fill: "#1A73E8", anchor: "middle" });
  b += rect(188, 226, 148, 48, "#fff", 24) + text(262, 256, "Force stop", { size: 16, weight: 500, fill: "#1A73E8", anchor: "middle" });
  const { b: lb, boxes } = list([["Notifications", "Permissions", "Mobile data & WLAN", "Storage", "Memory", "Battery"]], 290, { icons: false, rowH: 62, sub: { Storage: "1.9 GB used" } });
  return { svg: screen(b + lb), hl: boxes.Storage };
}
function storagePage() {
  let b = rect(0, 0, W, H, "#F1F3F5");
  b += back(18, 66) + text(50, 73, "Storage", { size: 22, weight: 600 });
  b += rect(12, 100, W - 24, 248, "#fff", 18);
  [["App size", "92 MB"], ["User data", "1.4 GB"], ["Cache", "386 MB"], ["Total", "1.9 GB"]].forEach(([k, v], i) => {
    const y = 104 + i * 60;
    b += text(28, y + 37, k, { size: 17, weight: k === "Total" ? 600 : 400 }) + text(332, y + 37, v, { size: 17, fill: "#5F6368", anchor: "end" });
  });
  b += rect(24, 370, 148, 52, "#fff", 26) + text(98, 402, "Clear data", { size: 16, weight: 500, fill: "#5F6368", anchor: "middle" });
  b += rect(188, 370, 148, 52, "#fff", 26) + text(262, 402, "Clear cache", { size: 16, weight: 600, fill: "#1A73E8", anchor: "middle" });
  return { svg: screen(b), hl: box(182, 364, 160, 64) };
}

/** Xiaomi-style App info: actions sit in a bar at the bottom. */
function xiaomiAppInfo(sheet = false) {
  let b = appInfoHeader(rect(0, 0, W, H, "#F7F7F7"));
  const { b: lb } = list([["Notifications", "Permissions", "Data usage", "Battery saver", "Autostart"]], 236, { icons: false, rowH: 62 });
  b += lb;
  b += rect(0, 662, W, 98, "#fff") + `<line x1="0" y1="662" x2="${W}" y2="662" stroke="#E0E0E0"/>`;
  [["Force stop", "■"], ["Uninstall", "⌫"], ["Clear data", "◌"]].forEach(([l, g], i) => {
    const cx = 60 + i * 120;
    b += text(cx, 696, g, { size: 20, fill: "#3C4043", anchor: "middle" }) + text(cx, 722, l, { size: 14, anchor: "middle" });
  });
  if (!sheet) return { svg: screen(b), hl: box(244, 666, 112, 72) };
  b += rect(0, 0, W, H, "#000", 0, 'opacity="0.45"');
  b += rect(12, 470, W - 24, 270, "#fff", 26);
  b += text(W / 2, 512, "Clear data", { size: 19, weight: 600, anchor: "middle" });
  b += rect(28, 534, W - 56, 56, "#F2F2F2", 16) + text(W / 2, 568, "Clear all data", { size: 17, anchor: "middle" });
  b += rect(28, 600, W - 56, 56, "#F2F2F2", 16) + text(W / 2, 634, "Clear cache", { size: 17, weight: 600, fill: "#1A73E8", anchor: "middle" });
  b += text(W / 2, 700, "Cancel", { size: 17, fill: "#5F6368", anchor: "middle" });
  return { svg: screen(b), hl: box(22, 594, W - 44, 68) };
}

// ---------- what to draw for each step ----------

const wa = (state) => {
  const { b, boxes } = waList(state);
  return { svg: screen(b), boxes };
};

const PLAN = [];
const add = (guide, step, folder, art, brandHl = false) => PLAN.push({ guide, step, folder, ...art, brandHl });

for (const g of ["wa-delete-chat", "wa-pin-chat", "wa-video-call"]) add(g, "open", "default", home("whatsapp"));
{
  const list0 = wa();
  add("wa-delete-chat", "pick", "default", { svg: list0.svg, hl: list0.boxes.rows[4] });
  const sel = wa({ selected: 4 });
  add("wa-delete-chat", "bin", "default", { svg: sel.svg, hl: sel.boxes.bin });
  add("wa-delete-chat", "confirm", "default", waConfirm());
  add("wa-pin-chat", "pick", "default", { svg: list0.svg, hl: list0.boxes.rows[1] });
  const selPin = wa({ selected: 1 });
  add("wa-pin-chat", "pin", "default", { svg: selPin.svg, hl: selPin.boxes.pin });
  add("wa-video-call", "pick", "default", { svg: list0.svg, hl: list0.boxes.rows[1] });
  add("wa-video-call", "video", "default", waChat());
}
add("fb-not-interested", "open", "default", home("facebook"));
{
  const f = fbFeed();
  add("fb-not-interested", "dots", "default", { svg: screen(f.b), hl: f.hl });
  add("fb-not-interested", "hide", "default", fbSheet());
}
add("bigger-text", "settings", "default", home("settings"));
add("bigger-text", "display", "default", settingsHome("default", "Display"));
add("bigger-text", "display", "honor", settingsHome("honor", "Display & brightness"));
add("bigger-text", "display", "xiaomi", settingsHome("xiaomi", "Display & brightness"));
for (const [brand, [title, groups, target]] of Object.entries(DISPLAY_PAGES)) add("bigger-text", "size", brand, subPage(title, groups, target));
add("bigger-text", "slide", "default", textSize());

add("wa-clear-cache", "settings", "default", home("settings"));
add("wa-clear-cache", "apps", "default", settingsHome("default", "Apps"));
add("wa-clear-cache", "apps", "honor", settingsHome("honor", "Apps"));
add("wa-clear-cache", "apps", "xiaomi", settingsHome("xiaomi", "Apps"));
add("wa-clear-cache", "apps2", "default", subPage("Apps", [["Apps", "App launch", "Default apps", "Permissions", "Twin apps"]], "Apps"));
add("wa-clear-cache", "apps2", "xiaomi", subPage("Apps", [["Manage apps", "Dual apps", "Permissions", "App lock", "Default apps"]], "Manage apps"));
add("wa-clear-cache", "whatsapp", "default", appList());
add("wa-clear-cache", "storage", "default", appInfo());
add("wa-clear-cache", "storage", "xiaomi", xiaomiAppInfo(false), true);
add("wa-clear-cache", "cache", "default", storagePage());
add("wa-clear-cache", "cache", "xiaomi", xiaomiAppInfo(true), true);

// ---------- write pictures ----------

for (const p of PLAN) {
  if (!p.hl) throw new Error(`${p.guide}/${p.step} (${p.folder}): no highlight`);
  const file = join(IMG, p.folder, p.guide, `${p.step}.svg`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, p.svg);
}

// ---------- write highlights into the guide JSON (text edit, keeps the hand formatting) ----------

const sameBox = (a, b) => a && b && a.every((v, i) => v === b[i]);
const byGuide = Object.groupBy(PLAN, (p) => p.guide);
for (const [guide, items] of Object.entries(byGuide)) {
  const path = join(GUIDES, `${guide}.json`);
  let src = readFileSync(path, "utf8");
  for (const p of items) {
    const head = new RegExp(`(\\{ "id": "${p.step}", "gesture": "[a-z_]+",)(?: "highlight": \\[[^\\]]*\\],)?`);
    const hl = ` "highlight": ${JSON.stringify(p.hl).replace(/,/g, ", ")},`;
    if (p.folder === "default") {
      if (!head.test(src)) throw new Error(`${guide}: step "${p.step}" not found`);
      src = src.replace(head, `$1${hl}`);
    } else if (p.brandHl) {
      // brand picture with a different layout: the box goes into byBrand.<brand>
      const start = src.search(head);
      const next = src.indexOf('{ "id":', start + 1);
      const end = next < 0 ? src.length : next;
      const re = new RegExp(`("${p.folder}": \\{)(?: "highlight": \\[[^\\]]*\\],)?`, "g");
      const part = src.slice(start, end);
      if (!re.test(part)) throw new Error(`${guide}/${p.step}: no byBrand.${p.folder} to hold the highlight`);
      src = src.slice(0, start) + part.replace(re, `$1${hl}`) + src.slice(end);
    } else {
      const def = items.find((d) => d.step === p.step && d.folder === "default");
      if (!sameBox(def?.hl, p.hl)) throw new Error(`${guide}/${p.step}: ${p.folder} box differs from default; mark it brandHl`);
    }
  }
  JSON.parse(src); // still valid JSON?
  writeFileSync(path, src);
}

console.log(`Drew ${PLAN.length} pictures in public/guides/img and set their highlights.`);
