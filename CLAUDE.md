# CucuTech — instructions for Claude Code

CucuTech helps elders (the builder's grandparents, both 80+) manage their phones.

**Main product (since 28 Nov 2026, PLAN.md D24): a website.** At sign-up the user gives their phone brand (required) and model (optional). The site then shows clear, interactive, brand-specific guides: one step per screen, the button circled on a real screenshot, read aloud. An AI chat sits on every guide; the user can press "Ask about this step" to quote a step into the chat. Design: `docs/DESIGN.md` §15–§17.

**Optional add-on: the Android helper app** (`android/`, sideloaded, because it needs accessibility permissions the Play Store restricts). The elder presses one floating button and says what they want in Mandarin, Malay or Tamil. The app reads the current screen through Android's Accessibility Service, highlights the exact button, speaks each step, checks it worked, can do the step for them, and calls a family member ("cucu" = grandchild) when stuck. A web dashboard lets family see help history, answer help requests and manage recipes.

Built solo for the **ILMUcode: Jom Bina Hackathon** (YTL AI Labs). Submission is due **8 Dec 2026, 12:00 pm**.

## Read first

- `PLAN.md`: phases, tasks, decisions, open questions. **Source of truth for the tracker.**
- `docs/IDEAS.md`: problem, features, elder UX principles, pitch.
- `docs/DESIGN.md`: architecture, help loop, AI contract, recipe format, data model, brand compatibility, safety rules.
- `docs/OBSERVATION-LOG.md` and `docs/INTERVIEWS.md`: real-user evidence.

## Hard rules

1. **No git before 1 Dec 2026.** Do not run `git init`, `git add`, `git commit` or create a GitHub repo in this folder before then. Hackathon rules count only commits made between 1 and 7 Dec. Also, `C:\Users\angji` (the home folder) is itself a git repo, so any git command run here today would act on that home repo. On or after 1 Dec: run `git init` inside this folder first, then create the GitHub repo.
2. **Secrets never go in code.** AI and Firebase keys live in `android/local.properties` and `web/.env.local` (both gitignored). Read them through `BuildConfig` / `import.meta.env`. Never print keys in logs or docs.
3. **Elder UX rules are non-negotiable** (full list in `docs/IDEAS.md` §6): one button, voice first, one instruction at a time, text ≥ 24sp in Elder mode (≥ 24px on the website), touch targets ≥ 64dp (≥ 64px on the website), no hidden gestures, no tech words, never blame, Stop and Call cucu always visible.
4. **Safety rules apply now** (`docs/DESIGN.md` §12): denylisted apps (banking, e-wallets, purchases) and password/OTP fields are never read or tapped; destructive steps always need confirmation; the screen is read only during a help session or a tool the elder started.
6. **Honor first.** Both grandparents use Honor phones (MagicOS). Anything brand-specific is built and tested on Honor before other brands.
5. **Never trust AI output blindly.** Every planner response is validated (target exists, on screen, allowed, confidence ≥ 0.6) before anything is shown or tapped.

## Tracker

- After finishing a task, tick it in `PLAN.md` (`- [ ]` → `- [x]`). Add new tasks under the right phase when scope grows. Record decisions in the Decisions table and answers in the Open questions table.
- A PostToolUse hook in `.claude/settings.json` runs `node tools/build-tracker.mjs` after every Edit/Write, which regenerates `dashboard/tracker-data.js`. Never edit `tracker-data.js` by hand.
- Keep the `### P<n> · Name` heading format and the table column names in `PLAN.md`: the parser depends on them.
- Edit `PLAN.md` with the Edit tool, not PowerShell (PowerShell can mangle UTF-8 characters such as `·`).

## Stack (decided)

| Part | Choice |
|------|--------|
| Android app | Kotlin, Jetpack Compose (in-app screens), Views/Compose in accessibility overlay, coroutines + Flow, minSdk 26 |
| Backend | Firebase: Auth (Google for family, anonymous for elder), Firestore, FCM, Storage, Hosting, Crashlytics |
| Website (main product) | React + Vite + TypeScript, mobile-first PWA, Firebase JS SDK, hosted on Firebase Hosting; read-aloud and voice input through the proxy (ILMU), Web Speech API as fallback and for Tamil |
| AI chat proxy | `functions/`: a Cloudflare Worker in production (`src/worker.ts`, free plan, PLAN.md D39) and the Vite dev-server middleware on localhost (`src/devMiddleware.ts`), sharing the same handlers: `/api/chat`, `/api/tts`, `/api/stt`, `/api/speech`; the AI key lives only there. The Worker requires a Firebase ID token |
| AI | ILMU (YTL AI Labs, `https://api.ilmu.ai/v1`, OpenAI-compatible) since 2 Dec (PLAN.md D38): `ilmu-v3.1` for chat/planner, `ilmu-tts-v2.1` and `ilmu-asr-v4.2` for voice in zh/ms/en. Behind `LlmClient` and the speech interfaces, so OpenAI still works by changing settings |
| Languages | `zh` (Simplified Chinese), `ms`, `ta`, `en` |

## Conventions

- Planned layout: `web/` (main product), `functions/` (AI proxy), `android/` (optional helper app), `docs/`, `tools/`, `dashboard/`.
- Website strings go in `web/src/i18n/` for all four languages; no hard-coded UI text. Guides: `web/src/guides/<id>.json`, format in `docs/DESIGN.md` §16. Guide screenshots must not show real contacts' names or numbers.
- The website never calls the AI provider directly and never holds a key; it calls the proxy with the user's Firebase ID token.
- All user-facing Android strings go in `res/values*/strings.xml` for all four languages. No hard-coded UI text. Mark Tamil/Malay strings that need a native-speaker check with a `<!-- check -->` comment.
- Built-in recipes: `android/app/src/main/assets/recipes/<id>.json`, format in `docs/DESIGN.md` §6. Match targets by `viewId`, then content description, then multi-language text.
- Prefer Android intents (open a settings page directly) over tapping through Settings menus, which differ by brand.
- Any code that depends on brand behaviour or app UI (WhatsApp/Facebook view IDs, deep links) must be checked on a real device; mark unverified values with `// [verify]`.
- Keep the AI provider swappable: no provider-specific code outside the `ai/` package.
- The user is a student who knows Java from FOP and is new to Kotlin and Android. Explain Android-specific concepts briefly when introducing them.

## Commands

- Tracker: `node tools/build-tracker.mjs` (one-off) or `open-dashboard.bat` (build, watch, open in browser).
- Android (run from `android/`, Git Bash): `./gradlew.bat assembleDebug` (APK in `app/build/outputs/apk/debug/`), `./gradlew.bat testDebugUnitTest` (JVM tests: recipes, matching, safety).
- Install on a device/emulator: `adb install -r -g app/build/outputs/apk/debug/app-debug.apk`. On an emulator, turn the helper on with `adb shell settings put secure enabled_accessibility_services com.cucutech/com.cucutech.service.HelperService` and `adb shell settings put secure accessibility_enabled 1` (re-run after each install). `adb` lives in `%LOCALAPPDATA%\Android\Sdk\platform-tools`.
- AI key: put `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` and the `SPEECH_*` settings in `android/local.properties`; see `android/local.properties.example`. Without a key the app runs recipes-only; without `SPEECH_*` it uses the phone's own voice.
- Website (run from `web/`): `npm install` once, then `npm run dev` → http://localhost:5173 (also on the Wi-Fi address, so a phone on the same network can open it). The AI chat server runs inside the dev server at `/api/chat`, with the voice at `/api/tts` and `/api/stt`; it reads `LLM_*` and `SPEECH_*` from `functions/.env.local` (see `functions/.env.example`). Without a key the chat answers from guides only and the browser's own voice is used. Over plain `http://<PC IP>:5173` a phone cannot use the microphone (needs https or localhost). `npm run typecheck` checks `web/` and `functions/`; `npm run build` makes `web/dist/`. `npm run dev` and `npm run build` first copy the newest helper APK (release, else debug) to `web/public/downloads/cucuhelp.apk` for the home page's "Download the CucuHelp app" button; rebuild the APK in `android/` and run `npm run copy-apk` to refresh it.
- Dev shortcuts (localhost only): `http://localhost:5173/?demo=honor` skips sign-up with a demo Honor X9d profile (Mandarin; add `&lang=en`, `ms` or `ta` for another language); on a guide step with a screenshot, "draw highlight (dev only)" gives the `highlight` JSON to paste into the guide. Screenshot naming: `web/public/guides/img/README.md`. `http://localhost:5173/?demo=honor#/mock?brand=samsung` previews every drawn-screen layout in a brand's look (DESIGN.md §17.1).
- Publish (D39): the site needs `web/.env.local` with `VITE_FIREBASE_*` and `VITE_API_BASE` (see `web/.env.example`; without the Firebase values it runs in local mode, no sign-in). AI server, from `functions/`: `npx wrangler login` once, `npx wrangler secret put LLM_API_KEY` once, then `npm run deploy` (bundles `web/src/guides` into `src/generated/guides.ts` first; re-deploy after changing guides). `npm run dev` in `functions/` runs the Worker on :8787 with `functions/.env.local`. Website + Firestore rules, from the project root: `firebase deploy` (builds `web/` first). Firebase project: `ilmu-b34ed` (`.firebaserc`, `functions/wrangler.toml`). Live: https://ilmu-b34ed.web.app, AI server https://cucutech-api.angjijin20071008.workers.dev. Firebase's free plan refuses APK files, so the helper APK is served by the Worker (`functions/public/downloads`, copied by `web/scripts/copy-apk.mjs`): after rebuilding the APK, re-run `npm run deploy` in `functions/`.
- Testing `/api/chat` with curl from Git Bash: put Chinese/Tamil text in a UTF-8 JSON file and send `--data-binary @file.json`; non-ASCII text typed on the command line arrives garbled on Windows.
