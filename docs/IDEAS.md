# CucuTech — Ideas & Brainstorming

> "Cucu" is Malay for grandchild. CucuTech is the patient grandchild that lives inside the phone.

## 1. The real problem

My grandma and grandpa are both over 80. They own smartphones but get stuck on tasks that feel obvious to us:

- deleting a WhatsApp chat
- clearing storage when the phone says it is full
- marking a Facebook post "Not interested"
- (more to be added from the observation log, see `OBSERVATION-LOG.md`)

Each time, they need me. Honestly, I am not always patient teaching the same step again and again. They feel like a burden for asking, and they stop trying, which shuts them out of digital life: family photos, video calls, news, e-wallets.

This is not just my family. Malaysia is ageing fast, and most grandparents rely on a child or grandchild who is not always nearby or patient.

## 2. What CucuTech is

> **Pivot, 28 Nov 2026 (PLAN.md D24).** The main product is now a **website**. The Android helper app described further down needs accessibility, overlay and call permissions. Those make it hard to publish on the Play Store and make people wary of installing it, so it becomes an **optional add-on** for families willing to sideload it.

### 2.1 The website (main product)

1. **Sign up once, with your phone.** The account asks for the phone **brand** (required, picked from big logo tiles) and the **model** (optional; the site tries to read it from the browser and asks "Is this your phone?"). Language and text size are chosen here too. Family can create the account for the elder.
2. **Pick a task.** The home page shows big task tiles ("Delete a WhatsApp chat", "Make text bigger", "Phone is full") and a search box you can talk to.
3. **Follow an interactive guide** made for *your* brand: one step per screen, a real screenshot from that brand with the button circled, the step read aloud, big Back / Next / "I did it" buttons. Settings guides change per brand; app guides (WhatsApp, Facebook) mostly share steps.
4. **Stuck on a step? Quote it.** Each step has "Ask about this step". It drops the step (words + screenshot) into the AI chat as a quote, so the elder only says "I don't see this button". The AI already knows the guide, the step, the brand/model and the language. They can also send a photo of their own screen.
5. **Ask cucu.** If the AI cannot help, the stuck step and the question go to family, who answer from the same website.

### 2.2 The helper app (optional add-on)

An Android app that sits quietly on the elder's phone with **one big floating button**. When they are stuck in any app, they press it and **say what they want in their own language**. CucuTech then:

