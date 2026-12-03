# 2-minute video: website shots and cards

Recorded 3 Dec 2026 from the latest site on localhost: real ILMU answers, real ILMU voice in (ASR) and out (read-aloud), Mandarin UI, demo profile 阿嬷 · Honor X9d.

Each folder has:

| File | What it is |
|---|---|
| `shot.mp4` | 1920×1080, 30 fps: the phone on the left, English captions on the right, with sound (her question + the read-aloud) |
| `phone.mp4` | The phone only (480×1008, same sound), for split screens or your own captions |
| `voice-in.wav` | The spoken question played into the microphone (only in shots where she speaks) |
| `take.json` | What ILMU heard, what it answered, how much waiting was cut, which take was kept |

Re-record any shot (with `npm run dev` running in `web/`):

    cd tools/demo-video
    node shots.mjs 05-ask-step          # one shot; no name = all shots

## Where each shot goes

| Script time | Folder | What it shows | Length |
|---|---|---|---|
| 0:10–0:20 | `01-phone-full` | Same question as the ChatGPT side: 「我的手机满了，怎么清理？」 → steps for her Honor (drawn Honor Settings screens, button circled) | 28 s |
| 0:24–0:30 | `02-signup` | First visit: language → name 阿嬷 → brand Honor → model X9d → text size → home | 19 s |
| 0:30–0:34 | `03-press-speak` | Big button → 「我想删掉一个 WhatsApp 聊天」 → answer from the CucuTech guide, read aloud | 28 s |
| 0:34–0:46 | `04-guide-steps` | Delete-a-chat guide, steps 1–3: one step per screen, circled picture, hand for press-and-hold, “我做好了” | 29 s |
| 0:46–1:00 | `05-ask-step` | Step 3 → “问这一步” → photo → 「我看不到垃圾桶」 → “看起来您还没有按住聊天” → “回到第 2 步” | 36 s |
| 1:00–1:10 | `06-scam-check` | Photo of the parcel SMS → 「可以按这个链接吗？」 → “这看起来像一个包裹诈骗短信，不要点击那个链接” + 问家人 | 26 s |
| 1:40–1:52 | `07-four-languages` | Same step in 中文, Bahasa Melayu, தமிழ், English | 32 s |
| anywhere | `08-home-broll` | Home page, still, under voice-over | 9 s |

The shots are longer than their slot on purpose: cut them to the best few seconds in your editor.

Cards (PowerPoint, plus a 1920×1080 PNG of each): `../slides/cucutech-video-slides.pptx` and `../slides/png/`. Each slide's speaker notes say where it goes and the voice-over line. Rebuild with `node slides.mjs` in `tools/demo-video` (this overwrites the .pptx, so either edit in PowerPoint or edit the script, not both).

| Card | Use |
|---|---|
| `01-title` | 0:20 title |
| `02-problem` | 0:00–0:10, under or instead of the opening shot |
| `03-split-screen` | 0:10–0:20 background: ChatGPT recording in the left slot, `01-phone-full/phone.mp4` in the right |
| `04-cucuhelp-chapter` | Before your CucuHelp phone recording |
| `05-proof-FILL-IN` | 1:25–1:40. **Fill in the [brackets] with real numbers and her real words first** |
| `06-how-it-works` | 1:40–1:52, ILMU models named |
| `07-end` | 1:52–2:00. **Put the real GitHub link in** |

## Be honest about these (small text on screen or in the video description)

- **The phone pictures are drawn**, not real Honor screenshots. The site itself says “这是画出来的，你的手机可能有一点不一样” (“this is a drawing, your phone may look a little different”).
- **No guide is marked as tested on Honor yet**, so the guide shots show “还没在你的手机上试过” (“not tested on your phone yet”). Don't say “tested on her phone” in the voice-over unless you test a guide on grandpa's Honor X9d, add `"testedOn"`, and re-record `04-guide-steps`.
- **Her voice is a stand-in:** ILMU's own Mandarin voice reads her question into the microphone (`voice-in.wav`). Replace it with grandma's real voice if you can.
- **The AI's waiting time is cut** (about a second of “我想一想…” is kept; `aiWaitCut` in `take.json`). Nothing else is sped up.
- **Best of up to 3 takes:** AI answers vary, so a take is redone when the answer lacks the shot's point (e.g. no “回到第 2 步” button). `take` in `take.json` says which take was kept.
- **The photos in 05 and 06 are mock-ups** (made-up names, numbers and link), from `docs/demo/`.
- **“问家人” (Ask family) is not connected yet:** pressing it says “please phone your family directly”. The shots show the button but never press it. Say “offers to ask family”, not “sends me the step”.
- **Tamil read-aloud** uses the phone's own voice, which the recorder can't capture, so the Tamil step in `07` is silent.

## Still yours to record

1. Grandma and grandpa (opening shot, their real voice asking, proof clips). Ask before filming.
2. The ChatGPT answer to 「我的手机满了，怎么清理？」 on a phone, for the split screen.
3. The CucuHelp app on an Honor phone.
4. The voice-over, last, over the finished cut.
