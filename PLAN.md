# CucuTech — Project Plan & Tracker

> ILMUcode: Jom Bina Hackathon (YTL AI Labs) · Solo build
> For: my grandma and grandpa (both 80+), who need help with everyday phone tasks
> Source of truth for the tracker dashboard. Tick tasks here; the dashboard updates itself.
> Last updated: 29 Nov 2026 (helper app: learn once, do it again, D34–D36; pivot to the website as main product on 28 Nov, D24)

**How this file drives the dashboard**

- Each phase is a `### P<n> · Name` heading. Progress = ticked tasks ÷ all tasks in that phase.
- Tick a task by changing `- [ ]` to `- [x]`.
- A phase's status is worked out from its tasks. To override it, add a line `Status: blocked` or `Status: in progress`.
- `#### Group` headings inside a phase group its tasks on the dashboard.
- Open the dashboard with `open-dashboard.bat`. Claude Code rebuilds it automatically after every edit.

---

## Key dates

| Date | Event | Note |
|------|-------|------|
| 2026-11-25 23:59 | Registration closes | Register with student email |
| 2026-11-26 | Onboarding starts | ILMUcode access + Discord |
| 2026-12-01 00:00 | Build week starts | Create GitHub repo + first commit from here on, not before |
| 2026-12-07 23:59 | Last day for counted commits | Repo commits must fall between 1 and 7 Dec |
| 2026-12-08 12:00 | Submission due | Live link, repo, 2-min video, user proof |
| 2026-12-15 | Top 10 announced | |

---

## Phases

### P1 · Ideas & brainstorming
Goal: Know exactly who we help, what they struggle with, and how the system works before building.

#### Done in planning
- [x] Pick the real users and the problem (grandparents, everyday phone tasks)
- [x] Choose the stack (Kotlin Android app, Firebase, OpenAI / Muse first)
- [x] Write CLAUDE.md, PLAN.md, docs/IDEAS.md and docs/DESIGN.md
- [x] Set up the auto-updating tracker dashboard
- [x] Pivot: a website with brand-specific interactive guides + AI chat is the main product; the accessibility helper app becomes an optional add-on (28 Nov, D24)

#### Before building
- [ ] Register for the hackathon with student email (by 25 Nov)
- [ ] Log every phone request from grandma and grandpa for a week (docs/OBSERVATION-LOG.md)
- [x] Note each grandparent's phone brand and model (Honor 200, Honor X9d)
- [ ] Check the Android / MagicOS version on both phones (Settings → About phone)
- [x] Note which language each prefers to hear, and whether they can read it (Mandarin, both read it)
- [x] Brainstorm daily tools elders always need (magnifier, read to me, call family…)
- [ ] Pick the first 5 recipes from the observation log
- [ ] Sketch the elder screens on paper and show them to grandma and grandpa
- [ ] Confirm the Muse API details: endpoint, OpenAI-compatible or not, image input, Chinese/Malay/Tamil quality
- [ ] Install Android Studio, create an emulator, enable USB debugging on a test phone
- [x] Create the Firebase project (free Spark plan): `ilmu-b34ed` (3 Dec)

### P2 · Basic prototype
Goal: A website that covers every main function end to end (sign-up with phone brand, interactive guides, step-quote AI chat), good enough for grandma and grandpa to try. The Android helper app stays an optional add-on.

