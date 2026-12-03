// Generated from PLAN.md by tools/build-tracker.mjs. Do not edit by hand.
window.TRACKER = {
  "title": "CucuTech — Project Plan & Tracker",
  "generatedAt": "2026-12-03T05:07:36.720Z",
  "overall": {
    "total": 201,
    "done": 84,
    "percent": 42,
    "phasesDone": 0,
    "phasesTotal": 5,
    "currentPhase": "P1"
  },
  "phases": [
    {
      "id": "P1",
      "name": "Ideas & brainstorming",
      "goal": "Know exactly who we help, what they struggle with, and how the system works before building.",
      "tasks": [
        {
          "done": true,
          "text": "Pick the real users and the problem (grandparents, everyday phone tasks)",
          "group": "Done in planning"
        },
        {
          "done": true,
          "text": "Choose the stack (Kotlin Android app, Firebase, OpenAI / Muse first)",
          "group": "Done in planning"
        },
        {
          "done": true,
          "text": "Write CLAUDE.md, PLAN.md, docs/IDEAS.md and docs/DESIGN.md",
          "group": "Done in planning"
        },
        {
          "done": true,
          "text": "Set up the auto-updating tracker dashboard",
          "group": "Done in planning"
        },
        {
          "done": true,
          "text": "Pivot: a website with brand-specific interactive guides + AI chat is the main product; the accessibility helper app becomes an optional add-on (28 Nov, D24)",
          "group": "Done in planning"
        },
        {
          "done": false,
          "text": "Register for the hackathon with student email (by 25 Nov)",
          "group": "Before building"
        },
        {
          "done": false,
          "text": "Log every phone request from grandma and grandpa for a week (docs/OBSERVATION-LOG.md)",
          "group": "Before building"
        },
        {
          "done": true,
          "text": "Note each grandparent's phone brand and model (Honor 200, Honor X9d)",
          "group": "Before building"
        },
        {
          "done": false,
          "text": "Check the Android / MagicOS version on both phones (Settings → About phone)",
          "group": "Before building"
        },
        {
          "done": true,
          "text": "Note which language each prefers to hear, and whether they can read it (Mandarin, both read it)",
          "group": "Before building"
        },
        {
          "done": true,
          "text": "Brainstorm daily tools elders always need (magnifier, read to me, call family…)",
          "group": "Before building"
        },
        {
          "done": false,
          "text": "Pick the first 5 recipes from the observation log",
          "group": "Before building"
        },
        {
          "done": false,
          "text": "Sketch the elder screens on paper and show them to grandma and grandpa",
          "group": "Before building"
        },
        {
          "done": false,
          "text": "Confirm the Muse API details: endpoint, OpenAI-compatible or not, image input, Chinese/Malay/Tamil quality",
          "group": "Before building"
        },
        {
          "done": false,
          "text": "Install Android Studio, create an emulator, enable USB debugging on a test phone",
          "group": "Before building"
        },
        {
          "done": true,
          "text": "Create the Firebase project (free Spark plan): `ilmu-b34ed` (3 Dec)",
          "group": "Before building"
        }
      ],
      "total": 16,
      "done": 9,
      "percent": 56,
      "status": "in-progress"
    },
    {
      "id": "P2",
      "name": "Basic prototype",
      "goal": "A website that covers every main function end to end (sign-up with phone brand, interactive guides, step-quote AI chat), good enough for grandma and grandpa to try. The Android helper app stays an optional add-on.",
      "tasks": [
        {
          "done": true,
          "text": "Web project skeleton: React + Vite + TypeScript, mobile-first elder theme (text ≥ 24px, buttons ≥ 64px), strings in zh/ms/ta/en (`web/`, 28 Nov)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Sign-up flow, one question per screen: language → name → brand (required, tiles) → model (optional, suggestions) → text size; profile kept in the browser for now (`lib/store.ts`)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Accounts with Firebase Auth instead of the browser-only profile (needs the Firebase project and Q8)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Prefill brand and model from the browser (built in `lib/brands.ts`; the Settings page shows the detected code) — check on Honor 200 / X9d and record their model codes `[verify]`",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Settings page: change name, language, text size, brand, model, read-aloud on/off",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "More than one phone per account (grandma's and grandpa's)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Guide format (JSON): steps with per-brand overrides, a screenshot and a highlight box per step, generic Android fallback (docs/DESIGN.md §16)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Home = the AI chat, ready to type or speak (it also finds the right guide); guide list collapsed behind one button; phone brand/model only in Settings. The conversation is kept when opening a guide and coming back (28 Nov: search bar and \"Ask AI\" button removed, they duplicated the chat)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Interactive guide player: one step per screen, highlight drawn on the screenshot, read aloud, Back / \"I did it\", progress bar, warning card, \"Well done\" screen",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Port the 6 helper-app recipes to website guides, with Honor / Samsung / Xiaomi variants for the Settings guides (all labels marked `verify`)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Drawn step pictures for all 6 guides (33 SVGs from `web/scripts/guide-art.mjs`, made-up contacts, Honor / Samsung / Xiaomi variants where labels differ) with the highlight boxes set; a real screenshot in the same folder replaces the drawing automatically",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Take real Honor screenshots for each guide step (`web/public/guides/img/honor/<guide>/<step>.png`, blur contacts) and circle the buttons with the dev highlight tool",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Check every guide on grandma's and grandpa's Honor phones, then add `testedOn` entries (turns on the \"Tested on Honor ✓\" badge)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "AI chat panel on every guide: ask by typing or voice, answers read aloud",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Quote a step: \"Ask about this step\" and \"My phone looks different\" attach the step to the chat question",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "AI chat server with the chat contract, validation and safety checks, running inside the Vite dev server on localhost; the key stays in `functions/.env.local` (D27)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Deploy the chat server (Cloud Function or free host, Q9) with Firebase ID-token check (Cloudflare Worker `cucutech-api`, 3 Dec, D39)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Grounded chat answers: quoted step (+ the step before it) → matching guides → verified brand facts → general, with the source shown; \"Not tested on your phone yet\" label on general answers (D28)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Brand facts file for Honor (MagicOS): check the 5 Settings paths in `guides/brands/honor.json` on grandma's and grandpa's phones and set `verified: true`",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Multi-step AI answers shown as step cards (one step at a time), not as a paragraph",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "\"Tested on <brand> ✓\" badge on guides (from `testedOn`)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Turn a solved chat into a draft guide (marked untested until checked on a real phone)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Send a photo/screenshot of your own screen to the chat (shrunk to 1280 px, warning about codes; sent inline in local mode)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Drawn phone screens in chat answers: the AI describes each step's screen (layout + labels + target), the site draws it in the user's brand look and model frame with the button circled; 5 layouts, 4 brand looks (MagicOS, One UI, HyperOS, generic), validated before drawing, dropped below 0.6 confidence; dev preview at `#/mock` (docs/DESIGN.md §17.1, D37, 1 Dec)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Check the MagicOS drawn look against grandpa's Honor X9d and grandma's Honor 200 (colours, title style, icon style, cutout, gesture bar or 3 buttons) and fix `styles.css` / `mockPhones.ts` `[verify]` values",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Try drawn screens with grandma and grandpa: do they find the circled button on their real phone from the drawing?",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Circle the button on the user's own screen photo: the AI returns a `highlight` box for the photo, checked before the ring is drawn",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Drawn screens for guide steps that have no screenshot yet (guide JSON `screen` with labels in all four languages)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "\"Ask cucu\" from a stuck step: send the step + question to family (Firestore help request); the button shows a \"not connected yet\" note for now",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Save progress: reopen a guide at the last step (\"Carry on?\"); record which steps people got stuck on (browser only for now)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Installable PWA: manifest + icon done; add a service worker and test \"Add to home screen\" in Chrome on Honor 200 and Honor X9d",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Website visual redesign: token-based design system in `styles.css` (cream + forest green, one shadow family, 1.5px borders), Atkinson Hyperlegible Next font, Lucide icons instead of emoji; home = composer card + collapsible guide list + app promo card (side column on wide screens); guide player with screenshot beside the text on wide screens and a frosted bottom bar; chat opens as a side panel on desktop; default text 26px (was 30px), still ≥ 24px and ≥ 64px targets (D30, 28 Nov)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Home page: removed the greeting / \"Your phone\" pill; guide list starts collapsed on every screen size (28 Nov)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Helper app matches the website: shared tokens in `android/.../ui/Cucu.kt` (cream, forest green, white cards, website button variants), Atkinson Hyperlegible Next font, website icon as launcher icon; overlay bubble and step card green, highlight ring in the site's orange (28 Nov)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Check the restyled helper overlay on a real phone: floating button, step card, highlight ring, menu (vivo/Honor; switch the helper on by hand in Accessibility settings)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Show the redesigned site to grandma and grandpa: is 26px (\"Bigger\") still comfortable, are the Speak / Add picture buttons clear with icons",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Test the whole site on a real phone over Wi-Fi (`http://<PC IP>:5173`): layout at phone width, read-aloud voice in Mandarin; voice input needs https or localhost",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "\"My day\" page (`#/calendar`): one day at a time with Day before / Next day, medicine / appointment / exercise / other reminders (every day, some weekdays, or one date), \"I did it\" ticks, \"Read my day to me\", appointments coming up; step-by-step add/change editor with voice and suggestions; delete asks first (docs/DESIGN.md §18, 29 Nov)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "\"My day\" strip on the home page (next thing to do today) and a due-reminder card on every page while the site is open, read aloud, with \"I did it\" / \"Remind me in 10 minutes\" (checked at phone width in English and Tamil, 29 Nov)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Sync reminders between the website and the helper app (Firestore `users/{uid}/reminders`, needs Accounts); family can add reminders for the elder from their own phone",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Try \"My day\" with grandma and grandpa: add their real medicine times together; is one day at a time clear, do they notice the pop-up, does read-aloud start in Mandarin",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Switch AI to ILMU `ilmu-v3.1` (website chat and helper app; OpenAI lines kept commented out in the key files) after a side-by-side test against gpt-4o-mini (D38, 2 Dec)",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "ILMU voice on the website: read-aloud from `/api/tts` (cached, next guide step fetched ahead), voice input recorded in the browser and sent as WAV to `/api/stt` (stops after 2 s of quiet, 12 s max), device voice for Tamil or on any failure. Checked in headless Edge with a fake microphone (2 Dec)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Test ILMU voice on grandma's and grandpa's Honor phones over Wi-Fi: is the voice clear and slow enough, does read-aloud start without a tap, does voice input stop at the right moment",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Tamil (later, parked 2 Dec): have a Tamil speaker check ILMU read-aloud and voice input; if good, add `ta` to `SPEECH_LANGS` in both key files. Until then Tamil uses the device voice",
          "group": "Website (main product)"
        },
        {
          "done": true,
          "text": "Move `/api/tts` and `/api/stt` to the deployed chat server with the chat (Q9) (3 Dec; TTS checked with a real token)",
          "group": "Website (main product)"
        },
        {
          "done": false,
          "text": "Spike: accessibility service dumps the WhatsApp screen tree as JSON on a real phone",
          "group": "Spikes (prove the risky parts first)"
        },
        {
          "done": false,
          "text": "Spike: overlay draws a highlight exactly on a button over WhatsApp",
          "group": "Spikes (prove the risky parts first)"
        },
        {
          "done": false,
          "text": "Spike: app performs a tap and a long-press on a node in another app",
          "group": "Spikes (prove the risky parts first)"
        },
        {
          "done": false,
          "text": "Spike: speech-to-text in Mandarin, Malay and Tamil (cloud vs on-device)",
          "group": "Spikes (prove the risky parts first)"
        },
        {
          "done": false,
          "text": "Spike: text-to-speech in Mandarin, Malay and Tamil on Samsung and Xiaomi",
          "group": "Spikes (prove the risky parts first)"
        },
        {
          "done": false,
          "text": "Spike: LLM picks the right node from the screen tree for 5 test goals",
          "group": "Spikes (prove the risky parts first)"
        },
        {
          "done": false,
          "text": "Spike: on Honor (MagicOS), enable the service via restricted settings and confirm it survives a reboot and a night of standby",
          "group": "Spikes (prove the risky parts first)"
        },
        {
          "done": false,
          "text": "Spike: screen zoom via MagnificationController on Honor",
          "group": "Spikes (prove the risky parts first)"
        },
        {
          "done": true,
          "text": "Android project skeleton (Kotlin, Jetpack Compose, minSdk 26)",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": true,
          "text": "Setup wizard: language, accessibility on, restricted-settings help, battery and autostart per brand",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": true,
          "text": "Floating help button over every app",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": true,
          "text": "Home screen after setup: Help button on/off switch, \"Help me now\", call family, \"What you asked before\" with \"Do it again\"; setup moved behind \"Family settings\"",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": false,
          "text": "Test the home screen on Honor: on/off switch, \"Do it again\" for a recipe and an AI request, the `WRITE_SECURE_SETTINGS` grant",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": false,
          "text": "Voice question capture and transcription (built with Android SpeechRecognizer + 12 s limit + press-a-task fallback; needs a real-voice test)",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": true,
          "text": "ILMU voice in the helper app: `CloudSpeaker` (cached MP3s, phone voice as backup) and `CloudSpeechToText` (records 16 kHz, stops after 2 s of quiet or 9 s, phone recognizer for Tamil, no permission or a muted mic); `RecordingTest` covers when recording stops (2 Dec)",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": false,
          "text": "Test the helper app's ILMU voice on Honor: voice plays over WhatsApp, the microphone records while the overlay is over another app `[verify]`, and the planner still picks the right buttons with ilmu-v3.1",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": true,
          "text": "Help-session engine: read screen, decide step, show and speak, verify",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": true,
          "text": "Recipe engine and the first 5 built-in recipes",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": false,
          "text": "Check every `\"verify\": true` value in the 5 recipes on Honor (WhatsApp/Facebook view IDs and labels, Honor Settings labels)",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": false,
          "text": "AI planner fallback with the JSON contract and validation (built; test with a real API key)",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": true,
          "text": "Guide mode overlay: circle, hand animation, instruction card, say-again button",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": false,
          "text": "Do-it mode with a big confirmation for anything that deletes (Do-it tested on emulator; test the delete confirmation on WhatsApp)",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": true,
          "text": "Safety denylist: banking, payments, passwords, OTP",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": false,
          "text": "\"Call cucu\" escalation with a push notification to family (phone call works now; push needs Firebase)",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": false,
          "text": "Translate Malay and Tamil strings with a native speaker (all marked `<!-- check -->`)",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": true,
          "text": "\"My day\" in the app: same reminders as the website, real phone alarms (`setAlarmClock`, re-booked after reboot/time change/update), notification with Done / Later, spoken out loud, big full-screen card over the lock screen; home screen shows the next thing today (29 Nov, `reminder/`, `ui/CalendarScreen.kt`, unit tests in `ReminderScheduleTest`)",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": false,
          "text": "Test reminders on Honor: alarm rings on time with the screen locked and after a night of standby, the full-screen card opens (Android 14+ may only show a banner for a sideloaded app `[verify]`), voice speaks, Done / Later work, alarms survive a reboot",
          "group": "Helper app (optional add-on, sideloaded)"
        },
        {
          "done": true,
          "text": "Home screen \"What do you want to do?\" card above the Help button switch: tap and speak, or type; goes to the helper like Help me (replaces \"Help me now\", D36)",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": true,
          "text": "Learn a task by watching: slim watching bar, records presses and what is written in each box, \"Say it, I'll write it\", \"What do I press?\" (one AI step), review card with masked IC, saved on the phone only (29 Nov, `skill/LearnSession`, `SkillRecorder`, DESIGN.md §20, D34)",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": true,
          "text": "Offer to learn bookings and forms that have no skill yet (\"I can learn this with you…\"); \"学一下\" / \"remember how I do this\" starts learning directly",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": true,
          "text": "Repeat a skill: \"Do it for me\" or \"Show me how\", remembered answers written in, dates/times/reasons asked each time, the elder presses Submit themselves, scroll to find, \"learn it again\" when the page changed (`skill/SkillSession`, D35)",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": true,
          "text": "\"Things I learned\" on the home screen with \"Do it for me\"; \"My details\" and \"Things CucuTech learned\" (Forget) in Family settings",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": true,
          "text": "\"Fill this form for me\": empty boxes matched to My details and answers from learned forms; the AI sees box labels only, never the answers (`SkillSession.fillForm`)",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": true,
          "text": "Shared step toolkit moved from HelpSession to `session/GuidedTask.kt` (no behaviour change); unit tests in `SkillTest` (20 tests: labels, recorder, matching, privacy)",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": false,
          "text": "Test learning on Honor with grandpa: book a Gleneagles appointment in Chrome; check text-changed events, labels above boxes, `ACTION_SET_TEXT` on web boxes, the date picker and Submit `[verify]`",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": false,
          "text": "Repeat the Gleneagles skill with grandpa a few days later (\"Do it for me\" and \"Show me how\"); note every step that was not found",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": false,
          "text": "Try \"Fill this form for me\" on another clinic's form (KPJ or Klinik Kesihatan) with My details filled in",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": false,
          "text": "Record Honor's browser package name and address-bar view ID (`skill/Browsers.kt` `[verify]`)",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": false,
          "text": "Next on the same engine: booked appointment → \"Add to My day?\"; same Grab ride / food order as last time; \"You can do it yourself now\" after three Show-me runs",
          "group": "Learn once, do it again (skills)"
        },
        {
          "done": true,
          "text": "Floating button opens one row: Close + Help me, over a light see-through dim; tapping outside closes (replaced the 6-tile sheet, 27 Nov)",
          "group": "Daily tools"
        },
        {
          "done": true,
          "text": "Drag the floating button to a bin at the bottom of the screen to hide it (like YouTube's mini-player): the bin appears while dragging, grows and turns red with a small buzz when the button is over it, hides the button (same switch as the app's Help button card) and says how to bring it back; the helper stays on (29 Nov, `overlay/BinTarget.kt`, `BinTargetTest`)",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Try the bin with grandpa on his Honor: does he hide the button by accident when moving it near the bottom, and can he bring it back from the app",
          "group": "Daily tools"
        },
        {
          "done": true,
          "text": "Start any tool by voice after Help me: read the screen (answers their question about words or pictures), scam check, call family by name, I pressed wrong; 12 s of silence reads the screen",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Magnifier: camera zoom slider, light, freeze frame, high contrast",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Screen zoom: enlarge any part of the screen with a big draggable lens",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Read to me: read on-screen text aloud in Mandarin, translating English/Malay",
          "group": "Daily tools"
        },
        {
          "done": true,
          "text": "Read to me understands pictures and videos: screenshot + screen words (incl. content descriptions) to the AI; lists described item by item (tested on Vivo with YouTube results, 23 Nov)",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Read to me: test on Honor with a WhatsApp photo, a Facebook post and a playing video",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Read to me: follow-up question by voice (\"这是谁？\", \"他说什么？\") about the same screenshot",
          "group": "Daily tools"
        },
        {
          "done": true,
          "text": "Overlay panels fit in landscape: Close/Stop always visible, long text starts at the top",
          "group": "Daily tools"
        },
        {
          "done": true,
          "text": "Instruction card never covers the target: placed by measured height (top or bottom, roomier side), compact card when neither fits, swipe card at the bottom, hand never drawn under the card (CardPlacement + unit tests, 28 Nov)",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Re-test card placement on Honor: Grab home scroll step, a target in the middle of the screen, a WhatsApp long-press step",
          "group": "Daily tools"
        },
        {
          "done": true,
          "text": "AI prompts get today's date so searches use the right year (it searched \"2023年农历初一和十五\" on 28 Nov 2026); lunar/festival dates go to web search",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Read to me (camera): read paper text (medicine box, letter) with OCR",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Call family: big photo tiles for normal call and WhatsApp video call",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "I pressed wrong: close pop-ups and go back to a safe screen, calmly",
          "group": "Daily tools"
        },
        {
          "done": true,
          "text": "Close an advert by voice (\"把广告关掉\", \"叉叉按不到\", \"tutup iklan\"): finds the tiny ✕ / Skip in the screen tree, waits out \"Skip in 5\", falls back to a screenshot + AI guess that is checked before tapping, presses exactly there (or circles it when Do-it is off), and presses Back if the advert opened a store or browser (docs/DESIGN.md §19, unit tests in `AdCloserTest`, 29 Nov)",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Test closing adverts on Honor: an in-app banner/interstitial ad, a full-screen game ad, a Chinese app's \"跳过 3\" splash, YouTube \"Skip ad\"; record real ✕ view IDs and the Honor App Market / browser package names `[verify]`",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Is this a scam?: check the on-screen message for Malaysian scam signs",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "SOS: location + push to all family, then call (3-second cancel)",
          "group": "Daily tools"
        },
        {
          "done": false,
          "text": "Family mode in the same app: link an elder by QR code or 6-digit code",
          "group": "Family side"
        },
        {
          "done": false,
          "text": "Teach-once recorder: family records steps once, saved as a recipe (with optional voice). The recorder exists (`skill/SkillRecorder`, §20); still needs Family mode and Firestore sync to send the skill to grandma's phone",
          "group": "Family side"
        },
        {
          "done": false,
          "text": "Remote pointer: family taps on the elder's screen snapshot, a pointer appears on the elder's phone",
          "group": "Family side"
        },
        {
          "done": false,
          "text": "Family view on the website: linked elders, guides they opened, steps they got stuck on, their chat questions",
          "group": "Family side"
        },
        {
          "done": false,
          "text": "Family view on the website: answer open help requests (and remote pointer for helper-app users)",
          "group": "Family side"
        },
        {
          "done": false,
          "text": "Family view on the website: guide and recipe library viewer",
          "group": "Family side"
        },
        {
          "done": false,
          "text": "Family mode: manage the elder's Call-family contacts",
          "group": "Family side"
        },
        {
          "done": false,
          "text": "Firestore security rules (family members only)",
          "group": "Family side"
        },
        {
          "done": false,
          "text": "Session logging to Firestore",
          "group": "Family side"
        },
        {
          "done": true,
          "text": "\"Download the CucuHelp app\" button on the website home (serves `public/downloads/cucuhelp.apk`, copied from the Android build by `npm run copy-apk`); the card now has Explore (left) + Download, no long text (2 Dec)",
          "group": "Family side"
        },
        {
          "done": true,
          "text": "CucuHelp app tour `#/helper` (open without sign-up): 10 features shown screen by screen on drawn, animated phones (auto-play while on screen, Pause / Next screen, still under reduced motion), 3 example stories (delete an old chat, re-book the hospital with a learned skill, a Pos Laju scam SMS), 7 setup steps incl. Honor \"Allow restricted settings\" and App launch, and every permission with why / what it never does + safety rules + why it isn't on the Play Store. All 4 languages (`i18n/helperStrings.ts`); checked at 360/390/1280 px in en/zh/ms/ta with no sideways scroll (2 Dec)",
          "group": "Family side"
        },
        {
          "done": false,
          "text": "Check the CucuHelp tour's Malay and Tamil text with native speakers, and that the drawn screens still match the app after UI changes",
          "group": "Family side"
        }
      ],
      "total": 118,
      "done": 53,
      "percent": 45,
      "status": "in-progress"
    },
    {
      "id": "P3",
      "name": "Interview",
      "goal": "Grandma and grandpa use the prototype for real, and we learn exactly where it fails them.",
      "tasks": [
        {
          "done": false,
          "text": "Set up the CucuTech website (home-screen icon, account with their brand) on grandma's and grandpa's phones; helper app only if they want it",
          "group": null
        },
        {
          "done": false,
          "text": "Write the test script: 5 tasks, I do not help unless they are stuck for 2 minutes",
          "group": null
        },
        {
          "done": false,
          "text": "Test session with grandma: video (with permission), notes on every hesitation",
          "group": null
        },
        {
          "done": false,
          "text": "Test session with grandpa: same script",
          "group": null
        },
        {
          "done": false,
          "text": "Let them use it freely for 3+ days, then read the session logs",
          "group": null
        },
        {
          "done": false,
          "text": "Try it with 2–3 other elders, including a Malay speaker and a Tamil speaker",
          "group": null
        },
        {
          "done": false,
          "text": "Accuracy test vs asking ChatGPT and Gemini directly: the first 5 tasks in Mandarin, checked step by step on the real Honor X9d; table goes in the README (docs/IDEAS.md §3)",
          "group": null
        },
        {
          "done": false,
          "text": "With grandma and grandpa: one task with ChatGPT, a matched task with CucuTech; record finished?, time, times they asked me",
          "group": null
        },
        {
          "done": false,
          "text": "Write findings into docs/INTERVIEWS.md and rank the issues",
          "group": null
        },
        {
          "done": false,
          "text": "Collect proof of use: screenshots, a quote, a photo",
          "group": null
        }
      ],
      "total": 10,
      "done": 0,
      "percent": 0,
      "status": "not-started"
    },
    {
      "id": "P4",
      "name": "Fine-tune",
      "goal": "Fix what the interviews found, and make it work on every major brand.",
      "tasks": [
        {
          "done": false,
          "text": "Fix the top-ranked issues from the interviews",
          "group": null
        },
        {
          "done": false,
          "text": "Tune AI prompts using the real failure cases",
          "group": null
        },
        {
          "done": true,
          "text": "Planner stops looping: fixed finish line (`done_when`), screen-changed notes in history, repeat guard that asks the elder \"Is this what you wanted?\" (found 23 Nov: YouTube play/pause loop, Facebook \"Not interested\" repeat)",
          "group": null
        },
        {
          "done": true,
          "text": "Planner searches for specific content: tap search, type the elder's words, press Enter (`submit`) instead of picking a loosely related feed item (found 23 Nov: \"我想看AI短剧\")",
          "group": null
        },
        {
          "done": true,
          "text": "Recipe steps advance when the step's expected result appears on screen, not only on a click event (found 27 Nov with grandpa: WhatsApp chat long-pressed and selected, but no long-click event arrived, so \"delete chat\" stuck on step 1)",
          "group": null
        },
        {
          "done": false,
          "text": "Re-test \"delete old chat\" with grandpa on his Honor: card moves to \"tap the bin\" after the long press; check whether the selected row reports `isSelected` (confirm card names the chat)",
          "group": null
        },
        {
          "done": true,
          "text": "Understand garbled speech: recognizer returns 5 guesses (+ app-name biasing on Android 13+); AI rewrites them into a clear task and reads it back for Yes/No when unsure (found 27 Nov: grandpa's \"WhatsApp…contact…放在上面\" was heard as \"娃娃在里面的饭店…\" and the planner went looking for stickers)",
          "group": null
        },
        {
          "done": true,
          "text": "Route requests by kind: phone task → recipe/planner; general question → AI answers out loud (+ \"See more online\"); fresh or local info (news, weather, places, prices) → Google search, then offer to read the results. Offline keyword backup (搜一下, 找一找, cari, search) when the AI is unreachable (found 27 Nov: \"help me search info about AI\" searched inside whatever app was open)",
          "group": null
        },
        {
          "done": false,
          "text": "Try questions and searches with grandpa: is the spoken answer short and clear enough, and does Google open on his Honor (Google app or browser)?",
          "group": null
        },
        {
          "done": true,
          "text": "Grab is helped, not refused: moved from the denylist to \"money-careful\" (PIN/password/OTP screens blocked; Book/Pay/Order/Top up needs Yes and the elder's own press, never Do-it) (found 27 Nov: \"I wanna go to the nearest shopping mall\" refused as a password page)",
          "group": null
        },
        {
          "done": false,
          "text": "Try a Grab ride to a mall on his Honor: Book button is recognised as spending, the GrabPay PIN screen is blocked, and the pickup \"pin\" on the map does not block",
          "group": null
        },
        {
          "done": true,
          "text": "Recipe `wa-pin-chat` (put a chat on top), with `avoid` on targets so it never taps \"Unpin\"",
          "group": null
        },
        {
          "done": false,
          "text": "Re-test pinning with grandpa on his Honor: check the pin button's description, and whether WhatsApp still allows only 3 pinned chats (he wants 4–5)",
          "group": null
        },
        {
          "done": true,
          "text": "Decide on cloud speech-to-text: ILMU `ilmu-asr-v4.2` for Mandarin, Malay and English (D38, 2 Dec)",
          "group": null
        },
        {
          "done": false,
          "text": "Re-test grandpa's mixed Mandarin–English requests (\"WhatsApp…contact…放在上面\") with ILMU voice input on his Honor: is it heard better than Android's recognizer?",
          "group": null
        },
        {
          "done": false,
          "text": "Re-test both cases on the vivo X300 FE and an Honor phone",
          "group": null
        },
        {
          "done": false,
          "text": "Add the recipes they asked for that we did not have",
          "group": null
        },
        {
          "done": false,
          "text": "Test on Samsung, Xiaomi, Oppo, Vivo and Honor (borrow phones from family and friends)",
          "group": null
        },
        {
          "done": false,
          "text": "Second round with grandma and grandpa; compare task completion and time",
          "group": null
        },
        {
          "done": false,
          "text": "Keep each guided step under about 3 seconds from tap to next instruction",
          "group": null
        },
        {
          "done": false,
          "text": "Track which helpers they ask for most (session logs: `understood:<kind>`, `silence-read`) and tune the understand prompt",
          "group": null
        },
        {
          "done": false,
          "text": "Try the new menu with grandpa: does he find Close, does tapping outside close it, and does silence → \"read the screen\" feel right or surprising?",
          "group": null
        },
        {
          "done": true,
          "text": "Simpler website home page (D40): layout A \"One big button\" picked from 5 in `tools/home-picker`; chat moved to `#/chat`, guides to `#/guides`, CucuHelp card to Settings (checked at 360–412px in zh, ms, ta, en; 3 Dec)",
          "group": null
        },
        {
          "done": true,
          "text": "Home page v2 (D41): My day tile top right beside logo and greeting, ask box (round \"Press and speak\" + Type / Photo), CucuHelp app card with Download on the home page, Guides and Settings at the bottom; one green colour family, more spacing (checked at 360–412 × 705 in zh, ms, ta; 3 Dec)",
          "group": null
        },
        {
          "done": false,
          "text": "Try the new home page with grandma and grandpa on their Honor phones: do they press the speak bar without being told, find Photo for a screenshot, and notice the CucuHelp card?",
          "group": null
        },
        {
          "done": false,
          "text": "Stretch: medicine reminders (pill photo, spoken reminder, family sees missed doses)",
          "group": null
        },
        {
          "done": false,
          "text": "Stretch: phone check-up (storage, battery, volume) with auto-fix",
          "group": null
        }
      ],
      "total": 27,
      "done": 10,
      "percent": 37,
      "status": "in-progress"
    },
    {
      "id": "P5",
      "name": "Deploy",
      "goal": "A finished, live, secure product and a complete hackathon submission.",
      "tasks": [
        {
          "done": false,
          "text": "Create the GitHub repo on or after 1 Dec and commit steadily through 1–7 Dec",
          "group": null
        },
        {
          "done": true,
          "text": "Deploy setup in code (D39, 3 Dec): `firebase.json` + `firestore.rules`; Cloudflare Worker `functions/src/worker.ts` + `wrangler.toml` with Firebase ID-token check, CORS and per-user rate limits (checked locally: 401 without a token, CORS only for listed origins); website signs in anonymously, sends the token on every `/api/*` call, optional Google sign-in on the welcome screen and in Settings, Firestore sync in `lib/cloud.ts`",
          "group": null
        },
        {
          "done": true,
          "text": "Create the Firebase project: turn on Google and Anonymous sign-in, create Firestore (asia-southeast1), register a web app and copy its config to `web/.env.local` (`ilmu-b34ed`, 3 Dec)",
          "group": null
        },
        {
          "done": true,
          "text": "Deploy the Worker: `wrangler login`, `wrangler secret put LLM_API_KEY`, set `FIREBASE_PROJECT_ID` and `ALLOWED_ORIGINS` in `wrangler.toml`, `npm run deploy`; put its URL in `VITE_API_BASE` (`https://cucutech-api.angjijin20071008.workers.dev`, 3 Dec)",
          "group": null
        },
        {
          "done": true,
          "text": "`firebase deploy`: live at https://ilmu-b34ed.web.app (3 Dec). Checked in headless Edge: anonymous sign-in, chat answer through the Worker, APK link, Settings \"Sign in with Google\", no console errors. Firebase's free plan refuses APK files, so the APK is served by the Worker (`functions/public/downloads`, Workers static assets)",
          "group": null
        },
        {
          "done": true,
          "text": "Fix \"That didn't work\" after Google sign-in: the first `firebase deploy` stopped at the APK error before releasing `firestore.rules`, so Firestore denied the first download; rules released, and a failed download no longer undoes the sign-in (it retries next visit). The error now shows its code in small text (3 Dec)",
          "group": null
        },
        {
          "done": true,
          "text": "Landing page redesign: logo, \"CucuTech\", one short line, Google's standard white \"Sign in with Google\" button, small \"Continue without signing in\" link (still a 64px target); a new Google account goes on to set-up with the name filled in from Google (3 Dec)",
          "group": null
        },
        {
          "done": false,
          "text": "Try \"Sign in with Google\" for real on a phone (the popup cannot be tested headless): sign in from Settings, then on a second phone use \"I've used this before\" and check the profile and reminders arrive",
          "group": null
        },
        {
          "done": false,
          "text": "Check the live link on grandma's and grandpa's Honor phones: chat, read-aloud and voice input work; Google sign-in works; settings and reminders appear on a second phone",
          "group": null
        },
        {
          "done": false,
          "text": "Google sign-in for family members (Firebase Auth, production config)",
          "group": null
        },
        {
          "done": false,
          "text": "Move AI keys behind a server proxy (no keys inside the APK)",
          "group": null
        },
        {
          "done": false,
          "text": "Review Firestore rules and add needed indexes",
          "group": null
        },
        {
          "done": false,
          "text": "Website live on Firebase Hosting (the hackathon live link); signed helper APK on the download page",
          "group": null
        },
        {
          "done": false,
          "text": "Crash reporting (Firebase Crashlytics)",
          "group": null
        },
        {
          "done": false,
          "text": "README: who it is for, setup, architecture, screenshots",
          "group": null
        },
        {
          "done": true,
          "text": "Prepare 3 demo chat questions with screen photos: stuck step, text too small, parcel scam SMS (`docs/demo/DEMO-QUESTIONS.md`; mock photos rendered by `tools/render-demo-shots.mjs`; all three answered correctly on 28 Nov)",
          "group": null
        },
        {
          "done": true,
          "text": "30-second demo video (English) of the 3 questions on the live site with real AI answers (`docs/demo/cucutech-demo-30s.mp4`; re-record with `tools/demo-video`: `node record.mjs && node edit.mjs`). Silent: add a voice-over or music",
          "group": null
        },
        {
          "done": true,
          "text": "Combined 52-second demo video (English): title, the 3 website questions, then the CucuHelp app on a real phone pinning a WhatsApp chat (real time, app's own voice), one end card, all in the same look (`docs/demo/cucutech-demo.mp4`; rebuild with `tools/demo-video`: `node combine.mjs`) (28 Nov)",
          "group": null
        },
        {
          "done": false,
          "text": "Replace the 3 demo mock photos with real Honor screenshots (shot list in `docs/demo/DEMO-QUESTIONS.md`), then re-record the 30-second video",
          "group": null
        },
        {
          "done": false,
          "text": "Add Honor `testedOn` to `wa-delete-chat` and `bigger-text` after checking them on grandpa's Honor X9d, so the demo answers show \"Tested on your phone\"",
          "group": null
        },
        {
          "done": true,
          "text": "2-minute video, website shots: 8 shots from the latest UI in Mandarin, one folder each, with real ILMU answers, ILMU voice in and out, English captions, and a phone-only version for split screens (`docs/demo/shots/`, README there; re-record with `tools/demo-video`: `node shots.mjs [shot]`) (3 Dec)",
          "group": null
        },
        {
          "done": true,
          "text": "2-minute video, cards: title, problem, split-screen frame, CucuHelp chapter, proof, how it works, end card (`docs/demo/slides/cucutech-video-slides.pptx` + PNGs; `node slides.mjs`) (3 Dec)",
          "group": null
        },
        {
          "done": true,
          "text": "Scam answers always offer \"Ask family\" and name the scam sign (prompt fix found while recording; only 1 of 6 Mandarin takes offered it before). Re-deploy the Worker (`npm run deploy` in `functions/`) so the live site gets it (3 Dec)",
          "group": null
        },
        {
          "done": false,
          "text": "2-minute video: film grandma and grandpa (opening, their own voice asking, proof clips), with permission",
          "group": null
        },
        {
          "done": false,
          "text": "2-minute video: record ChatGPT's answer to 「我的手机满了，怎么清理？」 on a phone for the split screen",
          "group": null
        },
        {
          "done": false,
          "text": "2-minute video: record the CucuHelp app on an Honor phone",
          "group": null
        },
        {
          "done": false,
          "text": "2-minute video: fill in the proof card and the GitHub link on the end card, then re-export the PNGs",
          "group": null
        },
        {
          "done": false,
          "text": "Fix: in Tamil the guide's \"I did it\" button label is cut off at phone width (seen in `docs/demo/shots/07-four-languages`)",
          "group": null
        },
        {
          "done": false,
          "text": "Record the 2-minute demo video, including a split-screen moment: the ChatGPT answer next to the CucuTech step for the same task on Honor",
          "group": null
        },
        {
          "done": false,
          "text": "Submit by 8 Dec 12pm: live link, repo, video, one line + proof of use",
          "group": null
        }
      ],
      "total": 30,
      "done": 12,
      "percent": 40,
      "status": "in-progress"
    }
  ],
  "keyDates": [
    {
      "Date": "2026-11-25 23:59",
      "Event": "Registration closes",
      "Note": "Register with student email"
    },
    {
      "Date": "2026-11-26",
      "Event": "Onboarding starts",
      "Note": "ILMUcode access + Discord"
    },
    {
      "Date": "2026-12-01 00:00",
      "Event": "Build week starts",
      "Note": "Create GitHub repo + first commit from here on, not before"
    },
    {
      "Date": "2026-12-07 23:59",
      "Event": "Last day for counted commits",
      "Note": "Repo commits must fall between 1 and 7 Dec"
    },
    {
      "Date": "2026-12-08 12:00",
      "Event": "Submission due",
      "Note": "Live link, repo, 2-min video, user proof"
    },
    {
      "Date": "2026-12-15",
      "Event": "Top 10 announced",
      "Note": ""
    }
  ],
  "decisions": [
    {
      "#": "D1",
      "Decision": "Android only; support Samsung, Xiaomi, Oppo, Vivo, Honor",
      "Why": "iPhone blocks apps from seeing or controlling other apps"
    },
    {
      "#": "D2",
      "Decision": "Kotlin + Jetpack Compose",
      "Why": "Official Android language; best docs for accessibility and overlay work"
    },
    {
      "#": "D3",
      "Decision": "Firebase (Auth, Firestore, FCM, Storage, Hosting)",
      "Why": "Google sign-in, push notifications and Android SDKs in one place"
    },
    {
      "#": "D4",
      "Decision": "OpenAI or Muse for AI first; consider ILMU later",
      "Why": "Prove the help loop works before switching providers"
    },
    {
      "#": "D5",
      "Decision": "Mandarin, Malay, Tamil (+ English)",
      "Why": "Covers most Malaysian users; others later"
    },
    {
      "#": "D6",
      "Decision": "Read the accessibility tree first, screenshot second",
      "Why": "Exact button positions; far more reliable than guessing from pixels"
    },
    {
      "#": "D7",
      "Decision": "Guide mode by default, Do-it mode with confirmation",
      "Why": "Safe for deletes, and the elder learns"
    },
    {
      "#": "D8",
      "Decision": "Built-in recipes for top tasks + AI fallback",
      "Why": "Recipes are reliable for the demo; AI covers the unexpected"
    },
    {
      "#": "D9",
      "Decision": "Sideloaded APK for now",
      "Why": "Play Store restricts accessibility apps; revisit after finals"
    },
    {
      "#": "D10",
      "Decision": "Privacy work deferred to after finals",
      "Why": "User's call; keep the minimum: screen is read only during a help session or a tool the elder started"
    },
    {
      "#": "D11",
      "Decision": "Daily tools (magnifier, read to me, call family, I pressed wrong, scam check, SOS) live behind the same floating button",
      "Why": "Daily use builds the habit, so they remember the button when stuck"
    },
    {
      "#": "D12",
      "Decision": "Honor (MagicOS) is the first brand to build and test for",
      "Why": "Both grandparents use Honor phones"
    },
    {
      "#": "D13",
      "Decision": "Mandarin is the first language to build and test",
      "Why": "Both grandparents speak and read Mandarin; Malay and Tamil follow"
    },
    {
      "#": "D14",
      "Decision": "Android build: AGP 9.5, Kotlin 2.4, compileSdk 37.2, targetSdk 36, Compose BOM 2026.11",
      "Why": "Latest Compose needs compileSdk 37.1+; targetSdk stays 36 until tested on Android 17"
    },
    {
      "#": "D15",
      "Decision": "Listening stops after 12 s; after two misses the elder presses a task instead",
      "Why": "Some speech recognisers never time out on silence; an elder must never be left waiting"
    },
    {
      "#": "D16",
      "Decision": "\"Call cucu\" phones the first family contact until Firebase exists",
      "Why": "Works offline today; the Firestore help request + remote pointer replaces it in P2 Family side"
    },
    {
      "#": "D17",
      "Decision": "Recipes gained `match` (offline word groups), `done`, `backToFind`, and an `open_settings` step",
      "Why": "Recipes work without AI or network; documented in docs/DESIGN.md §6"
    },
    {
      "#": "D18",
      "Decision": "The app's on/off switch hides the floating button; the accessibility service stays on. Optional one-time `adb pm grant WRITE_SECURE_SETTINGS` lets the app switch the service itself back on",
      "Why": "Apps cannot turn accessibility services on; hiding the button means turning it back on never needs Settings, and the grant recovers from Honor switching the helper off"
    },
    {
      "#": "D19",
      "Decision": "Read to me sends a screenshot (768 px short side, JPEG, \"high\" detail) with the screen words; never for screens with a password box or a code",
      "Why": "Text alone misses photos, videos and words inside pictures; YouTube/Facebook keep titles only in content descriptions"
    },
    {
      "#": "D20",
      "Decision": "Spoken requests go through an AI \"understand\" step; below 0.85 confidence the task is read back (\"你是想：……，对吗？\") and needs Yes; below 0.4 the elder is asked to say it again. Built-in recipe word matches skip the check",
      "Why": "Malaysian elders mix English app words into Mandarin and recognizers garble them; one Yes/No costs less than acting on a wrong guess"
    },
    {
      "#": "D21",
      "Decision": "The understand step also sorts each request into task / question / web_search. Searching inside an app happens only when the thing lives in that app (a video in YouTube, a chat in WhatsApp)",
      "Why": "\"搜一下\" alone cannot decide it (\"在 YouTube 搜周杰伦\" is an app search); the AI sees the whole sentence. Answers stay short and spoken; anything time- or place-dependent goes to Google instead of being guessed"
    },
    {
      "#": "D22",
      "Decision": "Grab moves from the denylist to a \"money-careful\" tier: helped normally, blocked only on PIN/password/OTP screens. In every app, a button that books, orders or pays needs a Yes card and the elder's own press (no Do-it)",
      "Why": "Grab is mainly rides, food and maps, which elders need; blocking the whole app for GrabPay refused harmless requests. The money risk sits in the pay step and the PIN screen, so the guards go there"
    },
    {
      "#": "D23",
      "Decision": "The floating button opens only Close + Help me. Read the screen, scam check, call family and I pressed wrong are started by what the elder says (AI kinds, plus a no-AI word check for clear phrases). 12 s of silence after Help me reads the screen",
      "Why": "Fewer choices for an 80-year-old; the tiles mapped poorly to real requests (\"告诉我这一面在说什么\" needs the picture, not just text) and \"I pressed wrong\" was never used. Silence usually means \"what is this?\""
    },
    {
      "#": "D24",
      "Decision": "The website is the main product: brand-specific interactive guides + an AI chat. The Android helper app becomes an optional, sideloaded add-on",
      "Why": "The helper needs accessibility, overlay and call permissions that the Play Store restricts and that make users wary of installing it. A website needs no install, works on any phone and is the live link judges can open"
    },
    {
      "#": "D25",
      "Decision": "Sign-up asks the phone brand (required) and model (optional); guides show that brand's steps and screenshots, falling back to generic Android",
      "Why": "Settings menus and labels differ by brand (D12); the brand alone picks the right variant for most guides, and many elders do not know their model"
    },
    {
      "#": "D26",
      "Decision": "Any guide step can be quoted into the AI chat (\"Ask about this step\"); the AI gets the guide, the quoted step, the user's brand/model and language",
      "Why": "An elder stuck on one step struggles to describe where they are; quoting the step does it for them"
    },
    {
      "#": "D27",
      "Decision": "AI calls from the website go through a server function; the browser never holds the key",
      "Why": "Hard rule 2: anything in a web bundle is public"
    },
    {
      "#": "D28",
      "Decision": "The chat is grounded: it answers from the quoted step, tested guides and brand facts first, says which source it used, and labels anything else \"Not tested on your phone yet\"",
      "Why": "The difference from asking ChatGPT directly must be real and visible: general AI guesses brand menu paths; ours are checked on the real phone, and we prove it with an accuracy test (P3)"
    },
    {
      "#": "D29",
      "Decision": "Build the website on localhost first: profile and progress in the browser (`lib/store.ts`), chat server mounted inside the Vite dev server (`functions/src/devMiddleware.ts`)",
      "Why": "One `npm run dev` runs everything with no Firebase project yet; `handleChat` is platform-free so the same code deploys later, and `store.ts` is the only file to swap for Firestore"
    },
    {
      "#": "D30",
      "Decision": "Website look: plain CSS with design tokens (no Tailwind/shadcn), Lucide icons, self-hosted Atkinson Hyperlegible Next; text sizes 24 / 26 / 30px (was 26 / 30 / 34)",
      "Why": "The old UI read as oversized and disjointed; hierarchy now comes from weight, colour and spacing within the ≥ 24px / ≥ 64px rule. A CSS framework would be churn for ~300 lines of CSS; the font is designed for low-vision readers and works offline"
    },
    {
      "#": "D31",
      "Decision": "\"My day\" shows one day at a time with big Day before / Next day buttons, not a month grid; reminders are medicine / appointment / exercise / other, repeating daily, on some weekdays, or once; appointments ring an hour early",
      "Why": "A month grid has tiny cells and needs swiping or small arrows; an 80-year-old needs \"what do I do today\" and \"when is my next doctor visit\". The hour lets them get ready and travel"
    },
    {
      "#": "D32",
      "Decision": "The website reminds only while it is open; real alarms (locked phone, app closed) are the helper app's job (`AlarmManager.setAlarmClock` + notification + voice + lock-screen card)",
      "Why": "Browsers cannot ring reliably without a service worker and push, and Chrome on Android blocks page notifications without one; the app already lives on the phone and Honor treats alarm-clock alarms as user alarms"
    },
    {
      "#": "D33",
      "Decision": "Closing adverts: the screen tree first, the AI's screenshot guess only as a fallback and only after `AdCloser.checkPoint`; tap exactly on the ✕ (never a clickable parent) and press Back if a store or browser opens",
      "Why": "The ✕'s clickable parent is often the advert itself; vision models are imprecise with coordinates, so the guess is fenced and the result checked. Back undoes a mis-press safely"
    },
    {
      "#": "D34",
      "Decision": "Skills are learned by watching the elder (or family beside them) do the task once in the real app or website, and saved only on the phone. Typed answers never reach the AI: the planner sees \"(filled in)\", form matching sends box labels only",
      "Why": "Elders repeat the same forms (hospital bookings) with the same answers. Recording on the phone keeps IC numbers private, works without AI, and the elder already knows the steps once family has shown them"
    },
    {
      "#": "D35",
      "Decision": "Repeating a skill, CucuTech presses and writes for them, but what changes (date, time, reason) is asked each time and the button that sends the form is always the elder's own press, after checking",
      "Why": "A wrong date or a form sent by mistake books a real appointment; the elder stays in charge of the choices that matter (like D22 for money)"
    },
    {
      "#": "D36",
      "Decision": "The app's first card is \"What do you want to do?\" (speak or type), above the Help button switch; it replaces \"Help me now\"",
      "Why": "Requested entry point; one way in for every request, and family can type a request for the elder"
    },
    {
      "#": "D37",
      "Decision": "When there is no real screenshot, chat steps show a phone screen drawn from templates (layout × brand look × model frame), filled in by the AI, never an AI-generated image",
      "Why": "Image models invent buttons and garble Chinese/Tamil text, take 10–30 s and cost per image, and cannot be checked; a template drawing has real ≥ 24px text, appears instantly, and every field (layout, labels, target) is validated before it is shown"
    },
    {
      "#": "D38",
      "Decision": "Use ILMU (YTL AI Labs) for AI and voice, replacing OpenAI: `ilmu-v3.1` for the chat and planner, `ilmu-tts-v2.1` read-aloud and `ilmu-asr-v4.2` voice input for Mandarin, Malay and English (website via `/api/tts` + `/api/stt`, helper app via `CloudSpeaker` / `CloudSpeechToText`). Tamil and any failure use the device's own voice (`SPEECH_LANGS`)",
      "Why": "Free for the hackathon and OpenAI-compatible (`https://api.ilmu.ai/v1`), so only settings changed. Tested 1 Dec on the real `/api/chat` (8 elder questions × 3 rounds): ilmu-v3.1 gave valid JSON 23/23, median 2.1 s vs gpt-4o-mini 3.6 s, and better Malay/Tamil steps (gpt-4o-mini sent \"send a photo\" to the flashlight); glm-5.3 broke JSON in 7 of 23. ILMU speech round-tripped Malay and Mandarin exactly in < 1 s; a Tamil round trip came back as Malay, so Tamil waits for a native-speaker check"
    },
    {
      "#": "D39",
      "Decision": "Publish on Firebase's free Spark plan: Hosting for the site, Auth (anonymous for every visitor, Google optional) and Firestore (one `users/{uid}` document: profile, progress, reminders, written only for Google users). The AI server (`/api/chat`, `/api/tts`, `/api/stt`) runs as a Cloudflare Worker (`functions/src/worker.ts`) that checks the Firebase ID token and allows only the site's origins; localStorage stays the working copy and `lib/cloud.ts` syncs it",
      "Why": "No billing card needed (Cloud Functions require Blaze). The Worker runs the same platform-free handlers as the dev server, near Malaysia, 100k requests/day free. Anonymous accounts let the server refuse callers without a token while elders never see a login; Google sign-in is only for keeping data across phones"
    },
    {
      "#": "D40",
      "Decision": "Website home page is layout A \"One big button\": a round \"Press and speak\" button, then Type and Photo side by side, then My day and All guides at the bottom. Speaking, typing or picking a photo opens the chat on its own page (`#/chat`) with that input; the guide list is its own page (`#/guides`); the CucuHelp app card moved to Settings; the \"My day\" strip was dropped (due reminders still pop up on every page)",
      "Why": "The old home showed 9 things to tap before she had asked anything. A has 5, needs no scrolling, and follows \"one button, voice first\" most directly. Picked 3 Dec from 5 mock-ups (`tools/home-picker`); Photo sits next to Type because both are other ways to ask, and the password warning shows beside the chosen photo, not on home"
    },
    {
      "#": "D41",
      "Decision": "Home page v2, replacing D40's layout (chat page, guides page and photo flow stay): logo + greeting with a My day tile beside them (shows the next thing today); an ask box (one white card: round \"Press and speak\" button, then Type and Photo); the CucuHelp app card (\"Let your phone teach you\", Download, See how it works) on the home page; Guides and Settings as two buttons at the bottom. One green colour family on cream; orange only for the \"tap here\" ring. Settings keeps the smaller app card too",
      "Why": "Seen on the builder's phone (Brave, 412 × 705 of page): Type / Photo looked like the My day / Guides menu buttons, the bottom row was cut off, and the helper app was hidden in Settings. The ask box groups the three ways to ask so they no longer look like menu buttons; the whole box fits on the first screen and the app card starts right under it. Mixed from 3 mock-ups in `tools/home-picker`, then made calmer (one colour family, more space) on request"
    }
  ],
  "questions": [
    {
      "#": "Q1",
      "Question": "Grandma's and grandpa's phone brand, model and Android version?",
      "Why it matters": "Sets minSdk, screenshot support (Android 11+), brand setup steps",
      "Answer": "Grandma: Honor 200, grandpa: Honor X9d. Android version _pending_ (likely 14+)"
    },
    {
      "#": "Q2",
      "Question": "Which language does each prefer to hear, and can they read it?",
      "Why it matters": "Decides voice vs text balance and which language to test first",
      "Answer": "Both Mandarin, both can read it (grandma needs big text, grandpa medium-big). WhatsApp is set to English."
    },
    {
      "#": "Q3",
      "Question": "Muse API: endpoint, OpenAI-compatible, image input, language quality?",
      "Why it matters": "Decides whether Muse can drive the planner or only text tasks",
      "Answer": "_pending_"
    },
    {
      "#": "Q4",
      "Question": "Will judges accept an APK + web dashboard as the \"live link\"?",
      "Why it matters": "The core product is an Android app",
      "Answer": "Mostly settled by D24: the website is the live link; the APK is an optional extra"
    },
    {
      "#": "Q5",
      "Question": "Is there an ILMU model API we could use for the AI part later?",
      "Why it matters": "Using YTL's own model may impress YTL judges",
      "Answer": "Yes: `https://api.ilmu.ai/v1` (OpenAI-compatible; also an Anthropic-style `/anthropic`). Chat (ilmu-v3.1, ilmu-glm-5.3, ilmu-mini-v3.3, ilmu-vision-v1.3), speech (ilmu-tts-v2.1, ilmu-asr-v4.2) and embeddings. Now used for everything (D38)"
    },
    {
      "#": "Q6",
      "Question": "Does code written before 1 Dec count, or must the build happen in 1–7 Dec?",
      "Why it matters": "Commits must be dated 1–7 Dec; a large first commit may look pre-built",
      "Answer": "_ask on Discord_"
    },
    {
      "#": "Q7",
      "Question": "Will grandma and grandpa read the guide on the same phone they are fixing, or on a second screen (tablet, laptop, a family member's phone)?",
      "Why it matters": "On the same phone they switch between the browser and the app at every step; this decides the layout, \"open the app\" buttons and how much the guide relies on voice",
      "Answer": "_pending: try both with them_"
    },
    {
      "#": "Q8",
      "Question": "Who creates the account, the elder or family for them? Which login suits an 80-year-old (Google, phone number, a sign-in link family sends)?",
      "Why it matters": "80+ users may not manage passwords; Firebase phone sign-in has a low daily SMS limit on the free plan",
      "Answer": "Website (3 Dec, D39): no login needed to use it (a hidden anonymous Firebase account); \"Sign in with Google\" is optional, on the welcome screen and in Settings, and family can do it for the elder. Elder login for the helper app still open"
    },
    {
      "#": "Q9",
      "Question": "Where does the AI proxy run: Firebase Cloud Functions (needs the Blaze plan and a billing card) or a free host such as Cloudflare Workers or Vercel?",
      "Why it matters": "The key must stay on a server (D27)",
      "Answer": "Cloudflare Workers, free plan, no card (3 Dec, D39)"
    }
  ]
};