1. **Looks at what is on their screen right now** (through Android's Accessibility Service).
2. **Points at the exact button** with a big glowing circle and says the next step aloud: "Press and hold this chat."
3. **Watches what they do**, checks it worked, and gives the next step. If they tap the wrong thing, it calmly helps them back.
4. **Can do it for them** when they ask, with a big "Yes, do it" confirmation for anything that deletes.
5. **Calls the grandchild** when it cannot help: the family member gets a notification with the elder's screen and question, and can point at the screen remotely.

## 3. Why not just ask ChatGPT / Gemini directly?

This is the first question judges will ask. CucuTech uses an AI too, so the difference is not "we have AI". It is **what the AI knows, what it is allowed to say, and how the answer reaches an 80-year-old**.

| Asking ChatGPT / Gemini directly | CucuTech |
|----------------------------------|----------|
| **Doesn't know your phone.** You must say "Honor X9d, MagicOS 9"; most elders don't know their model, let alone the OS. It answers for "Android" in general | Knows the brand and model from sign-up (read from the browser and confirmed once). Every answer and guide is for *that* phone |
| **Guesses menu paths.** Names Settings items that don't exist on MagicOS, or are from an old version, and says them confidently | Guides are **tested on a real phone** and carry a "Tested on Honor X9d ✓" badge. The chat answers from those tested guides first. When it has to fall back to general knowledge, the answer is labelled "Not tested on your phone yet" |
| **A wall of text.** 8 numbered steps, markdown, English app words. The elder must remember them all while switching apps | One step per screen, the button circled on a real screenshot from their brand, read aloud. Even a free AI answer is turned into step cards, not a paragraph |
| **You must explain where you are.** "I pressed the three dots and now there's a list…" is hard to describe, even in your own language | **Quote the step.** Press "Ask about this step" and say "I don't see this". The AI already has the guide, the step, its screenshot and the phone |
| **You must know how to ask.** Typing a good question is a skill | Big task tiles; or say it in Mandarin / Malay / Tamil |
| **No guard rails for elders.** It will help with anything, including a bank transfer, and won't stop you pasting an OTP | Never asks for or repeats codes, won't walk through money transfers, warns about scams in Malaysian terms (Macau scam, fake LHDN/PDRM, parcel), and offers family instead |
| **You are alone.** If it doesn't work, you start again | "Ask cucu" sends the exact stuck step and question to family; family sees where grandma keeps getting stuck |
| **Doesn't learn from your family.** | Steps that many people get stuck on get fixed; a chat that solved a new problem can be turned into a guide (checked on a real phone first) |
| — | **Optional helper app:** sees the live screen and circles the real button, which no chat can do |

**What ChatGPT does as well or better (be honest in the pitch):** open-ended questions, general knowledge, and voice chat in Mandarin. CucuTech does not try to beat that. It is the *tested, phone-specific, elder-shaped* layer on top of an AI.

**Proving it (for the demo and the submission):**
1. **Accuracy test.** Ask ChatGPT and Gemini the first 5 tasks in Mandarin ("我的手机满了，怎么清理？") with no phone details, then with "Honor X9d". On the real Honor X9d, count the steps that are wrong, missing or not found. Do the same with CucuTech. Put the table in the README and the video.
2. **With grandma and grandpa.** In the P3 test session, give one task with ChatGPT and a matched task with CucuTech. Record whether they finish it, how long it takes, and how many times they ask me.
3. **In the 2-minute video.** Split screen: the ChatGPT answer (a wall of text naming a menu that isn't there) next to the CucuTech step (an Honor screenshot with the button circled, read aloud in Mandarin).

## 4. Feature list

### Must have (prototype, website)
- **Account with phone brand** (required) and model (optional), language, text size.
- **Guide library**: big task tiles + voice/typed search.
- **Interactive guide player**: one step per screen, circled screenshot, read aloud, Back / Next / I did it.
- **Brand-specific guides**: per-brand steps and screenshots, Honor first, generic Android fallback.
- **AI chat with step quotes**: "Ask about this step", typed or spoken, answers read aloud; optional photo of their screen.
- **Ask cucu**: the stuck step + question go to family on the website.

### Helper app (optional add-on, already prototyped)
- **Floating help button** over every app, labelled in the elder's language.
- **Voice question** in Mandarin, Malay or Tamil (English too).
- **Guide mode**: highlight + spoken instruction, one step at a time, with step checking.
- **Do-it mode**: the app taps for them; deletes always need a big confirmation.
- **Built-in recipes** for the most common tasks, so they work every time.
- **AI fallback** for anything without a recipe.
- **Call cucu**: push notification to the family with the screen snapshot and question.
- **Family dashboard (web)**: help history, which tasks keep coming up, whether the helper is still switched on.

### Strong differentiators
- **Teach once, replay forever**: the grandchild performs a task once while CucuTech records it. It becomes a recipe that guides grandma as often as she needs, optionally in the grandchild's own recorded voice.
- **Learn once, do it again** (helper app, built 29 Nov): grandpa books his Gleneagles appointment once while CucuTech watches. Next time he says "我要在 Gleneagles 预约" and CucuTech opens the page, writes his name, IC and phone, asks only for the date, and leaves the Submit button to him. Answers learned on one form fill the next form too ("Fill this form for me"). The answers stay on the phone and never go to the AI (DESIGN.md §20).
- **Remote pointer**: the family taps on a snapshot of grandma's screen and a pointer appears on her phone.
- **Helper health check**: the family sees "Helper is OFF on grandma's phone" when a brand's battery saver kills the service.

### Daily tools (the reasons they open CucuTech every day)

Help-when-stuck might be needed twice a week. If that is all CucuTech does, grandma forgets the button exists. Daily tools make pressing the button a habit, so when she *is* stuck, she already knows where help is. They are also what judges remember: "they use it every day".

Tapping the floating button opens one row: **Close** and a big **Help me**. Every tool below is started by saying what they want after Help me ("读给我听", "这是骗子吗", "打给阿明"); saying nothing for 12 s reads the screen.

| Tool | What it does | Why elders need it |
|------|--------------|--------------------|
| 🔍 **Magnifier** (放大镜) | Camera magnifier: pinch-free zoom slider, light on/off, freeze the picture, high-contrast mode. Plus **screen zoom** that enlarges any part of the phone screen. | Medicine labels, bills, letters, small print on screen |
| 🔊 **Read to me** (读给我听) | Reads the text on screen aloud in Mandarin, translating if it is in English or Malay. Camera mode reads paper (medicine box, letter, menu). | Their WhatsApp is in English; small text is tiring; Facebook posts in Malay/English |
| 📞 **Call family** (打给家人) | Big photo tiles of family. One press = WhatsApp video call or normal call. | The thing they want most, and an easy thing to get lost doing |
| ↩️ **I pressed wrong** (我按错了) | Calmly closes pop-ups, goes back step by step to where they were, or home. Says "没关系" (it's okay). | Fear of "breaking the phone" is the biggest barrier |
| 🛡️ **Is this a scam?** (这是骗子吗?) | Reads the message on screen, checks for scam signs (urgent money, links, fake bank/police/LHDN, prizes) and answers in plain words. Offers "Ask cucu". | Malaysian elders are the top target of phone scams |
| 🆘 **SOS** | Sends location to all family and calls the first family member. | Falls, getting lost, emergencies |

**Later daily tools:** medicine reminders (photo of the pill, spoken reminder, family sees missed doses), phone check-up (storage, battery, volume, with an auto-fix), lunar calendar date and festivals (农历, 初一十五), "find my photos" by voice.

### Later ideas (after finals)
- Passive scam warning when a suspicious message is opened (needs proper consent design).
- Community recipe library shared between families.
- More languages and dialects (Hokkien, Cantonese, Kadazan, Iban).
- Proper privacy controls and consent flow.
- Play Store release once the accessibility policy review is planned.

## 5. Who uses what

| Person | Uses | Needs |
|--------|------|-------|
| Grandma / grandpa (elder) | CucuTech website (home-screen icon); helper app optional | Big tiles, voice, huge text, one step at a time, nothing scary |
| Me / family (cucu) | CucuTech website (family view); Family mode in the helper app if used | Set up the elder's account, answer help requests, see where they get stuck |

## 6. Elder UX principles (non-negotiable)

These apply to the website as much as the app: on the website "one button" means one clear action per screen (the next step), text ≥ 24px, buttons ≥ 64px, every step read aloud, and Back + Ask for help always visible.

1. **One button.** Elder mode has a single entry point: the floating button opens just **Close** and **Help me**; everything else is asked for by voice (or happens by itself: silence reads the screen). No menus, no settings; family sets everything up. (Changed 27 Nov from "Help me + 6 tiles" after watching grandpa use it.)
2. **Voice first.** They speak, never type. Every instruction is also spoken aloud.
3. **One instruction at a time.** Short sentences, 24sp+ text, high contrast, a "say it again" button.
4. **No hidden gestures.** Long-press and swipe are shown with an animated hand, or done for them.
5. **Nothing scary.** Deletes always ask with a big Yes/No and show what will be deleted. "Stop" and "Call cucu" are always visible.
6. **Their language, their words.** Use everyday words, not tech words ("the green chat app", not "WhatsApp application").
7. **Never blame.** Wrong tap = "That's okay, let's go back," never "Error".
8. **Test with them.** Every screen is tried by grandma or grandpa before it is called done.

## 7. Pitch (draft)

> "My grandparents are both over 80. Every week they ask me how to delete a chat or free up storage, and honestly, I'm not always patient. So I built CucuTech: a patient grandchild on the web. Grandma tells it she has an Honor phone, taps 'Delete a chat', and gets the steps for *her* phone, tested on her phone (when I asked ChatGPT the same thing, [N] of its steps didn't exist on an Honor), one at a time, with the button circled on a real Honor screenshot and read to her in Mandarin. When she's stuck, she presses 'Ask about this step' and the AI already knows exactly where she is. When it can't help, it asks me. No install, no scary permissions. And for families who want more, an optional helper app points at the real button on her screen. Grandma used it this week to [real result]."

## 8. Success measures for the demo

- Grandma or grandpa completes at least 3 real tasks on their own with CucuTech.
- Time to finish a task, compared with asking me.
- Number of "call cucu" escalations dropping over the week.
- A real quote from them, in their language, with a translation.
