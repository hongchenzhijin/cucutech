// Renders the demo mock screens (docs/demo/mock-src/*.html) to PNG with headless Edge,
// at 1080 x 2340 (a 360 x 780 phone at 3x). Output: docs/demo/<name>.png
//
//   node tools/render-demo-shots.mjs
//
// These are mock-ups. Replace each with a real screenshot from the Honor phone when you can
// (shot list in docs/demo/DEMO-QUESTIONS.md); keep the same file name.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "docs/demo/mock-src");
const OUT = join(ROOT, "docs/demo");

const browsers = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
];
const browser = browsers.find((b) => existsSync(b));
if (!browser) throw new Error("No Edge or Chrome found");

for (const file of readdirSync(SRC).filter((f) => f.endsWith(".html"))) {
  const png = join(OUT, file.replace(/\.html$/, ".png"));
  execFileSync(browser, [
    "--headless",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=3",
    "--window-size=360,780",
    `--screenshot=${png}`,
    pathToFileURL(join(SRC, file)).href,
  ], { stdio: "ignore" });
  console.log("wrote", png);
}