#### Website (main product)
- [x] Web project skeleton: React + Vite + TypeScript, mobile-first elder theme (text ≥ 24px, buttons ≥ 64px), strings in zh/ms/ta/en (`web/`, 28 Nov)
- [x] Sign-up flow, one question per screen: language → name → brand (required, tiles) → model (optional, suggestions) → text size; profile kept in the browser for now (`lib/store.ts`)
- [ ] Accounts with Firebase Auth instead of the browser-only profile (needs the Firebase project and Q8)
- [ ] Prefill brand and model from the browser (built in `lib/brands.ts`; the Settings page shows the detected code) — check on Honor 200 / X9d and record their model codes `[verify]`
- [x] Settings page: change name, language, text size, brand, model, read-aloud on/off
- [ ] More than one phone per account (grandma's and grandpa's)
- [x] Guide format (JSON): steps with per-brand overrides, a screenshot and a highlight box per step, generic Android fallback (docs/DESIGN.md §16)
- [x] Home = the AI chat, ready to type or speak (it also finds the right guide); guide list collapsed behind one button; phone brand/model only in Settings. The conversation is kept when opening a guide and coming back (28 Nov: search bar and "Ask AI" button removed, they duplicated the chat)
- [x] Interactive guide player: one step per screen, highlight drawn on the screenshot, read aloud, Back / "I did it", progress bar, warning card, "Well done" screen
- [x] Port the 6 helper-app recipes to website guides, with Honor / Samsung / Xiaomi variants for the Settings guides (all labels marked `verify`)
- [x] Drawn step pictures for all 6 guides (33 SVGs from `web/scripts/guide-art.mjs`, made-up contacts, Honor / Samsung / Xiaomi variants where labels differ) with the highlight boxes set; a real screenshot in the same folder replaces the drawing automatically
- [ ] Take real Honor screenshots for each guide step (`web/public/guides/img/honor/<guide>/<step>.png`, blur contacts) and circle the buttons with the dev highlight tool
- [ ] Check every guide on grandma's and grandpa's Honor phones, then add `testedOn` entries (turns on the "Tested on Honor ✓" badge)
- [x] AI chat panel on every guide: ask by typing or voice, answers read aloud
- [x] Quote a step: "Ask about this step" and "My phone looks different" attach the step to the chat question
- [x] AI chat server with the chat contract, validation and safety checks, running inside the Vite dev server on localhost; the key stays in `functions/.env.local` (D27)
- [x] Deploy the chat server (Cloud Function or free host, Q9) with Firebase ID-token check (Cloudflare Worker `cucutech-api`, 3 Dec, D39)
- [x] Grounded chat answers: quoted step (+ the step before it) → matching guides → verified brand facts → general, with the source shown; "Not tested on your phone yet" label on general answers (D28)
- [ ] Brand facts file for Honor (MagicOS): check the 5 Settings paths in `guides/brands/honor.json` on grandma's and grandpa's phones and set `verified: true`
- [x] Multi-step AI answers shown as step cards (one step at a time), not as a paragraph
- [x] "Tested on <brand> ✓" badge on guides (from `testedOn`)
- [ ] Turn a solved chat into a draft guide (marked untested until checked on a real phone)
- [x] Send a photo/screenshot of your own screen to the chat (shrunk to 1280 px, warning about codes; sent inline in local mode)
- [x] Drawn phone screens in chat answers: the AI describes each step's screen (layout + labels + target), the site draws it in the user's brand look and model frame with the button circled; 5 layouts, 4 brand looks (MagicOS, One UI, HyperOS, generic), validated before drawing, dropped below 0.6 confidence; dev preview at `#/mock` (docs/DESIGN.md §17.1, D37, 1 Dec)
- [ ] Check the MagicOS drawn look against grandpa's Honor X9d and grandma's Honor 200 (colours, title style, icon style, cutout, gesture bar or 3 buttons) and fix `styles.css` / `mockPhones.ts` `[verify]` values
- [ ] Try drawn screens with grandma and grandpa: do they find the circled button on their real phone from the drawing?
- [ ] Circle the button on the user's own screen photo: the AI returns a `highlight` box for the photo, checked before the ring is drawn
- [ ] Drawn screens for guide steps that have no screenshot yet (guide JSON `screen` with labels in all four languages)
- [ ] "Ask cucu" from a stuck step: send the step + question to family (Firestore help request); the button shows a "not connected yet" note for now
- [x] Save progress: reopen a guide at the last step ("Carry on?"); record which steps people got stuck on (browser only for now)
- [ ] Installable PWA: manifest + icon done; add a service worker and test "Add to home screen" in Chrome on Honor 200 and Honor X9d
- [x] Website visual redesign: token-based design system in `styles.css` (cream + forest green, one shadow family, 1.5px borders), Atkinson Hyperlegible Next font, Lucide icons instead of emoji; home = composer card + collapsible guide list + app promo card (side column on wide screens); guide player with screenshot beside the text on wide screens and a frosted bottom bar; chat opens as a side panel on desktop; default text 26px (was 30px), still ≥ 24px and ≥ 64px targets (D30, 28 Nov)
- [x] Home page: removed the greeting / "Your phone" pill; guide list starts collapsed on every screen size (28 Nov)
- [x] Helper app matches the website: shared tokens in `android/.../ui/Cucu.kt` (cream, forest green, white cards, website button variants), Atkinson Hyperlegible Next font, website icon as launcher icon; overlay bubble and step card green, highlight ring in the site's orange (28 Nov)
- [ ] Check the restyled helper overlay on a real phone: floating button, step card, highlight ring, menu (vivo/Honor; switch the helper on by hand in Accessibility settings)
- [ ] Show the redesigned site to grandma and grandpa: is 26px ("Bigger") still comfortable, are the Speak / Add picture buttons clear with icons
- [ ] Test the whole site on a real phone over Wi-Fi (`http://<PC IP>:5173`): layout at phone width, read-aloud voice in Mandarin; voice input needs https or localhost
- [x] "My day" page (`#/calendar`): one day at a time with Day before / Next day, medicine / appointment / exercise / other reminders (every day, some weekdays, or one date), "I did it" ticks, "Read my day to me", appointments coming up; step-by-step add/change editor with voice and suggestions; delete asks first (docs/DESIGN.md §18, 29 Nov)
- [x] "My day" strip on the home page (next thing to do today) and a due-reminder card on every page while the site is open, read aloud, with "I did it" / "Remind me in 10 minutes" (checked at phone width in English and Tamil, 29 Nov)
- [ ] Sync reminders between the website and the helper app (Firestore `users/{uid}/reminders`, needs Accounts); family can add reminders for the elder from their own phone
- [ ] Try "My day" with grandma and grandpa: add their real medicine times together; is one day at a time clear, do they notice the pop-up, does read-aloud start in Mandarin
- [x] Switch AI to ILMU `ilmu-v3.1` (website chat and helper app; OpenAI lines kept commented out in the key files) after a side-by-side test against gpt-4o-mini (D38, 2 Dec)
- [x] ILMU voice on the website: read-aloud from `/api/tts` (cached, next guide step fetched ahead), voice input recorded in the browser and sent as WAV to `/api/stt` (stops after 2 s of quiet, 12 s max), device voice for Tamil or on any failure. Checked in headless Edge with a fake microphone (2 Dec)
- [ ] Test ILMU voice on grandma's and grandpa's Honor phones over Wi-Fi: is the voice clear and slow enough, does read-aloud start without a tap, does voice input stop at the right moment
- [ ] Tamil (later, parked 2 Dec): have a Tamil speaker check ILMU read-aloud and voice input; if good, add `ta` to `SPEECH_LANGS` in both key files. Until then Tamil uses the device voice
- [x] Move `/api/tts` and `/api/stt` to the deployed chat server with the chat (Q9) (3 Dec; TTS checked with a real token)

#### Spikes (prove the risky parts first)
- [ ] Spike: accessibility service dumps the WhatsApp screen tree as JSON on a real phone
- [ ] Spike: overlay draws a highlight exactly on a button over WhatsApp
- [ ] Spike: app performs a tap and a long-press on a node in another app
- [ ] Spike: speech-to-text in Mandarin, Malay and Tamil (cloud vs on-device)
- [ ] Spike: text-to-speech in Mandarin, Malay and Tamil on Samsung and Xiaomi
- [ ] Spike: LLM picks the right node from the screen tree for 5 test goals
- [ ] Spike: on Honor (MagicOS), enable the service via restricted settings and confirm it survives a reboot and a night of standby
- [ ] Spike: screen zoom via MagnificationController on Honor

