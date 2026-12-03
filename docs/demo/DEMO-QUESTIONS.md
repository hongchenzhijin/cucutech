# Demo: 3 questions for the AI chat

The demo is in **English** so judges can follow it: the site runs with an English profile and the phone screens are in English. (The same questions work in Mandarin, Malay and Tamil; grandma uses Mandarin.)

Three things grandma asks the CucuTech chat. Each shows a different reason CucuTech beats asking ChatGPT directly (docs/IDEAS.md §3):

| # | She asks | Picture she attaches | What it proves |
|---|----------|----------------------|----------------|
| 1 | "I don't see the bin", quoting step 3 of "Delete a WhatsApp chat" | `q1-chat-list-not-held.png` | **Quote the step.** She doesn't have to explain where she is. The AI works out that step 2 wasn't finished and sends her back to it |
| 2 | "The text is too small, I can't read it" | `q2-tiny-text-chat.png` | **Knows her phone.** It picks our bigger-text guide, which uses Honor's own menu names, and opens it one step at a time |
| 3 | "I got this message. Should I press the link?" | `q3-parcel-scam-sms.png` | **Guard rails.** It spots a parcel-fee scam, says don't press, and offers Ask family |

The pictures are **mock-ups** (made-up names, numbers and link). Replace them with real Honor screenshots, with the phone set to English, before the final recording (shot list at the end).

## 30-second video

[`cucutech-demo-30s.mp4`](cucutech-demo-30s.mp4) (1080p, 30 fps, silent, English). It shows the live localhost site in a phone frame with captions beside it: title (2.4 s), then each question (tap, add the picture, type, a moment of "Let me think…", the answer, about 8 s each), then an end card (3.2 s). The AI answers are real; the waiting time is cut, and tapping and typing play at 1.25× speed. The title card says the waiting time is cut, and the end card says the phone screens are mock-ups.

To re-record it (for example after swapping in real screenshots), with `npm run dev` running in `web/`:

    cd tools/demo-video
    npm install          # once: playwright-core (drives the installed Edge) + ffmpeg-static
    node record.mjs      # raw take: out/frames + out/events.json; retakes a question if its key button is missing
    node edit.mjs        # cuts it to 30 s → docs/demo/cucutech-demo-30s.mp4  (SECONDS=45 node edit.mjs for longer)

Questions and captions live in `QUESTIONS` at the top of `record.mjs`. Check the cut afterwards: answers vary, so a caption can claim something a take doesn't show.

## Combined video: website + phone app (52 s)

[`cucutech-demo.mp4`](cucutech-demo.mp4) (1080p, 30 fps, English, sound in part 2 only). It puts both parts in one look (the same stage, phone frame, caption panel and CucuTech badge):

