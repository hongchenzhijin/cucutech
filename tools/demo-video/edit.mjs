// Cuts the raw recording (out/events.json + out/frames) into the 30-second demo video:
// title → for each question: tap, photo, typing, a moment of "thinking" (the AI wait is cut), the answer → end card.
//
//   node edit.mjs            → docs/demo/cucutech-demo-30s.mp4

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ffmpeg from "ffmpeg-static";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out");
const TARGET = Number(process.env.SECONDS ?? 30);
const FPS = 30;
const { events: e, frames } = JSON.parse(readFileSync(join(OUT, "events.json"), "utf8"));

const THINK = 0.8; // seconds of "thinking…" kept after Send
const PRE_SPEED = Number(process.env.PRE_SPEED ?? 1.25); // tapping + typing play a little faster
const qs = ["q1", "q2", "q3"];
const fixed = [
  [e.title_start + 0.6, e.title_start + 3.0], // skip the title card fading in
  ...qs.map((q) => [e[`${q}_start`], e[`${q}_sent`] + THINK]),
];
const endLen = 3.2;
const fixedLen = fixed.reduce((s, [a, b], i) => s + (b - a) / (i ? PRE_SPEED : 1), 0) + endLen;
const hold = (TARGET - fixedLen) / qs.length;
const maxHold = Math.min(...qs.map((q) => e[`${q}_end`] - e[`${q}_answer`]));
if (hold < 3) throw new Error(`Only ${hold.toFixed(2)} s per answer; shorten typing or raise SECONDS`);
if (hold > maxHold) throw new Error(`Need ${hold.toFixed(2)} s per answer but only ${maxHold.toFixed(2)} s recorded`);

// [from, to, speed] in recording time
const segments = [
  [...fixed[0], 1],
  ...qs.flatMap((q, i) => [[...fixed[i + 1], PRE_SPEED], [e[`${q}_answer`], e[`${q}_answer`] + hold, 1]]),
  [e.end_start, e.end_start + endLen, 1],
];
const outLen = ([a, b, v]) => (b - a) / v;
console.log(`answer hold ${hold.toFixed(2)} s`, segments.map((g) => outLen(g).toFixed(2)).join(" + "));

// Constant 30 fps: each output frame shows the newest captured frame at that moment.
const times = frames.map((f) => f.t);
function frameAt(t) {
  let lo = 0, hi = times.length - 1;
  if (t <= times[0]) return frames[0].file;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (times[mid] <= t) lo = mid; else hi = mid - 1;
  }
  return frames[lo].file;
}
const lines = [];
const total = Math.round(TARGET * FPS);
let seg = 0, segStartOut = 0;
for (let i = 0; i < total; i++) {
  const tOut = i / FPS;
  while (seg < segments.length - 1 && tOut >= segStartOut + outLen(segments[seg])) {
    segStartOut += outLen(segments[seg]);
    seg++;
  }
  const src = segments[seg][0] + (tOut - segStartOut) * segments[seg][2];
  lines.push(`file 'frames/${frameAt(src)}'`, `duration ${(1 / FPS).toFixed(6)}`);
}
lines.push(lines[lines.length - 2]); // concat demuxer needs the last file repeated
writeFileSync(join(OUT, "list.txt"), lines.join("\n"));

const mp4 = join(HERE, "../../docs/demo/cucutech-demo-30s.mp4");
execFileSync(ffmpeg, [
  "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(OUT, "list.txt"),
  "-vf", `fps=${FPS},scale=1920:1080:flags=lanczos,format=yuv420p`,
  "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-movflags", "+faststart", "-t", String(TARGET), mp4,
], { stdio: "inherit" });
console.log("wrote", mp4);