#### Helper app (optional add-on, sideloaded)
- [x] Android project skeleton (Kotlin, Jetpack Compose, minSdk 26)
- [x] Setup wizard: language, accessibility on, restricted-settings help, battery and autostart per brand
- [x] Floating help button over every app
- [x] Home screen after setup: Help button on/off switch, "Help me now", call family, "What you asked before" with "Do it again"; setup moved behind "Family settings"
- [ ] Test the home screen on Honor: on/off switch, "Do it again" for a recipe and an AI request, the `WRITE_SECURE_SETTINGS` grant
- [ ] Voice question capture and transcription (built with Android SpeechRecognizer + 12 s limit + press-a-task fallback; needs a real-voice test)
- [x] ILMU voice in the helper app: `CloudSpeaker` (cached MP3s, phone voice as backup) and `CloudSpeechToText` (records 16 kHz, stops after 2 s of quiet or 9 s, phone recognizer for Tamil, no permission or a muted mic); `RecordingTest` covers when recording stops (2 Dec)
- [ ] Test the helper app's ILMU voice on Honor: voice plays over WhatsApp, the microphone records while the overlay is over another app `[verify]`, and the planner still picks the right buttons with ilmu-v3.1
- [x] Help-session engine: read screen, decide step, show and speak, verify
- [x] Recipe engine and the first 5 built-in recipes
- [ ] Check every `"verify": true` value in the 5 recipes on Honor (WhatsApp/Facebook view IDs and labels, Honor Settings labels)
- [ ] AI planner fallback with the JSON contract and validation (built; test with a real API key)
- [x] Guide mode overlay: circle, hand animation, instruction card, say-again button
- [ ] Do-it mode with a big confirmation for anything that deletes (Do-it tested on emulator; test the delete confirmation on WhatsApp)
- [x] Safety denylist: banking, payments, passwords, OTP
- [ ] "Call cucu" escalation with a push notification to family (phone call works now; push needs Firebase)
- [ ] Translate Malay and Tamil strings with a native speaker (all marked `<!-- check -->`)
- [x] "My day" in the app: same reminders as the website, real phone alarms (`setAlarmClock`, re-booked after reboot/time change/update), notification with Done / Later, spoken out loud, big full-screen card over the lock screen; home screen shows the next thing today (29 Nov, `reminder/`, `ui/CalendarScreen.kt`, unit tests in `ReminderScheduleTest`)
- [ ] Test reminders on Honor: alarm rings on time with the screen locked and after a night of standby, the full-screen card opens (Android 14+ may only show a banner for a sideloaded app `[verify]`), voice speaks, Done / Later work, alarms survive a reboot

#### Learn once, do it again (skills)
- [x] Home screen "What do you want to do?" card above the Help button switch: tap and speak, or type; goes to the helper like Help me (replaces "Help me now", D36)
- [x] Learn a task by watching: slim watching bar, records presses and what is written in each box, "Say it, I'll write it", "What do I press?" (one AI step), review card with masked IC, saved on the phone only (29 Nov, `skill/LearnSession`, `SkillRecorder`, DESIGN.md §20, D34)
- [x] Offer to learn bookings and forms that have no skill yet ("I can learn this with you…"); "学一下" / "remember how I do this" starts learning directly
- [x] Repeat a skill: "Do it for me" or "Show me how", remembered answers written in, dates/times/reasons asked each time, the elder presses Submit themselves, scroll to find, "learn it again" when the page changed (`skill/SkillSession`, D35)
- [x] "Things I learned" on the home screen with "Do it for me"; "My details" and "Things CucuTech learned" (Forget) in Family settings
- [x] "Fill this form for me": empty boxes matched to My details and answers from learned forms; the AI sees box labels only, never the answers (`SkillSession.fillForm`)
- [x] Shared step toolkit moved from HelpSession to `session/GuidedTask.kt` (no behaviour change); unit tests in `SkillTest` (20 tests: labels, recorder, matching, privacy)
- [ ] Test learning on Honor with grandpa: book a Gleneagles appointment in Chrome; check text-changed events, labels above boxes, `ACTION_SET_TEXT` on web boxes, the date picker and Submit `[verify]`
- [ ] Repeat the Gleneagles skill with grandpa a few days later ("Do it for me" and "Show me how"); note every step that was not found
- [ ] Try "Fill this form for me" on another clinic's form (KPJ or Klinik Kesihatan) with My details filled in
- [ ] Record Honor's browser package name and address-bar view ID (`skill/Browsers.kt` `[verify]`)
- [ ] Next on the same engine: booked appointment → "Add to My day?"; same Grab ride / food order as last time; "You can do it yourself now" after three Show-me runs

