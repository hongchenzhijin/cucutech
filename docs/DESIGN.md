# CucuTech — System Design

> Status: draft for the prototype (P2). Items marked **[verify]** must be confirmed by a spike on a real phone.

## 1. Big picture

**Since 28 Nov 2026 (PLAN.md D24) the website is the main product.** Its design is in §15 (website), §16 (guide format) and §17 (AI chat with step quotes). Sections 2–8 and 10–13 describe the **optional Android helper app**.

```
 Any phone's browser (Chrome on Android)        Server / cloud                Family
┌──────────────────────────────┐        ┌──────────────────────┐     ┌────────────────────────┐
│ CucuTech website (PWA)        │        │ AI proxy function    │     │ CucuTech website       │
│  • sign-up: brand + model     │──────▶ │  POST /api/chat      │     │  (family view)         │
│  • guide library + search     │        │  key lives here only │     │  • elder's progress    │
│  • guide player (per brand)   │        └──────────┬───────────┘     │  • stuck steps, chats  │
│  • AI chat + step quotes      │                   ▼                 │  • answer help requests│
│  • read aloud / voice search  │        ┌──────────────────────┐     └───────────┬────────────┘
│    (ILMU voice via proxy)     │◀─────▶ │ Firebase: Auth ·     │◀────────────────┘
└──────────────────────────────┘        │ Firestore · Storage  │
          optional add-on ─────────────▶│ · Hosting · FCM      │
   (Android helper app, below)          └──────────────────────┘
```

The original helper-app architecture:

```
 Elder's Android phone                          Cloud                         Family
┌──────────────────────────────┐        ┌──────────────────────┐     ┌────────────────────────┐
│ CucuTech app (Elder mode)     │        │ AI provider          │     │ CucuTech app           │
│  • HelperAccessibilityService │──────▶ │  (OpenAI / Muse;     │     │  (Family mode)         │
│     - reads screen tree       │        │   ILMU later)        │     │  • push notifications  │
│     - screenshot (Android 11+)│        │  • STT, LLM, TTS     │     │  • teach-once recorder │
│     - taps / gestures         │        └──────────────────────┘     │  • remote pointer      │
│     - overlay (button, circle)│        ┌──────────────────────┐     ├────────────────────────┤
│  • Help-session engine        │◀─────▶ │ Firebase             │◀──▶ │ Web dashboard          │
│  • Recipe engine + AI planner │        │  Auth · Firestore    │     │  (React, Firebase      │
│  • Voice in / voice out       │        │  FCM · Storage       │     │   Hosting) = live link │
└──────────────────────────────┘        └──────────────────────┘     └────────────────────────┘
```

One APK has two modes, chosen during setup: **Elder** and **Family**. The web dashboard is for family members and is the hackathon's "live link"; it also hosts the APK download page.

## 2. Android building blocks

| Need | Android API | Notes |
|------|-------------|-------|
| See other apps' screens | `AccessibilityService` + `getRootInActiveWindow()` / `getWindows()` | Needs `canRetrieveWindowContent`, `flagReportViewIds`, `flagRetrieveInteractiveWindows` |
| Know when screen changes / user taps | `onAccessibilityEvent` (`TYPE_WINDOW_STATE_CHANGED`, `TYPE_WINDOW_CONTENT_CHANGED`, `TYPE_VIEW_CLICKED`, `TYPE_VIEW_LONG_CLICKED`) | Used to verify each step |
| Draw over other apps | `WindowManager` with `TYPE_ACCESSIBILITY_OVERLAY` from inside the service | No `SYSTEM_ALERT_WINDOW` permission needed, which helps on Xiaomi/Oppo/Vivo |
| Tap / long-press for them | `AccessibilityNodeInfo.performAction(ACTION_CLICK / ACTION_LONG_CLICK)`; fallback `dispatchGesture()` at node centre | Some apps ignore `performAction`; gesture fallback **[verify]** |
| Back / Home | `performGlobalAction(GLOBAL_ACTION_BACK / HOME)` | |
| Screenshot | `AccessibilityService.takeScreenshot()` (API 30+, `canTakeScreenshot`) | Below Android 11: tree only |
| Screen zoom | `AccessibilityService.getMagnificationController()` → `setScale()` / `setCenter()` (needs `canControlMagnification`) | Real system zoom driven by our service; no screenshot tricks **[verify on Honor]** |
| Camera magnifier, camera reading | CameraX (zoom, torch, freeze frame) + ML Kit Text Recognition (Chinese + Latin scripts, on-device) | Tamil not in ML Kit: use the vision model instead |
| Open a specific settings page | Intents: `ACTION_APPLICATION_DETAILS_SETTINGS`, `ACTION_INTERNAL_STORAGE_SETTINGS`, `ACTION_DISPLAY_SETTINGS`… | **Prefer intents over tapping through Settings**: Settings menus differ by brand |
| Open an app | `packageManager.getLaunchIntentForPackage()` | Declare `<queries>` for WhatsApp, Facebook, Facebook Lite (Android 11 package visibility) |
| Voice in | `CloudSpeechToText`: `AudioRecord` 16 kHz mono, stops after 2 s of quiet / 6 s of nothing / 9 s, WAV → ILMU `ilmu-asr-v4.2` (`ai/SpeechApi`). Fallback `SpeechRecognizer` for languages not in `SPEECH_LANGS` (Tamil for now), no mic permission, or a mic that records only silence (D38) | Cloud gives the same result on every brand and handles mixed Mandarin–English; recording from the overlay over another app **[verify on Honor]** |
| Voice out | `CloudSpeaker`: ILMU `ilmu-tts-v2.1` MP3 (speed 0.9, cached in `cacheDir/tts`), played with `MediaPlayer`. Fallback `TextToSpeech` for other languages or no network (D38) | Brand TTS engines often lack Malay/Tamil voices; the cloud voice does not depend on the phone |

Target: `minSdk 26` (Android 8), `targetSdk` latest. Screenshots only on Android 11+.

## 3. The help loop

