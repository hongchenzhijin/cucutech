// Lists every guide picture in public/guides/ so the built site only requests files that exist
// (a step can have up to 8 candidate paths). Runs before `npm run dev` and `npm run build`.
// The dev server ignores this list, so a screenshot you drop in shows up without a restart.

import { readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(WEB, "public");
const ROOT = join(PUBLIC, "guides");

const files = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(webp|png|jpg|svg)$/i.test(e.name)) files.push(relative(PUBLIC, p).split("\\").join("/"));
  }
};
walk(ROOT);
files.sort();
writeFileSync(join(WEB, "src/lib/guide-images.json"), JSON.stringify(files, null, 1) + "\n");
console.log(`guide-images.json: ${files.length} pictures`);