#### Daily tools
- [x] Floating button opens one row: Close + Help me, over a light see-through dim; tapping outside closes (replaced the 6-tile sheet, 27 Nov)
- [x] Drag the floating button to a bin at the bottom of the screen to hide it (like YouTube's mini-player): the bin appears while dragging, grows and turns red with a small buzz when the button is over it, hides the button (same switch as the app's Help button card) and says how to bring it back; the helper stays on (29 Nov, `overlay/BinTarget.kt`, `BinTargetTest`)
- [ ] Try the bin with grandpa on his Honor: does he hide the button by accident when moving it near the bottom, and can he bring it back from the app
- [x] Start any tool by voice after Help me: read the screen (answers their question about words or pictures), scam check, call family by name, I pressed wrong; 12 s of silence reads the screen
- [ ] Magnifier: camera zoom slider, light, freeze frame, high contrast
- [ ] Screen zoom: enlarge any part of the screen with a big draggable lens
- [ ] Read to me: read on-screen text aloud in Mandarin, translating English/Malay
- [x] Read to me understands pictures and videos: screenshot + screen words (incl. content descriptions) to the AI; lists described item by item (tested on Vivo with YouTube results, 23 Nov)
- [ ] Read to me: test on Honor with a WhatsApp photo, a Facebook post and a playing video
- [ ] Read to me: follow-up question by voice ("这是谁？", "他说什么？") about the same screenshot
- [x] Overlay panels fit in landscape: Close/Stop always visible, long text starts at the top
- [x] Instruction card never covers the target: placed by measured height (top or bottom, roomier side), compact card when neither fits, swipe card at the bottom, hand never drawn under the card (CardPlacement + unit tests, 28 Nov)
- [ ] Re-test card placement on Honor: Grab home scroll step, a target in the middle of the screen, a WhatsApp long-press step
- [x] AI prompts get today's date so searches use the right year (it searched "2023年农历初一和十五" on 28 Nov 2026); lunar/festival dates go to web search
- [ ] Read to me (camera): read paper text (medicine box, letter) with OCR
- [ ] Call family: big photo tiles for normal call and WhatsApp video call
- [ ] I pressed wrong: close pop-ups and go back to a safe screen, calmly
- [x] Close an advert by voice ("把广告关掉", "叉叉按不到", "tutup iklan"): finds the tiny ✕ / Skip in the screen tree, waits out "Skip in 5", falls back to a screenshot + AI guess that is checked before tapping, presses exactly there (or circles it when Do-it is off), and presses Back if the advert opened a store or browser (docs/DESIGN.md §19, unit tests in `AdCloserTest`, 29 Nov)
- [ ] Test closing adverts on Honor: an in-app banner/interstitial ad, a full-screen game ad, a Chinese app's "跳过 3" splash, YouTube "Skip ad"; record real ✕ view IDs and the Honor App Market / browser package names `[verify]`
- [ ] Is this a scam?: check the on-screen message for Malaysian scam signs
- [ ] SOS: location + push to all family, then call (3-second cancel)

#### Family side
- [ ] Family mode in the same app: link an elder by QR code or 6-digit code
- [ ] Teach-once recorder: family records steps once, saved as a recipe (with optional voice). The recorder exists (`skill/SkillRecorder`, §20); still needs Family mode and Firestore sync to send the skill to grandma's phone
- [ ] Remote pointer: family taps on the elder's screen snapshot, a pointer appears on the elder's phone
- [ ] Family view on the website: linked elders, guides they opened, steps they got stuck on, their chat questions
- [ ] Family view on the website: answer open help requests (and remote pointer for helper-app users)
- [ ] Family view on the website: guide and recipe library viewer
- [ ] Family mode: manage the elder's Call-family contacts
- [ ] Firestore security rules (family members only)
- [ ] Session logging to Firestore
- [x] "Download the CucuHelp app" button on the website home (serves `public/downloads/cucuhelp.apk`, copied from the Android build by `npm run copy-apk`); the card now has Explore (left) + Download, no long text (2 Dec)
- [x] CucuHelp app tour `#/helper` (open without sign-up): 10 features shown screen by screen on drawn, animated phones (auto-play while on screen, Pause / Next screen, still under reduced motion), 3 example stories (delete an old chat, re-book the hospital with a learned skill, a Pos Laju scam SMS), 7 setup steps incl. Honor "Allow restricted settings" and App launch, and every permission with why / what it never does + safety rules + why it isn't on the Play Store. All 4 languages (`i18n/helperStrings.ts`); checked at 360/390/1280 px in en/zh/ms/ta with no sideways scroll (2 Dec)
- [ ] Check the CucuHelp tour's Malay and Tamil text with native speakers, and that the drawn screens still match the app after UI changes

### P3 · Interview
Goal: Grandma and grandpa use the prototype for real, and we learn exactly where it fails them.

- [ ] Set up the CucuTech website (home-screen icon, account with their brand) on grandma's and grandpa's phones; helper app only if they want it
- [ ] Write the test script: 5 tasks, I do not help unless they are stuck for 2 minutes
- [ ] Test session with grandma: video (with permission), notes on every hesitation
- [ ] Test session with grandpa: same script
- [ ] Let them use it freely for 3+ days, then read the session logs
- [ ] Try it with 2–3 other elders, including a Malay speaker and a Tamil speaker
- [ ] Accuracy test vs asking ChatGPT and Gemini directly: the first 5 tasks in Mandarin, checked step by step on the real Honor X9d; table goes in the README (docs/IDEAS.md §3)
- [ ] With grandma and grandpa: one task with ChatGPT, a matched task with CucuTech; record finished?, time, times they asked me
- [ ] Write findings into docs/INTERVIEWS.md and rank the issues
- [ ] Collect proof of use: screenshots, a quote, a photo

### P4 · Fine-tune
Goal: Fix what the interviews found, and make it work on every major brand.

