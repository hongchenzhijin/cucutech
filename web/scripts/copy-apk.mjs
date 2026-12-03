// Copies the newest CucuHelp helper-app APK (android/) into web/public/downloads/cucuhelp.apk so the
// website's download button serves it. Prefers a release build; falls back to debug. Runs before
// `npm run dev` and `npm run build`, and before `npm run deploy` in functions/, which serves the same file from
// the Cloudflare Worker (functions/public/downloads, because Firebase's free plan refuses APKs; D39).
// APKs are gitignored, so this never ends up in the repo.
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const outputs = join(web, "..", "android", "app", "build", "outputs", "apk");
const candidates = [join(outputs, "release", "app-release.apk"), join(outputs, "debug", "app-debug.apk")];
const target = join(web, "public", "downloads", "cucuhelp.apk");
const workerTarget = join(web, "..", "functions", "public", "downloads", "cucuhelp.apk");
mkdirSync(dirname(workerTarget), { recursive: true }); // wrangler needs the assets folder even when empty

const source = candidates.find((f) => existsSync(f));
if (!source) {
  console.log("[copy-apk] no APK built yet (run ./gradlew.bat assembleDebug in android/); download button shows 'not ready'");
} else {
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
  copyFileSync(source, workerTarget);
  const mb = (statSync(target).size / 1e6).toFixed(1);
  console.log(`[copy-apk] ${source.includes("release") ? "release" : "debug"} APK → public/downloads/cucuhelp.apk (${mb} MB)`);
}