```
 [Elder presses help button]
          │
          ▼
  LISTEN ── record voice, transcribe (zh/ms/ta/en)
          │
          ▼
  UNDERSTAND ── match to a recipe (LLM classifies goal against recipe list)
          │            └── no match → AI planner mode
          ▼
  ┌──▶ READ SCREEN ── accessibility tree (+ screenshot if useful)
  │       │
  │       ▼
  │    DECIDE STEP ── recipe step matcher, or AI planner → {say, action, target}
  │       │             └── validate: target exists, visible, not on denylist
  │       ▼
  │    SHOW & SPEAK ── circle on target bounds + instruction card + voice
  │       │             └── destructive? → big Yes/No confirmation first
  │       ▼
  │    WAIT / ACT ── Guide mode: wait for elder's tap (TYPE_VIEW_CLICKED)
  │       │          Do-it mode: perform action ourselves
  │       ▼
  │    VERIFY ── did the expected screen / element appear?
  │       │        ├── yes → next step
  │       │        ├── wrong tap → "That's okay" + recovery step
  └───────┘        └── stuck 2x / low confidence → CALL CUCU
          │
          ▼
  DONE ── "Well done!" + log session to Firestore
```

Rules of the loop:

- The screen is read **only while a help session is running**.
- At most one instruction on screen at a time.
- Every step has a timeout (e.g. 20 s). After it, say the instruction again, then offer "Do it for me" or "Call cucu".
- "Stop" ends the session instantly and removes the overlay.

## 4. Screen snapshot format (sent to the planner)

The accessibility tree is flattened and filtered to visible, meaningful nodes (text, content description, clickable, editable, scrollable), capped at about 150 nodes.

```json
{
  "package": "com.whatsapp",
  "screen": { "w": 1080, "h": 2400 },
  "nodes": [
    { "id": 12, "text": "Ah Seng", "desc": null, "viewId": "<verify>", "cls": "TextView",
      "click": false, "longClick": false, "bounds": [180, 420, 900, 470], "parent": 11 },
    { "id": 11, "text": null, "desc": null, "viewId": "<verify>", "cls": "RelativeLayout",
      "click": true, "longClick": true, "bounds": [0, 380, 1080, 560] }
  ]
}
```

## 5. AI planner contract

**Input:** elder's goal (original text + language), screen snapshot, optional small screenshot, last steps taken, matching recipe hint (if any).

**Output (strict JSON, validated before use):**

```json
{
  "say": "按住这个聊天，不要放手",
  "action": "long_press",
  "target": 11,
  "destructive": false,
  "confidence": 0.86,
  "done": false,
  "why": "Chat row for Ah Seng is node 11 and is long-clickable"
}
```

`action` is one of: `tap`, `long_press`, `scroll_down`, `scroll_up`, `back`, `home`, `open_app`, `type_text`, `wait_user`, `done`, `ask_family`.