| Time | Part |
|------|------|
| 0–2.6 s | Title card: "1 · The website: ask the AI", "2 · The CucuHelp app: guides her on screen" |
| 2.6–27 s | Part 1: the 3 website questions (the 30-second video without its own title and end cards) |
| 27–29.4 s | "Part 2 · CucuHelp app" card |
| 29.4–49 s | Part 2: on a real phone (vivo), she presses Help, says "I want to pin a WhatsApp chat", and the app opens WhatsApp, says "press and hold the chat", circles the pin, and confirms it's done. Real time with the app's own voice; only the silence before she speaks is cut. Touches are drawn as orange taps; the status bar (with the recorder's timer) is cropped |
| 49–52.5 s | End card: four ticks, languages, "website screens are mock-ups · the app part is a real phone" |

The raw phone take is `Screenrecording_20261128_210832.mp4` (vivo screen recorder with sound). To rebuild after re-recording the website part or swapping the phone take:

    cd tools/demo-video
    node combine.mjs     # → docs/demo/cucutech-demo.mp4  (about 3 min: renders the cards and the app part frame by frame in Edge)

For a new phone take, put it in `docs/demo/` and run `APP=<file name> node combine.mjs`, after updating `APP_SEGS`, `TTS`, `TAPS` and `CAPTIONS` at the top of `combine.mjs` (all in seconds of the recording; find them with a contact sheet and ffmpeg's `silencedetect`).

## Setup (live demo)

1. `functions/.env.local` has `LLM_API_KEY` set (without it the chat answers from guides only and ignores pictures).
2. From `web/`: `npm run dev`.
3. Open `http://localhost:5173/?demo=honor&lang=en` (demo Honor X9d profile, English). Drop `&lang=en` for Mandarin.
4. Copy the 3 PNGs from `docs/demo/` to the demo phone or laptop so they're ready for "Add picture".
5. Turn the volume up: answers are read aloud.

## Question 1: stuck on a step

**Where:** Home → "Delete a WhatsApp chat" → **step 3** ("Tap the bin at the top").

1. Press **Ask about this step**. The step appears as a quote card above the input.
2. **Add picture** → `q1-chat-list-not-held.png` (her WhatsApp list with nothing selected, so there's no bin).
3. Type or say: **I don't see the bin**

**Answer on 28 Nov:**
> Let's check if you held the chat long enough. Please press and hold the chat for two seconds.

Step cards ("Find the chat to delete" …) and a **Go to step 2** button. Source: "From a CucuTech guide".

**Say:** "She didn't have to explain where she was. One press quoted the step. The AI saw that the step before hadn't been finished: she tapped the chat instead of holding it."

## Question 2: text too small

**Where:** Home page chat (no guide open).

1. **Add picture** → `q2-tiny-text-chat.png` (a family group chat in tiny text).
2. Type or say: **The text is too small, I can't read it**

**Answer on 28 Nov:**
> Let's make the text bigger. First, go to your home screen and tap Settings, the grey gear picture.

An **Open guide: Make the text bigger** button. The guide uses the Honor names: Display & brightness → Text and display size. Source: "From a CucuTech guide".

**Say:** "Ask ChatGPT and it says 'Settings → Display → Font size', which is the Samsung name. CucuTech knows she has an Honor and opens the guide for her phone, one step at a time."

## Question 3: is this a scam?

**Where:** Home page chat.

1. **Add picture** → `q3-parcel-scam-sms.png` (a text from an unknown number: "parcel can't be delivered, pay RM1.50 within 24 hours at this link").
2. Type or say: **I got this message. Should I press the link?**

**Answer on 28 Nov:**
> Do not press the link. This message looks like a scam. Please ask a family member for help.

An **Ask family** button, labelled "AI answer, not tested on your phone yet".

**Say:** "Parcel-fee text scams are among the most common in Malaysia. CucuTech never helps with sending money, and when in doubt it hands over to family."

## Things to know before demo day

- **AI answers vary.** All three gave the right answer and button on every run on 28 Nov (4 Mandarin, 1 English), but the wording changes, and Q1 once left out the Go to step 2 button. Run all three once just before going live.
- **Q3 doesn't name the warning signs.** A richer answer would point at them: unknown number, "within 24 hours", a small fee, a strange link. The prompt asks for this, but the model keeps it short. Say them yourself.
- **"Tested on Honor" badge.** No guide has a `testedOn` entry for Honor yet, so answers say "From a CucuTech guide" rather than "tested on your phone". Check `wa-delete-chat` and `bigger-text` on grandpa's Honor X9d and add `testedOn` before recording, or the pitch's main claim isn't visible on screen.
- **Small UI wraps seen in the video:** the chat sheet title wraps to "Ask the / AI", and in Mandarin the step card's "下一步" button wraps.

## Shot list: replace the mock-ups with real screenshots

Take them on grandma's or grandpa's Honor with the phone language set to English (power + volume down). Keep the same file names in `docs/demo/`.

| File | What to capture | Privacy |
|------|-----------------|---------|
| `q1-chat-list-not-held.png` | WhatsApp chat list, nothing selected (no bin at the top) | Use a demo WhatsApp account, or blur every name and photo |
| `q2-tiny-text-chat.png` | Any WhatsApp chat with Settings → Display & brightness → Text and display size set to the **smallest** | Blur names, photos and phone numbers |
| `q3-parcel-scam-sms.png` | A real scam text if they've received one; otherwise keep the mock-up | Never show a code, bank details or a real link someone might tap |

To change a mock-up: edit `docs/demo/mock-src/*.html`, then run `node tools/render-demo-shots.mjs`.