- [ ] Fix the top-ranked issues from the interviews
- [ ] Tune AI prompts using the real failure cases
- [x] Planner stops looping: fixed finish line (`done_when`), screen-changed notes in history, repeat guard that asks the elder "Is this what you wanted?" (found 23 Nov: YouTube play/pause loop, Facebook "Not interested" repeat)
- [x] Planner searches for specific content: tap search, type the elder's words, press Enter (`submit`) instead of picking a loosely related feed item (found 23 Nov: "我想看AI短剧")
- [x] Recipe steps advance when the step's expected result appears on screen, not only on a click event (found 27 Nov with grandpa: WhatsApp chat long-pressed and selected, but no long-click event arrived, so "delete chat" stuck on step 1)
- [ ] Re-test "delete old chat" with grandpa on his Honor: card moves to "tap the bin" after the long press; check whether the selected row reports `isSelected` (confirm card names the chat)
- [x] Understand garbled speech: recognizer returns 5 guesses (+ app-name biasing on Android 13+); AI rewrites them into a clear task and reads it back for Yes/No when unsure (found 27 Nov: grandpa's "WhatsApp…contact…放在上面" was heard as "娃娃在里面的饭店…" and the planner went looking for stickers)
- [x] Route requests by kind: phone task → recipe/planner; general question → AI answers out loud (+ "See more online"); fresh or local info (news, weather, places, prices) → Google search, then offer to read the results. Offline keyword backup (搜一下, 找一找, cari, search) when the AI is unreachable (found 27 Nov: "help me search info about AI" searched inside whatever app was open)
- [ ] Try questions and searches with grandpa: is the spoken answer short and clear enough, and does Google open on his Honor (Google app or browser)?
- [x] Grab is helped, not refused: moved from the denylist to "money-careful" (PIN/password/OTP screens blocked; Book/Pay/Order/Top up needs Yes and the elder's own press, never Do-it) (found 27 Nov: "I wanna go to the nearest shopping mall" refused as a password page)
- [ ] Try a Grab ride to a mall on his Honor: Book button is recognised as spending, the GrabPay PIN screen is blocked, and the pickup "pin" on the map does not block
- [x] Recipe `wa-pin-chat` (put a chat on top), with `avoid` on targets so it never taps "Unpin"
- [ ] Re-test pinning with grandpa on his Honor: check the pin button's description, and whether WhatsApp still allows only 3 pinned chats (he wants 4–5)
- [x] Decide on cloud speech-to-text: ILMU `ilmu-asr-v4.2` for Mandarin, Malay and English (D38, 2 Dec)
- [ ] Re-test grandpa's mixed Mandarin–English requests ("WhatsApp…contact…放在上面") with ILMU voice input on his Honor: is it heard better than Android's recognizer?
- [ ] Re-test both cases on the vivo X300 FE and an Honor phone
- [ ] Add the recipes they asked for that we did not have
- [ ] Test on Samsung, Xiaomi, Oppo, Vivo and Honor (borrow phones from family and friends)
- [ ] Second round with grandma and grandpa; compare task completion and time
- [ ] Keep each guided step under about 3 seconds from tap to next instruction
- [ ] Track which helpers they ask for most (session logs: `understood:<kind>`, `silence-read`) and tune the understand prompt
- [ ] Try the new menu with grandpa: does he find Close, does tapping outside close it, and does silence → "read the screen" feel right or surprising?
- [x] Simpler website home page (D40): layout A "One big button" picked from 5 in `tools/home-picker`; chat moved to `#/chat`, guides to `#/guides`, CucuHelp card to Settings (checked at 360–412px in zh, ms, ta, en; 3 Dec)
- [x] Home page v2 (D41): My day tile top right beside logo and greeting, ask box (round "Press and speak" + Type / Photo), CucuHelp app card with Download on the home page, Guides and Settings at the bottom; one green colour family, more spacing (checked at 360–412 × 705 in zh, ms, ta; 3 Dec)
- [ ] Try the new home page with grandma and grandpa on their Honor phones: do they press the speak bar without being told, find Photo for a screenshot, and notice the CucuHelp card?
- [ ] Stretch: medicine reminders (pill photo, spoken reminder, family sees missed doses)
- [ ] Stretch: phone check-up (storage, battery, volume) with auto-fix

### P5 · Deploy
Goal: A finished, live, secure product and a complete hackathon submission.

- [ ] Create the GitHub repo on or after 1 Dec and commit steadily through 1–7 Dec
- [x] Deploy setup in code (D39, 3 Dec): `firebase.json` + `firestore.rules`; Cloudflare Worker `functions/src/worker.ts` + `wrangler.toml` with Firebase ID-token check, CORS and per-user rate limits (checked locally: 401 without a token, CORS only for listed origins); website signs in anonymously, sends the token on every `/api/*` call, optional Google sign-in on the welcome screen and in Settings, Firestore sync in `lib/cloud.ts`
- [x] Create the Firebase project: turn on Google and Anonymous sign-in, create Firestore (asia-southeast1), register a web app and copy its config to `web/.env.local` (`ilmu-b34ed`, 3 Dec)
- [x] Deploy the Worker: `wrangler login`, `wrangler secret put LLM_API_KEY`, set `FIREBASE_PROJECT_ID` and `ALLOWED_ORIGINS` in `wrangler.toml`, `npm run deploy`; put its URL in `VITE_API_BASE` (`https://cucutech-api.angjijin20071008.workers.dev`, 3 Dec)
- [x] `firebase deploy`: live at https://ilmu-b34ed.web.app (3 Dec). Checked in headless Edge: anonymous sign-in, chat answer through the Worker, APK link, Settings "Sign in with Google", no console errors. Firebase's free plan refuses APK files, so the APK is served by the Worker (`functions/public/downloads`, Workers static assets)
- [x] Fix "That didn't work" after Google sign-in: the first `firebase deploy` stopped at the APK error before releasing `firestore.rules`, so Firestore denied the first download; rules released, and a failed download no longer undoes the sign-in (it retries next visit). The error now shows its code in small text (3 Dec)
- [x] Landing page redesign: logo, "CucuTech", one short line, Google's standard white "Sign in with Google" button, small "Continue without signing in" link (still a 64px target); a new Google account goes on to set-up with the name filled in from Google (3 Dec)
- [ ] Try "Sign in with Google" for real on a phone (the popup cannot be tested headless): sign in from Settings, then on a second phone use "I've used this before" and check the profile and reminders arrive
- [ ] Check the live link on grandma's and grandpa's Honor phones: chat, read-aloud and voice input work; Google sign-in works; settings and reminders appear on a second phone
- [ ] Google sign-in for family members (Firebase Auth, production config)
- [ ] Move AI keys behind a server proxy (no keys inside the APK)
- [ ] Review Firestore rules and add needed indexes
- [ ] Website live on Firebase Hosting (the hackathon live link); signed helper APK on the download page
- [ ] Crash reporting (Firebase Crashlytics)
- [ ] README: who it is for, setup, architecture, screenshots
- [x] Prepare 3 demo chat questions with screen photos: stuck step, text too small, parcel scam SMS (`docs/demo/DEMO-QUESTIONS.md`; mock photos rendered by `tools/render-demo-shots.mjs`; all three answered correctly on 28 Nov)
- [x] 30-second demo video (English) of the 3 questions on the live site with real AI answers (`docs/demo/cucutech-demo-30s.mp4`; re-record with `tools/demo-video`: `node record.mjs && node edit.mjs`). Silent: add a voice-over or music
- [x] Combined 52-second demo video (English): title, the 3 website questions, then the CucuHelp app on a real phone pinning a WhatsApp chat (real time, app's own voice), one end card, all in the same look (`docs/demo/cucutech-demo.mp4`; rebuild with `tools/demo-video`: `node combine.mjs`) (28 Nov)
- [ ] Replace the 3 demo mock photos with real Honor screenshots (shot list in `docs/demo/DEMO-QUESTIONS.md`), then re-record the 30-second video
- [ ] Add Honor `testedOn` to `wa-delete-chat` and `bigger-text` after checking them on grandpa's Honor X9d, so the demo answers show "Tested on your phone"
- [x] 2-minute video, website shots: 8 shots from the latest UI in Mandarin, one folder each, with real ILMU answers, ILMU voice in and out, English captions, and a phone-only version for split screens (`docs/demo/shots/`, README there; re-record with `tools/demo-video`: `node shots.mjs [shot]`) (3 Dec)
- [x] 2-minute video, cards: title, problem, split-screen frame, CucuHelp chapter, proof, how it works, end card (`docs/demo/slides/cucutech-video-slides.pptx` + PNGs; `node slides.mjs`) (3 Dec)
- [x] Scam answers always offer "Ask family" and name the scam sign (prompt fix found while recording; only 1 of 6 Mandarin takes offered it before). Re-deploy the Worker (`npm run deploy` in `functions/`) so the live site gets it (3 Dec)
- [ ] 2-minute video: film grandma and grandpa (opening, their own voice asking, proof clips), with permission
- [ ] 2-minute video: record ChatGPT's answer to 「我的手机满了，怎么清理？」 on a phone for the split screen
- [ ] 2-minute video: record the CucuHelp app on an Honor phone
- [ ] 2-minute video: fill in the proof card and the GitHub link on the end card, then re-export the PNGs
- [ ] Fix: in Tamil the guide's "I did it" button label is cut off at phone width (seen in `docs/demo/shots/07-four-languages`)
- [ ] Record the 2-minute demo video, including a split-screen moment: the ChatGPT answer next to the CucuTech step for the same task on Honor
- [ ] Submit by 8 Dec 12pm: live link, repo, video, one line + proof of use

---

## Decisions

| # | Decision | Why |
|---|----------|-----|
| D1 | Android only; support Samsung, Xiaomi, Oppo, Vivo, Honor | iPhone blocks apps from seeing or controlling other apps |
| D2 | Kotlin + Jetpack Compose | Official Android language; best docs for accessibility and overlay work |
| D3 | Firebase (Auth, Firestore, FCM, Storage, Hosting) | Google sign-in, push notifications and Android SDKs in one place |
| D4 | OpenAI or Muse for AI first; consider ILMU later | Prove the help loop works before switching providers |
| D5 | Mandarin, Malay, Tamil (+ English) | Covers most Malaysian users; others later |
| D6 | Read the accessibility tree first, screenshot second | Exact button positions; far more reliable than guessing from pixels |
| D7 | Guide mode by default, Do-it mode with confirmation | Safe for deletes, and the elder learns |
| D8 | Built-in recipes for top tasks + AI fallback | Recipes are reliable for the demo; AI covers the unexpected |
| D9 | Sideloaded APK for now | Play Store restricts accessibility apps; revisit after finals |
| D10 | Privacy work deferred to after finals | User's call; keep the minimum: screen is read only during a help session or a tool the elder started |
| D11 | Daily tools (magnifier, read to me, call family, I pressed wrong, scam check, SOS) live behind the same floating button | Daily use builds the habit, so they remember the button when stuck |
| D12 | Honor (MagicOS) is the first brand to build and test for | Both grandparents use Honor phones |
| D13 | Mandarin is the first language to build and test | Both grandparents speak and read Mandarin; Malay and Tamil follow |
| D14 | Android build: AGP 9.5, Kotlin 2.4, compileSdk 37.2, targetSdk 36, Compose BOM 2026.11 | Latest Compose needs compileSdk 37.1+; targetSdk stays 36 until tested on Android 17 |
| D15 | Listening stops after 12 s; after two misses the elder presses a task instead | Some speech recognisers never time out on silence; an elder must never be left waiting |
| D16 | "Call cucu" phones the first family contact until Firebase exists | Works offline today; the Firestore help request + remote pointer replaces it in P2 Family side |
| D17 | Recipes gained `match` (offline word groups), `done`, `backToFind`, and an `open_settings` step | Recipes work without AI or network; documented in docs/DESIGN.md §6 |
| D18 | The app's on/off switch hides the floating button; the accessibility service stays on. Optional one-time `adb pm grant WRITE_SECURE_SETTINGS` lets the app switch the service itself back on | Apps cannot turn accessibility services on; hiding the button means turning it back on never needs Settings, and the grant recovers from Honor switching the helper off |
| D19 | Read to me sends a screenshot (768 px short side, JPEG, "high" detail) with the screen words; never for screens with a password box or a code | Text alone misses photos, videos and words inside pictures; YouTube/Facebook keep titles only in content descriptions |
| D20 | Spoken requests go through an AI "understand" step; below 0.85 confidence the task is read back ("你是想：……，对吗？") and needs Yes; below 0.4 the elder is asked to say it again. Built-in recipe word matches skip the check | Malaysian elders mix English app words into Mandarin and recognizers garble them; one Yes/No costs less than acting on a wrong guess |
| D21 | The understand step also sorts each request into task / question / web_search. Searching inside an app happens only when the thing lives in that app (a video in YouTube, a chat in WhatsApp) | "搜一下" alone cannot decide it ("在 YouTube 搜周杰伦" is an app search); the AI sees the whole sentence. Answers stay short and spoken; anything time- or place-dependent goes to Google instead of being guessed |
| D22 | Grab moves from the denylist to a "money-careful" tier: helped normally, blocked only on PIN/password/OTP screens. In every app, a button that books, orders or pays needs a Yes card and the elder's own press (no Do-it) | Grab is mainly rides, food and maps, which elders need; blocking the whole app for GrabPay refused harmless requests. The money risk sits in the pay step and the PIN screen, so the guards go there |
| D23 | The floating button opens only Close + Help me. Read the screen, scam check, call family and I pressed wrong are started by what the elder says (AI kinds, plus a no-AI word check for clear phrases). 12 s of silence after Help me reads the screen | Fewer choices for an 80-year-old; the tiles mapped poorly to real requests ("告诉我这一面在说什么" needs the picture, not just text) and "I pressed wrong" was never used. Silence usually means "what is this?" |
| D24 | The website is the main product: brand-specific interactive guides + an AI chat. The Android helper app becomes an optional, sideloaded add-on | The helper needs accessibility, overlay and call permissions that the Play Store restricts and that make users wary of installing it. A website needs no install, works on any phone and is the live link judges can open |
| D25 | Sign-up asks the phone brand (required) and model (optional); guides show that brand's steps and screenshots, falling back to generic Android | Settings menus and labels differ by brand (D12); the brand alone picks the right variant for most guides, and many elders do not know their model |
| D26 | Any guide step can be quoted into the AI chat ("Ask about this step"); the AI gets the guide, the quoted step, the user's brand/model and language | An elder stuck on one step struggles to describe where they are; quoting the step does it for them |
| D27 | AI calls from the website go through a server function; the browser never holds the key | Hard rule 2: anything in a web bundle is public |
| D28 | The chat is grounded: it answers from the quoted step, tested guides and brand facts first, says which source it used, and labels anything else "Not tested on your phone yet" | The difference from asking ChatGPT directly must be real and visible: general AI guesses brand menu paths; ours are checked on the real phone, and we prove it with an accuracy test (P3) |
| D29 | Build the website on localhost first: profile and progress in the browser (`lib/store.ts`), chat server mounted inside the Vite dev server (`functions/src/devMiddleware.ts`) | One `npm run dev` runs everything with no Firebase project yet; `handleChat` is platform-free so the same code deploys later, and `store.ts` is the only file to swap for Firestore |
| D30 | Website look: plain CSS with design tokens (no Tailwind/shadcn), Lucide icons, self-hosted Atkinson Hyperlegible Next; text sizes 24 / 26 / 30px (was 26 / 30 / 34) | The old UI read as oversized and disjointed; hierarchy now comes from weight, colour and spacing within the ≥ 24px / ≥ 64px rule. A CSS framework would be churn for ~300 lines of CSS; the font is designed for low-vision readers and works offline |
| D31 | "My day" shows one day at a time with big Day before / Next day buttons, not a month grid; reminders are medicine / appointment / exercise / other, repeating daily, on some weekdays, or once; appointments ring an hour early | A month grid has tiny cells and needs swiping or small arrows; an 80-year-old needs "what do I do today" and "when is my next doctor visit". The hour lets them get ready and travel |
| D32 | The website reminds only while it is open; real alarms (locked phone, app closed) are the helper app's job (`AlarmManager.setAlarmClock` + notification + voice + lock-screen card) | Browsers cannot ring reliably without a service worker and push, and Chrome on Android blocks page notifications without one; the app already lives on the phone and Honor treats alarm-clock alarms as user alarms |
| D33 | Closing adverts: the screen tree first, the AI's screenshot guess only as a fallback and only after `AdCloser.checkPoint`; tap exactly on the ✕ (never a clickable parent) and press Back if a store or browser opens | The ✕'s clickable parent is often the advert itself; vision models are imprecise with coordinates, so the guess is fenced and the result checked. Back undoes a mis-press safely |
| D34 | Skills are learned by watching the elder (or family beside them) do the task once in the real app or website, and saved only on the phone. Typed answers never reach the AI: the planner sees "(filled in)", form matching sends box labels only | Elders repeat the same forms (hospital bookings) with the same answers. Recording on the phone keeps IC numbers private, works without AI, and the elder already knows the steps once family has shown them |
| D35 | Repeating a skill, CucuTech presses and writes for them, but what changes (date, time, reason) is asked each time and the button that sends the form is always the elder's own press, after checking | A wrong date or a form sent by mistake books a real appointment; the elder stays in charge of the choices that matter (like D22 for money) |
| D36 | The app's first card is "What do you want to do?" (speak or type), above the Help button switch; it replaces "Help me now" | Requested entry point; one way in for every request, and family can type a request for the elder |
| D37 | When there is no real screenshot, chat steps show a phone screen drawn from templates (layout × brand look × model frame), filled in by the AI, never an AI-generated image | Image models invent buttons and garble Chinese/Tamil text, take 10–30 s and cost per image, and cannot be checked; a template drawing has real ≥ 24px text, appears instantly, and every field (layout, labels, target) is validated before it is shown |
| D38 | Use ILMU (YTL AI Labs) for AI and voice, replacing OpenAI: `ilmu-v3.1` for the chat and planner, `ilmu-tts-v2.1` read-aloud and `ilmu-asr-v4.2` voice input for Mandarin, Malay and English (website via `/api/tts` + `/api/stt`, helper app via `CloudSpeaker` / `CloudSpeechToText`). Tamil and any failure use the device's own voice (`SPEECH_LANGS`) | Free for the hackathon and OpenAI-compatible (`https://api.ilmu.ai/v1`), so only settings changed. Tested 1 Dec on the real `/api/chat` (8 elder questions × 3 rounds): ilmu-v3.1 gave valid JSON 23/23, median 2.1 s vs gpt-4o-mini 3.6 s, and better Malay/Tamil steps (gpt-4o-mini sent "send a photo" to the flashlight); glm-5.3 broke JSON in 7 of 23. ILMU speech round-tripped Malay and Mandarin exactly in < 1 s; a Tamil round trip came back as Malay, so Tamil waits for a native-speaker check |
| D39 | Publish on Firebase's free Spark plan: Hosting for the site, Auth (anonymous for every visitor, Google optional) and Firestore (one `users/{uid}` document: profile, progress, reminders, written only for Google users). The AI server (`/api/chat`, `/api/tts`, `/api/stt`) runs as a Cloudflare Worker (`functions/src/worker.ts`) that checks the Firebase ID token and allows only the site's origins; localStorage stays the working copy and `lib/cloud.ts` syncs it | No billing card needed (Cloud Functions require Blaze). The Worker runs the same platform-free handlers as the dev server, near Malaysia, 100k requests/day free. Anonymous accounts let the server refuse callers without a token while elders never see a login; Google sign-in is only for keeping data across phones |
| D40 | Website home page is layout A "One big button": a round "Press and speak" button, then Type and Photo side by side, then My day and All guides at the bottom. Speaking, typing or picking a photo opens the chat on its own page (`#/chat`) with that input; the guide list is its own page (`#/guides`); the CucuHelp app card moved to Settings; the "My day" strip was dropped (due reminders still pop up on every page) | The old home showed 9 things to tap before she had asked anything. A has 5, needs no scrolling, and follows "one button, voice first" most directly. Picked 3 Dec from 5 mock-ups (`tools/home-picker`); Photo sits next to Type because both are other ways to ask, and the password warning shows beside the chosen photo, not on home |
| D41 | Home page v2, replacing D40's layout (chat page, guides page and photo flow stay): logo + greeting with a My day tile beside them (shows the next thing today); an ask box (one white card: round "Press and speak" button, then Type and Photo); the CucuHelp app card ("Let your phone teach you", Download, See how it works) on the home page; Guides and Settings as two buttons at the bottom. One green colour family on cream; orange only for the "tap here" ring. Settings keeps the smaller app card too | Seen on the builder's phone (Brave, 412 × 705 of page): Type / Photo looked like the My day / Guides menu buttons, the bottom row was cut off, and the helper app was hidden in Settings. The ask box groups the three ways to ask so they no longer look like menu buttons; the whole box fits on the first screen and the app card starts right under it. Mixed from 3 mock-ups in `tools/home-picker`, then made calmer (one colour family, more space) on request |

## Open questions

| # | Question | Why it matters | Answer |
|---|----------|----------------|--------|
| Q1 | Grandma's and grandpa's phone brand, model and Android version? | Sets minSdk, screenshot support (Android 11+), brand setup steps | Grandma: Honor 200, grandpa: Honor X9d. Android version _pending_ (likely 14+) |
| Q2 | Which language does each prefer to hear, and can they read it? | Decides voice vs text balance and which language to test first | Both Mandarin, both can read it (grandma needs big text, grandpa medium-big). WhatsApp is set to English. |
| Q3 | Muse API: endpoint, OpenAI-compatible, image input, language quality? | Decides whether Muse can drive the planner or only text tasks | _pending_ |
| Q4 | Will judges accept an APK + web dashboard as the "live link"? | The core product is an Android app | Mostly settled by D24: the website is the live link; the APK is an optional extra |
| Q5 | Is there an ILMU model API we could use for the AI part later? | Using YTL's own model may impress YTL judges | Yes: `https://api.ilmu.ai/v1` (OpenAI-compatible; also an Anthropic-style `/anthropic`). Chat (ilmu-v3.1, ilmu-glm-5.3, ilmu-mini-v3.3, ilmu-vision-v1.3), speech (ilmu-tts-v2.1, ilmu-asr-v4.2) and embeddings. Now used for everything (D38) |
| Q6 | Does code written before 1 Dec count, or must the build happen in 1–7 Dec? | Commits must be dated 1–7 Dec; a large first commit may look pre-built | _ask on Discord_ |
| Q7 | Will grandma and grandpa read the guide on the same phone they are fixing, or on a second screen (tablet, laptop, a family member's phone)? | On the same phone they switch between the browser and the app at every step; this decides the layout, "open the app" buttons and how much the guide relies on voice | _pending: try both with them_ |
| Q8 | Who creates the account, the elder or family for them? Which login suits an 80-year-old (Google, phone number, a sign-in link family sends)? | 80+ users may not manage passwords; Firebase phone sign-in has a low daily SMS limit on the free plan | Website (3 Dec, D39): no login needed to use it (a hidden anonymous Firebase account); "Sign in with Google" is optional, on the welcome screen and in Settings, and family can do it for the elder. Elder login for the helper app still open |
| Q9 | Where does the AI proxy run: Firebase Cloud Functions (needs the Blaze plan and a billing card) or a free host such as Cloudflare Workers or Vercel? | The key must stay on a server (D27) | Cloudflare Workers, free plan, no card (3 Dec, D39) |