Extra fields: `app` (package for `open_app`), `text` and `submit` (`type_text`; `submit: true` presses the keyboard's Enter/Search key, Android 11+), and `done_when` (first answer only: one sentence describing the finished screen). The session fixes `done_when` after step 1 and sends it back on every later call, so the AI checks for "already done" before choosing a step.

Loop guard (`session/StepMemory`): each history entry says whether the screen changed. If the AI picks a tap / long-press / type / open-app step it already did, it is told so once; if it repeats again, the elder is asked "Is this what you wanted?" (Yes → done, No → offer family). Scroll and Back may repeat.

Validation before showing anything:

1. `target` must exist in the snapshot and be on screen.
2. `action` must suit the node (`long_press` needs `longClick` or a gesture fallback).
3. Package or target on the **safety denylist** → refuse, offer "Call cucu".
4. `confidence < 0.6` → do not guess; say "I'm not sure, shall I call your grandson?"
5. `destructive: true` → confirmation card, even in Do-it mode.

Provider access goes through one interface so the model can be swapped (OpenAI, Muse, ILMU):

```kotlin
interface LlmClient {
    suspend fun planStep(request: PlanRequest): PlanResponse
    suspend fun classifyGoal(goal: String, lang: Lang, recipes: List<RecipeSummary>): RecipeMatch?
}
```

## 6. Recipes

A recipe is a tested, step-by-step script for one common task. Built-in recipes live in `android/app/src/main/assets/recipes/*.json`; family-recorded recipes live in Firestore.

```json
{
  "id": "wa-delete-chat",
  "version": 1,
  "title": { "zh": "删除 WhatsApp 聊天", "ms": "Padam chat WhatsApp", "ta": "WhatsApp உரையாடலை நீக்கு", "en": "Delete a WhatsApp chat" },
  "app": ["com.whatsapp", "com.whatsapp.w4b"],
  "destructive": true,
  "steps": [
    { "id": "open", "action": "open_app",
      "say": { "zh": "我帮你打开 WhatsApp", "ms": "Saya buka WhatsApp untuk anda", "en": "I'll open WhatsApp for you" } },
    { "id": "pick", "action": "long_press", "elderChooses": true,
      "target": { "cls": "RelativeLayout", "longClick": true, "inList": "<verify conversations list viewId>" },
      "say": { "zh": "找到要删除的聊天，按住不放", "ms": "Cari chat yang hendak dipadam, tekan dan tahan", "en": "Find the chat to delete, then press and hold it" },
      "expect": { "anyDesc": ["Delete", "Padam", "删除"] } },
    { "id": "bin", "action": "tap",
      "target": { "anyDesc": ["Delete", "Padam", "删除"] },
      "say": { "zh": "按上面的垃圾桶", "ms": "Tekan tong sampah di atas", "en": "Tap the bin at the top" } },
    { "id": "confirm", "action": "tap", "destructive": true,
      "target": { "anyText": ["Delete chat", "Padam chat", "删除聊天", "Delete"] },
      "say": { "zh": "按删除，聊天就会不见", "ms": "Tekan Padam, chat akan hilang", "en": "Tap Delete and the chat will be gone" } }
  ]
}
```

Extra fields (added in the prototype, see `recipe/Recipe.kt`):

| Field | Where | Meaning |
|-------|-------|---------|
| `match` | recipe | Offline goal matching, per language: a list of word groups; the goal matches when every group has a word in it. Example `"zh": [["删","清除"],["聊天","对话"]]`. Tried before the LLM classifier, so recipes work with no network. |
| `done` | recipe | What to say when the recipe finishes. |
| `action: "open_settings"` + `intent` + `data` | step | Open a Settings page by Intent (preferred over tapping through brand menus). `{app}` in `data` becomes the installed recipe app. |
| `action: "wait_user"` | step | Instruction with an "I've done it" button (e.g. drag a slider). |
| `backToFind` | step | If the target is missing while in the recipe's app, press Back up to N times to find it (e.g. from inside a chat back to the chat list). |
| `expect` | step | What must be on screen after the step; checked for up to 4 s. |
| `verify: true` | target | Value not yet checked on a real phone. |

Notes:

- **Match by `viewId` first, then content description, then text in several languages.** The elder's WhatsApp may be in Chinese while the family's is in English; view IDs stay the same across languages.
- `elderChooses: true` means the elder picks which item (which chat), so the app never guesses.
- If a recipe step's target is not found, the AI planner takes over for that step, with the recipe as a hint.
- Tamil text in this doc needs checking by a native speaker.

**First recipe candidates** (confirm with the observation log). Their apps: Facebook, WhatsApp (set to **English**), YouTube, Zoom, Gallery.

1. Delete a WhatsApp chat
2. Free up storage (WhatsApp storage manager + clear app cache via app-info intent)
3. Facebook: mark a post "Not interested" / hide a post
4. Make text bigger (display settings intent)
5. Send a photo from Gallery to a family member on WhatsApp
6. Video call a family member on WhatsApp
7. Zoom: join a meeting from a link, unmute, turn the camera on
8. YouTube: find and play something by voice ("播邓丽君的歌"), exit full screen, skip an ad
9. Turn ringtone volume up / turn off silent mode

Because their WhatsApp is in English while they speak and read Mandarin, every instruction must name buttons the way they look ("the bin icon at the top"), not by the English label alone.

## 7. Teach-once recorder (family side)

1. Family member opens Family mode, then Teach, then names the task and records an optional voice intro.
2. They perform the task on their own phone. The service records each `TYPE_VIEW_CLICKED` / `LONG_CLICKED` event with the clicked node's `viewId`, text, description, class and the package.
3. For each step they can record a short voice line ("Ah Ma, now press the green button").
4. CucuTech turns the events into a recipe, shows it for review, and saves it to the family's Firestore recipe library. It syncs to the elder's phone.

## 8. Remote pointer ("Call cucu")

1. Elder presses Call cucu (or the loop escalates). The app uploads the screenshot + tree to Storage and creates a `helpRequests` doc.
2. FCM push to all family members.
3. Family opens the request in the app or web dashboard, sees the screenshot with tappable boxes, and taps one (optionally types or records a message).
4. The elder's app listens on the doc, draws the pointer on that node, and speaks the message.

## 9. Data model (Firestore)

```
users/{uid}              displayName, lang, textSize, familyId?, createdAt
  phones/{phoneId}       label ("Grandma's phone"), brand (required), model?, modelCode?, os?
  progress/{guideId}     phoneId, lastStepId, completedAt?, stuckStepIds[]
  chats/{chatId}         guideId?, phoneId, messages[{role, text, quote?{guideId, stepId}, photoPath?, at}]

families/{familyId}
  name, joinCode, createdBy, createdAt
  members/{uid}          role: "elder" | "family", displayName, lang, fcmTokens[]
  devices/{deviceId}     elderUid, brand, model, sdkInt, appVersion, helperEnabled, lastSeenAt
  sessions/{sessionId}   elderUid, goalText, lang, recipeId?, mode, status, steps[], startedAt, endedAt
  helpRequests/{reqId}   sessionId, snapshotPath, treePath, question, status, pointer{nodeId,x,y}, reply
  recipes/{recipeId}     recipe JSON, source: "builtin" | "recorded" | "ai-saved", authorUid
```

Website, as built (PLAN.md D39, 3 Dec): every visitor has an anonymous Firebase account (its ID token is required by the AI server). Signing in with Google is optional and links that account; only then the site keeps one document `users/{uid}` = `{ profile, progress, reminders, reminderDone, updatedAt }` (`web/src/lib/cloud.ts`, rules in `firestore.rules`). localStorage stays the working copy; on a second phone the cloud copy is downloaded when the site opens. The subcollections above are the target once family features arrive.

Auth: family members sign in with Google. The elder's phone signs in anonymously and joins the family by scanning a QR code or typing a 6-digit code on setup. Security rules: only members of a family can read or write its documents.

## 10. Works on every brand

Background-killing and settings differ by brand. The setup wizard handles each and the dashboard shows helper health.

| Brand | Known issue | Setup step |
|-------|-------------|------------|
| All (Android 13+) | Sideloaded apps cannot enable accessibility until "Allow restricted settings" | Wizard shows App info, then ⋮, then Allow restricted settings, with pictures |
| Xiaomi / Redmi / POCO (MIUI, HyperOS) | Kills background services; may switch accessibility off | Autostart on, battery saver "No restrictions", lock app in recents |
| Oppo / Realme (ColorOS) | Auto-launch off by default, aggressive battery | Allow auto launch, allow background activity |
| Vivo (Funtouch / OriginOS) | High background power usage blocked | Allow high background power use, autostart |
| Honor (MagicOS) | App launch "manage automatically" | Set app launch to manual, all toggles on |
| Samsung (One UI) | Sleeping / deep sleeping apps | Add to "Never sleeping apps" |

**Honor first:** both grandparents use Honor (Honor 200 and Honor X9d, MagicOS on Android 14 or newer **[verify in Settings → About phone]**). Honor setup and testing comes before the other brands. Both phones are Android 13+, so the "Allow restricted settings" step is needed, and Android 11+, so screenshots work.

Every step tries the brand's deep link and falls back to the app info page. Reference: dontkillmyapp.com. **[verify each deep link on a real device]**

The app checks on open (and every 15 min) that the accessibility service is enabled. If not, it writes `helperEnabled: false` so the family dashboard shows it.

## 11. Languages

- App strings in `res/values` (en), `values-zh` (Simplified Chinese), `values-ms`, `values-ta`. No hard-coded user-facing strings.
- The elder's language is set by family during setup; the AI is told to answer in it.
- Speech recognition gets a language hint; mixed-language speech ("delete 这个 chat") must still work **[verify]**.
- Simple, spoken-style sentences in every language.

## 12. Safety rules (apply now, not deferred)

- Denylist packages and screens: banking apps, e-wallet apps (Touch 'n Go, Boost, BigPay), Play Store and shopping purchases, password and OTP fields (`isPassword`). CucuTech will not read or tap there; it offers Call cucu.
- Money-careful apps (`Safety.isMoneyCareful`, now Grab): everyday apps that also hold money. Helped like any app (find a place, pick a ride or food, read prices), but a screen asking for a PIN, password or OTP is blocked (`Safety.isBlockedScreen`).
- Spending steps in any app (Book, Pay, Place order, Top up, Transfer: `Safety.looksLikeSpending` on the button's own label) need the elder's Yes on a "this spends money, check the price" card, and the elder presses the button themselves: no Do-it, and `doIt()` refuses such buttons as a second fence.
- Never type passwords, PINs or OTPs.
- Destructive steps always need a confirmation, even in Do-it mode.
- The screen is read only during a help session or a tool the elder started (Read to me, Scam check); a visible "Helping…" badge shows while it is.
- Screenshots go to the AI only from Read to me, and never when the screen has a password/PIN/OTP box or a message showing a code (`Safety.hasSecrets`). Apps that block screenshots (most banks) simply give none.

## 13. Daily tools

The floating button opens one row: **Close** and **Help me** (tapping outside closes it). Tools are not buttons: after Help me, the understand step works out which one the elder wants from what they say (`GoalKind`: `read_screen`, `scam_check`, `call_family`, `pressed_wrong`, plus `task`, `question`, `web_search`). Clear phrases ("读给我听", "这是骗子吗", "我按错了") are caught by `QuickIntent` without the AI. If they say nothing for 12 s, CucuTech reads the screen to them. The tools' logic lives in `session/HelperTask.kt` so the help session can run any of them. Tools that guide step by step (the help session, learning and repeating skills, §20) share `session/GuidedTask.kt`: show one instruction and wait (or press it), check it, confirm deletes and spending, run the AI planner. The words "学一下" and "帮我填这个表" start skill learning and form filling (§20).

| Tool | How it works | Notes |
|------|--------------|-------|
| Magnifier (camera) | CameraX preview, big zoom slider (no pinch), torch toggle, freeze frame, high-contrast filter, "Read this" button that hands the frame to Read to me | Keep the screen on while open |
| Screen zoom | MagnificationController: scale 2–4×, a big draggable lens handle, big "Done" | Fallback: screenshot + zoomed overlay if the controller misbehaves on MagicOS |
| Read to me (screen) | Collect visible text from the accessibility tree in reading order. If it is not in the elder's language, translate with the LLM. Speak with TTS, highlighting each block as it is read | No OCR needed for screen text; skip password fields and denylisted apps |
| Read to me (camera) | ML Kit OCR on-device, then translate + TTS. Vision model fallback for handwriting or Tamil | Good for medicine boxes, letters, bills |
| Call family | Family adds contacts with photo + number in Family mode. Normal call: `ACTION_CALL` (needs `CALL_PHONE`). WhatsApp video: open `https://wa.me/<number>` then a recipe taps the video icon | WhatsApp has no official video-call intent **[verify]** |
| I pressed wrong | Close dialogs/keyboards, then `GLOBAL_ACTION_BACK` until a known safe screen (the app they were in, or home), speaking calmly each time | Never undoes a sent message or deletion; just gets them somewhere safe |
| Is this a scam? | Read the on-screen message from the tree, send it to the LLM with Malaysian scam patterns (Macau scam, fake LHDN/PDRM/bank, parcel, prize, job, "urgent transfer", unknown links/APKs). Answer: safe / suspicious / scam + one plain reason + "Ask cucu" | Never opens links. Only runs when the elder asks |
| SOS | One big press with 3-second cancel countdown. Sends location (FusedLocationProvider) + push to all family, then calls the first family member | Needs location permission, granted during setup |

## 14. Planned project layout

```
ILMU hackhathon/
├── CLAUDE.md               instructions for Claude Code
├── PLAN.md                 phases, tasks, decisions, open questions (tracker source)
├── docs/                   IDEAS, DESIGN, OBSERVATION-LOG, INTERVIEWS
├── dashboard/              tracker dashboard (generated data, do not edit tracker-data.js)
├── tools/                  build-tracker.mjs
├── web/                    React + Vite website (main product)      ← P2
│   └── src/guides/         guide JSON (§16) + screenshots per brand
├── functions/              AI chat proxy (§17); provider code in functions/src/ai/
└── android/                optional helper app (Elder + Family modes)
```

## 15. Website (main product)

| Part | How | Notes |
|------|-----|-------|
| App shell | React + Vite + TypeScript, mobile-first, installable PWA (manifest + service worker) | Home-screen icon so the elder never types a URL |
| Elder theme | Text ≥ 24px (user can pick bigger), buttons ≥ 64px, high contrast, one main action per screen | Same principles as IDEAS §6 |
| Languages | `zh`, `ms`, `ta`, `en` string files in `web/src/i18n/`; no hard-coded UI text | Mark Malay/Tamil needing a check with `// check` |
| Accounts | Firebase Auth. Family: Google. Elder: open question Q8 (Google, phone number, or a sign-in link family sends) | Family can create and manage the elder's account |
| Sign-up | Name → language → **brand** (logo tiles: Honor, Samsung, Xiaomi/Redmi, Oppo, Vivo, Realme, Huawei, Other) → **model** (optional) → text size | Brand is required because guides branch on it |
| Brand/model detection | On Chrome Android, `navigator.userAgentData.getHighEntropyValues(["model", "platformVersion"])` gives a model code; a small table maps codes to brand + name; the user confirms "Is this your phone?" | Never trusted silently; codes for Honor 200 / X9d **[verify]** |
| Read aloud | `web/src/lib/speech.ts`: MP3 from `POST /api/tts` (ILMU `ilmu-tts-v2.1`, cached on server and in the page; the next guide step is fetched ahead) played on one shared `<audio>` that the first tap unlocks. `speechSynthesis` for languages the server does not cover (`GET /api/speech`; Tamil for now), if playback is blocked, or after a server error (D38) | The same clear voice on every phone, including Malay where phone voices are missing; still needs a check on Honor **[verify]** |
| Voice input | Records the microphone in the page (Web Audio, works in Safari too), stops after 2 s of quiet / 7 s of nothing / 12 s, sends a 16 kHz WAV to `POST /api/stt` (ILMU `ilmu-asr-v4.2`). `webkitSpeechRecognition` for Tamil or after a server error | Fallback: typing and big suggestion chips. Needs https or localhost |
| Open the app | A step can carry an "Open WhatsApp" button (`intent://` / `https://wa.me` style links) | Chrome will not open Settings pages from a link; Settings guides say where to tap instead **[verify]** |

**Guide player.** One step fills the screen: the step's screenshot with the highlight drawn on it (an animated ring, and a hand for long-press/swipe), the instruction in big text, read aloud on arrival, a "Say again" button, and Back / **Next** / **I did it**. A slim progress bar shows "Step 2 of 5". Every step also shows **Ask about this step** and **This doesn't look like my phone**; both open the chat with the step quoted (§17). Destructive steps show a warning card ("This deletes the chat for good") before the step. The last step is a "Well done!" screen offering to save the guide to their favourites.

**Same phone or second screen (Q7).** If the elder reads the guide on the phone they are fixing, they switch apps at every step. To help: each step is short enough to remember, it is read aloud, the page reopens at the same step (progress is saved), and steps that start in an app give an "Open WhatsApp" button. If grandma uses a second screen (tablet or laptop), the same pages work wider with the screenshot beside the text.

## 16. Guide format

Guides are static JSON shipped with the site in `web/src/guides/<id>.json` (family-made guides can live in Firestore later). Steps are shared across brands; a step can override fields per brand, or exist only on some brands. The 5 helper-app recipes (§6) are the first guides: their `say` texts carry over.

```json
{
  "id": "wa-delete-chat",
  "version": 1,
  "app": "whatsapp",
  "title": { "zh": "删除 WhatsApp 聊天", "ms": "Padam chat WhatsApp", "ta": "WhatsApp உரையாடலை நீக்கு", "en": "Delete a WhatsApp chat" },
  "keywords": { "zh": ["删除", "聊天", "对话"], "en": ["delete", "chat"] },
  "destructive": true,
  "testedOn": [{ "brand": "honor", "model": "Honor X9d", "appVersion": "2.26.x", "date": "2026-12-02" }],
  "steps": [
    { "id": "open", "gesture": "tap", "openApp": "whatsapp",
      "say": { "zh": "打开 WhatsApp，就是绿色的聊天", "en": "Open WhatsApp, the green chat app" },
      "image": "img/default/wa-delete-chat/open.webp", "highlight": [0.12, 0.40, 0.18, 0.08] },
    { "id": "pick", "gesture": "long_press",
      "say": { "zh": "找到要删除的聊天，按住不放", "en": "Find the chat to delete, then press and hold it" },
      "check": { "zh": "上面会出现一个垃圾桶", "en": "A bin appears at the top" },
      "image": "img/default/wa-delete-chat/pick.webp", "highlight": [0.00, 0.22, 1.00, 0.09] },
    { "id": "bin", "gesture": "tap",
      "say": { "zh": "按上面的垃圾桶", "en": "Tap the bin at the top" },
      "image": "img/default/wa-delete-chat/bin.webp", "highlight": [0.70, 0.04, 0.10, 0.05],
      "byBrand": { "honor": { "image": "img/honor/wa-delete-chat/bin.webp", "highlight": [0.72, 0.05, 0.09, 0.05] } } },
    { "id": "confirm", "gesture": "tap", "destructive": true,
      "say": { "zh": "按删除，聊天就会不见", "en": "Tap Delete and the chat will be gone" },
      "image": "img/default/wa-delete-chat/confirm.webp", "highlight": [0.55, 0.60, 0.30, 0.06] }
  ]
}
```

| Field | Meaning |
|-------|---------|
| `highlight` | `[x, y, w, h]` as fractions of the image (0–1), so it works at any image size |
| `gesture` | `tap`, `long_press`, `swipe_up`, `swipe_down`, `swipe_left`, `type`, `look` (just look, no action); decides the animation |
| `byBrand` | Per-brand overrides of `say`, `image`, `highlight`, `check`. Keys are lower-case brand ids (`honor`, `samsung`, `xiaomi`, `oppo`, `vivo`, `realme`, `huawei`) |
| `onlyBrands` / `skipBrands` | Step exists only on, or is skipped on, these brands (e.g. an extra MagicOS confirmation) |
| `byModel` | Rare: overrides for one model, keyed by model name, applied after `byBrand` |
| `check` | What they should see after the step; shown under "I did it" and sent to the AI as context |
| `openApp` | Shows an "Open <app>" button on the step |
| `testedOn` | Where the guide was checked on a real phone; a guide with no entry for the user's brand shows "Made for Android, may look a little different" |

Resolving a step for a user: start from the step, apply `byBrand[brand]`, then `byModel[model]`; drop steps excluded by `onlyBrands` / `skipBrands`. Screenshots must not show real contacts' names or numbers: blur them or use a demo account.

## 17. AI chat with step quotes

The chat is a panel on every guide (and a page of its own from the home screen). The user types, or holds the mic button and speaks. **Ask about this step** puts a quote card for that step above the input box; the user only adds their question ("我没有看到垃圾桶"). Answers are read aloud and shown in big text, with buttons for the actions the AI suggests ("Go to step 2", "Open guide: Free up storage", "Ask cucu").

**Request** (browser → `POST /api/chat`, with the user's Firebase ID token):

```json
{
  "lang": "zh",
  "phone": { "brand": "honor", "model": "Honor X9d", "os": "MagicOS 9" },
  "guide": { "id": "wa-delete-chat", "title": "删除 WhatsApp 聊天", "steps": ["open", "pick", "bin", "confirm"] },
  "quote": { "stepId": "bin", "index": 3, "say": "按上面的垃圾桶", "check": null, "image": "img/honor/wa-delete-chat/bin.webp" },
  "question": "我没有看到垃圾桶",
  "photoPath": "uploads/{uid}/abc.jpg",
  "history": [{ "role": "user", "text": "..." }, { "role": "assistant", "text": "..." }]
}
```

Built on localhost (28 Nov): the request sends `guideId` instead of a `guide` object, the server resolves the quoted step and also passes the **step before it** (most "I can't find X" questions mean that step wasn't finished), and in local mode the photo is sent inline as `photo` (a JPEG data URL, ≤ 1280 px) instead of a Storage `photoPath`. Code: `functions/src/chat.ts`, types in `web/src/shared/types.ts`.

`quote`, `guide` and `photoPath` are optional; `history` is capped at the last 6 turns. The server, not the browser, loads the guide JSON and the quoted step's screenshot by id, so the client cannot inject a fake guide.

**Response** (strict JSON, validated before display):

```json
{
  "reply": "你可能还没有按住聊天。请回到上一步，按住那个聊天两秒，垃圾桶就会出现在上面。",
  "actions": [{ "type": "go_to_step", "stepId": "pick" }],
  "askFamily": false,
  "confidence": 0.82
}
```

`actions[].type` is one of `go_to_step`, `open_guide` (with `guideId`, which must exist), `ask_family`, `send_photo` (ask them to send a photo of their screen). Unknown actions or ids are dropped. `confidence < 0.6` → the reply ends with an offer to ask family.

**Grounding (what makes this different from asking ChatGPT directly, IDEAS §3).** The server gives the model, in this order: (1) the quoted step and its guide; (2) the other guides that match the question (keyword match on `keywords` + titles, top 3, resolved for the user's brand); (3) the brand facts file `web/src/guides/brands/<brand>.json`: tested Settings paths and labels for that brand, e.g. where the storage cleaner is on MagicOS. The model must say which one it used:

```json
{ "source": "guide" | "brand_facts" | "general", "sourceId": "wa-delete-chat" }
```

`general` answers show a "Not tested on your phone yet" label. If the answer has more than one step, it comes back as `steps: [{ "say": "...", "gesture": "tap" }]` and the site shows it in the guide player instead of as a paragraph, with a drawn picture of their phone for each press (§17.1). Every `general` answer is logged (`chats` + `source`), so the most-asked untested questions become the next guides.

**Prompt rules (system prompt):** answer in `lang`, at most 3 short spoken-style sentences, one action at a time; name buttons by look and position ("the bin at the top right"), not tech words; use the brand/model to explain differences; never blame. **Safety:** never ask for or repeat passwords, PINs or OTP codes; if the user pastes one, tell them not to share codes with anyone; no step-by-step help with sending money in banking or e-wallet apps (offer Ask cucu); "Is this a scam?" questions are answered with Malaysian scam signs and "Do not click, ask family". Before a photo is uploaded the site warns "Do not send a screen that shows a code or password".

**Server:** one function (`functions/`, host per Q9) checks the Firebase ID token, rate-limits per user (e.g. 30 messages/hour), builds the prompt and calls the model through a provider interface (`functions/src/ai/LlmClient.ts`, same idea as the app's `LlmClient`). The key is read from server environment config only.

### 17.1 Drawn phone screens (when there is no screenshot)

Chat steps have no real screenshot, so each step that is a press can carry a `screen`: a short description from the AI that the website **draws** as the user's phone, with the button circled by the same ring as guide screenshots. Nothing is a generated image: the AI chooses a template and fills in its words, and the site draws it. So every label is real text (≥ 24px, correct in zh/ta), the result is instant and free, and every field can be checked (PLAN.md D37).

```json
{ "say": "按“显示和亮度”。", "gesture": "tap",
  "screen": { "layout": "list", "title": "设置", "bar": [{ "icon": "search", "label": "搜索" }],
    "items": [{ "label": "WLAN", "icon": "wifi" }, { "label": "显示和亮度", "icon": "display" }, { "label": "声音和振动", "icon": "sound" }],
    "target": { "area": "items", "index": 1 } } }
```

**Templates (three layers):**

| Layer | Picks | Where |
|-------|-------|-------|
| Layout | `list` (Settings-style rows), `app` (title + top-bar icons + rows, e.g. WhatsApp with a chat held down), `dialog` (pop-up with buttons), `home` (app icons), `quick` (pull-down tiles) | `MockScreen` in `web/src/shared/types.ts`, drawn by `web/src/components/MockPhone.tsx` |
| Brand look | Colours, title style, icon shape, card shape, toggle colour: `magicos` (Honor, Huawei), `oneui` (Samsung), `hyperos` (Xiaomi), `generic` (everyone else) | `skinFor()` in `web/src/lib/mockPhones.ts` + `.mock[data-skin]` in `styles.css` |
| Model frame | Camera cutout (hole / teardrop / pill) and bottom bar (gesture line / 3 buttons) | `frameFor()` in `web/src/lib/mockPhones.ts`, matched by model name |

**App looks (4 Dec):** inside YouTube, WhatsApp, Telegram, Facebook, Shopee, Grab, TikTok or WeChat the `app` layout takes `"app": "<id>"` (`MOCK_APPS`) and is drawn in that app's colours and page shape (video cards, chat rows, posts, product grid, service tiles, TikTok's side buttons), with optional bottom `tabs` and a top `search` box; the target can be `"tabs"` or `"search"`. On the `home` layout an item's `app` draws that app's coloured icon. A brand colour with a plain picture, never the official logo; `APP_LOOK` in `MockPhone.tsx` + `.mock[data-app]` in `styles.css`, all `[verify]`.

Icons come from a fixed list of 54 names (`SCREEN_ICONS`), drawn with Lucide; no brand logos. Each look is drawn from memory and marked `[verify]` until checked against the real phone. A new brand look is one CSS block; a new model is one line.

**Checks before drawing** (`parseScreen` in `web/src/shared/mockScreen.ts`, run on the server): the layout is known; every item has a label; item counts fit the layout (list 7, app 6, dialog 3, home 12, quick 8; top bar 3); the target points at a real item; unknown icons are dropped. Then, in `functions/src/chat.ts`: only tap / long-press / type / look steps get a screen (a swipe has nothing to circle); a screen naming a banking or e-wallet app is dropped (`mentionsMoneyApp`); and all screens are dropped when the answer's confidence is < 0.6, because a drawing looks certain. Under each drawing: "This is a drawing. Your phone may look a little different."

**Prompt:** the model draws the screen as it looks *before* the press, on the user's brand (`phone.os`) and model, using exact menu names from brand facts or guides when given; 3–6 real neighbouring items around the target (a lone target is not useful; invented items are worse); a "how do I" question gets the whole path as steps. Localhost preview of every layout in every look: `http://localhost:5173/?demo=honor#/mock?brand=samsung` (paste an AI `screen` JSON there to see it drawn).

## 18. My day: calendar and reminders

Built 29 Nov 2026, on the website (`web/src/pages/CalendarPage.tsx`) and in the helper app (`android/.../ui/CalendarScreen.kt`, `reminder/`). Shows what the elder has to do (take medicine, go to an appointment, exercise) like a much simpler Google Calendar: **one day at a time** with big "Day before / Next day / Back to today" buttons (no month grid, no swiping), the day's items as cards with "I did it" and "Change", "Read my day to me", and "Appointments coming up" (one-off appointments in the next 60 days; tap to jump to that day).

**Reminder (same JSON on web and Android, ready for one Firestore collection `users/{uid}/reminders`):**

```json
{ "id": "uuid", "kind": "medicine|appointment|exercise|other", "title": "降血压药", "time": "08:00",
  "repeat": "daily|weekly|once", "days": [1, 3], "date": "2026-12-14", "note": "饭后吃 1 粒", "createdAt": 1764370000000 }
```

`days` (weekly only) uses 0 = Sunday … 6 = Saturday, as JavaScript's `getDay()`. `date` is for `once` only. Ticks are kept per day (`done[YYYY-MM-DD] = [ids]`, two weeks). Appointments ring **one hour before** their time; everything else rings on time. Times are shown with the part of the day ("早上 8:00", "9:00 malam").

**Adding** is one question per screen, like sign-up: kind (4 big tiles) → name (type, speak, or a suggestion) → time (6 preset times, or any time) → how often (every day / some weekdays / one date; appointments default to one date) → optional note → Save. Deleting always asks first and names the reminder.

**How it rings:**

| | Website | Helper app |
|---|---|---|
| Storage | `localStorage` via `lib/store.ts` (this browser only) | SharedPreferences via `ReminderStore` (this phone only) |
| When it rings | Only while a CucuTech page is open: a full-page card, read aloud (browsers may block speech before the first tap) | Always: `AlarmManager.setAlarmClock` (exact, survives Honor battery saving), re-booked after reboot, time change or update |
| What the elder sees | Card with "I did it", "Remind me in 10 minutes", "Say again" | Notification with Done / Later buttons, spoken out loud, and a big full-screen card over the lock screen (`ReminderActivity`) |

Sync between the website and the app waits for Firebase (PLAN.md P2 Accounts); until then each keeps its own list.

## 19. Close an advert ("关广告")

Helper app only (`session/AdCloser.kt`, `HelpSession.closeAd`). The elder says "把广告关掉", "叉叉按不到", "close the ad" or "tutup iklan" (a no-AI word check in `QuickIntent`, plus the AI kind `close_ad`). Advert close buttons are tiny and easy to miss, and a missed press opens the advert.

1. **Screen tree first.** Every node is scored: an exact close label (`✕`, `X`, `Close`, `Skip ad`, `关闭`, `跳过`, `Tutup`; countdown digits ignored) +6, a close word +4, a close view ID (`iv_close`, `skip_ad_button`) +4, small +1, in a top corner +1, clickable (itself or a small parent) +1. Labels that install, open, buy, claim, or close a tab/chat/call are never candidates; denylisted apps and PIN screens give no candidates. Score ≥ 5 → press it.
2. **Countdown** ("Skip in 5", not yet clickable): say "I'll wait a few seconds" and look again, up to 30 s.
3. **Screenshot + AI** when the tree has nothing (adverts drawn as pictures, games). The model returns `{found, x, y, confidence, waiting}` with x/y as fractions of the screen. `AdCloser.checkPoint` refuses it unless confidence ≥ 0.6, the point is on screen and outside the status/navigation bars, and it does not land on a button-sized Install/Open/Pay/delete control or a text box. Never sent for screens with a password box or a code.
4. **Press**: show the ring (at least ~1/8 of the screen wide, so it is visible) and say "Found it, I'll close it", then tap **exactly** there (never hand the tap to a clickable parent, which is often the advert itself). With Do-it turned off by family, the ring stays and the elder presses it.
5. **Check**: if a store or browser opened (`AD_LANDING`), press Back and say so calmly; if the ✕ is still there, look again (up to 3 presses, for "Close anyway?" dialogs). Nothing found → offer Back (Yes/No), then "Is this what you wanted?"; else offer family.

Values to check on Honor: real ad SDK view IDs and labels, Honor App Market and browser package names (all marked `[verify]`).

## 20. Learn once, do it again (skills) and "Fill this form for me"

Helper app only (`android/.../skill/`). Built 29 Nov 2026 (PLAN.md D34–D36). The problem: grandpa books a hospital appointment on the Gleneagles website every few months. Each time he needs me to fill in the same form (name, IC, phone), even though only the date changes. A **skill** is a task CucuTech learned by watching him do it once, which it can then do again for him.

**Entry: the home screen's "What do you want to do?" card**, above the Help button switch. The elder taps 🎤 and speaks (family can type), e.g. "我要在 Gleneagles 预约". The app sends `HelperCommand.Ask` to the helper, which runs the normal help session minus listening (understand → confirm if unsure → route). The card replaced "Help me now", which did the same thing via the overlay. Learned skills are listed below the switch ("Things I learned", with ▶ Do it for me).

**Routing (`HelpSession.understand` / `solve`):**

1. A built-in recipe's words → the recipe (unchanged).
2. A learned skill: `SkillMatch` (no AI; weighted word overlap, names count fully, everyday booking words like "appointment"/"预约" count 0.3, Chinese compared in character pairs; ≥ 0.55), or the AI picks a `skill:<id>` from the task list. → `SkillSession.replay`.
3. Kind `learn` ("学一下", "remember how I do this") → `LearnSession`. Kind `fill_form` ("帮我填这个表", "isi borang ni") → `SkillSession.fillForm`. Both also caught by `QuickIntent` without AI.
4. A task with no recipe or skill that is **repeatable** (AI flag, or form words: 预约, booking, borang, register…) → "I can learn this with you. Do it once while I watch…" [Yes, learn it] [No, just help me now]. No → the AI planner as before. Without the AI, the offer is made for any task (there is no other way to help).

The help session hands over by setting `HelperTask.next`; `HelperService` starts it when the session ends (never after Stop). Its log record is marked `handed_off` and left out of "What you asked before".

**Learning (`LearnSession`):** an intro card ("Do it the way you always do; I'll watch and remember. I never remember passwords or codes."), then a slim **watching bar** at the top (`Panel.Watching`, in the card window, never modal; at the top because at the bottom it would cover the keyboard): ✓ Finished, 🎤 *Say it, I'll write it* (when a box has the cursor: dictation → read back → Yes → `ACTION_SET_TEXT`), or 🙋 *What do I press?* (one AI planner step), plus Call family and Stop. `observe()` sees every event even while the AI guides a step: presses are recorded from the click event; boxes are read from the screen on typing (throttled), on focus changes and before every press (the press may open the next page). `SkillRecorder` turns this into steps:

| Step | Recorded from | Repeated as |
|------|---------------|-------------|
| `TAP` | a press (view ID, text, description, label) | pressed for them with the button shown first (Do it for me), or circled for the elder (Show me how / Do-it off). Book/Pay buttons are always the elder's own press (D22) |
| `FILL` | a box's label (hint unless it is an example like "e.g. 012…", content description, nearest words above or left, view ID) and its final words | the remembered answer is written in. Boxes that change (date, time, reason, remarks: `FieldConcepts.variesEachTime`) ask: ✓ Same as last time / 🎤 Say a new one / ✍️ I'll write it myself |
| `CHOOSE` | a press on something that looks like a date, day or time slot ("12", "10:30 AM", 星期三); consecutive ones merged | "Please choose the one you want this time. Last time: 12, 10:30 AM. Then press I've done it." |
| `SUBMIT` | a Submit / Book / Confirm / 提交 / Hantar press after something was written | circled, "Please check it. If it is right, press Submit yourself." Never pressed for them |

Clean-up at the end: presses on the home screen, banking apps and boxes themselves are dropped; for websites the skill starts at the form's own site (the Google search that found it is dropped) and `startUrl` comes from the address bar (`Browsers.urlOf`); everything after the last SUBMIT is dropped. The review card lists what will be reused, with IC and passport numbers masked (`••••5678`), and says changing things will be asked each time. Saved after Yes.

**Repeating (`SkillSession.replay`):** one card ("I remember how to: … I'll do it like last time. You choose what changes, and you press the last button yourself." + the remembered answers) with ▶ Do it for me / 👀 Show me how. "Show me how" circles every step for the elder to press, so they learn to do it alone. Then it opens `startUrl` in the same browser (or the app) and works through the steps. Buttons are found again by `SkillTarget`: in lists, where every row shares one view ID, the view ID only counts together with the pressed words. Boxes are found by `FieldFinder.find`. Missing items are looked for by scrolling down 3 times, then up 6 (our panels hidden). Still missing → "Please press it yourself, then press I've done it"; two in a row → "This page looks different from when I learned it. Shall we learn it again together?" → `LearnSession(relearn = skill)` replaces it. New answers become "last time" for next time.

**Fill this form for me (`SkillSession.fillForm`)**, the "transfer" part: answers learned on one form fill another. The empty boxes on screen are matched to known details (`SkillStore.knownAnswers`: family's **My details** from Family settings first, then answers from learned skills). Matching is local first (`FieldConcepts.conceptOf`: name, IC, passport, phone, email, address, postcode, date of birth, in four languages; never emergency-contact or split first/last-name boxes). The AI may match the remaining labels (`LlmClient.matchFields`), but it gets **only the box labels and the detail names**, never the answers, and every pair is checked. One card lists what will be written (IC masked) → Yes → written box by box with the box circled → "Done. Please check them. I did not press send."

**Privacy and safety (hard rules 4 and 5):**

- Answers stay on the phone: `files/skills.json` and `files/my_details.json`, app-private, `allowBackup="false"`. They are never spoken (only the box's name is), and they are masked on cards when sensitive.
- The AI never sees typed answers: in learn and repeat sessions the planner gets `ScreenSnapshot.toJsonHidingTyped()` ("(filled in)"), and form matching sends labels only.
- Never recorded or filled: password boxes (`isPassword`), boxes whose hint or **nearby label** says OTP/PIN/password (`Safety.isSecretField`, `Safety.isSecretLabel`), the browser's address bar, denylisted apps and blocked screens (the bar says "I don't watch here").
- The form is never sent for them: SUBMIT and Book/Pay are always the elder's own press. Deletes still confirm.
- Recording happens only inside a learning session the elder started, with the watching bar visible the whole time.

**Values to check on Honor `[verify]`:** that Chrome on MagicOS fires text-changed events for web form boxes and accepts `ACTION_SET_TEXT`; that web labels appear as text above the box (or as the box's hint); Honor browser package and address-bar ID; the real Gleneagles booking page (labels, date picker, Submit).

**Other ideas on the same engine (not built yet):**

- **Same ride / same order as last time**: Grab home from the clinic, the usual GrabFood order. Works as a skill today; the price check and the elder's own Book/Pay press stay (D22).
- **Booked → My day**: after a SUBMIT, read the confirmation page and offer "Add the appointment to My day?" (one hour early, §18).
- **Teach-once by family (§7)**: the same recorder on the grandchild's phone, the skill synced to grandma's through Firestore, optionally with the grandchild's recorded voice for each step.
- **"You can do it yourself now"**: after three successful "Show me how" runs, suggest the elder tries alone with circles only on request, which hands the skill over to them.
- **Monthly chores**: renew the prescription refill form, submit the electricity reading, check in for a clinic queue number. All are forms with the same answers.
