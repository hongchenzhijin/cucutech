<p align="center">
  <img src="docs/readme/cover.jpg" alt="CucuTech: “Where do I tap?” in English, Chinese, Malay and Tamil, beside three phones: the CucuTech home screen, CucuTech circling Map inside Grab, and a chat answer with the WhatsApp chat to hold circled" width="100%">
</p>

<h1 align="center">CucuTech</h1>

<p align="center">
  <a href="https://ilmu-b34ed.web.app"><img alt="Try it in your browser" src="https://img.shields.io/badge/Try_it-in_your_browser-1d5b3f?style=for-the-badge"></a>
  <a href="docs/demo/cucutech-demo.mp4"><img alt="Watch the web and Android demo" src="https://img.shields.io/badge/Watch-the_demo-e46f0c?style=for-the-badge"></a>
  <a href="android/"><img alt="CucuHelp Android helper" src="https://img.shields.io/badge/Android-CucuHelp_helper-2a7550?style=for-the-badge"></a>
</p>

<p align="center">中文 · Bahasa Melayu · தமிழ் · English<br><sub>Built for the <b>ILMUcode · Jom Bina Hackathon</b></sub></p>

---

“Which button do I press?” CucuTech helps grandparents answer that question on their own phones. They can ask out loud in **Mandarin, Bahasa Melayu, Tamil or English**, follow a pictured guide one step at a time, or use the optional **CucuHelp** Android app to see where to tap inside another app. *Cucu* means “grandchild” in Malay.

<p align="center">
  <img src="docs/readme/demo.gif" alt="30-second demo: a grandmother asks why she can’t see the bin, asks for bigger text, and checks whether a parcel SMS is a scam" width="800">
</p>

## What it does

- 🗣️ **Ask in your own words.** Speak, type or send a photo, in four languages. Every answer is read aloud.
- 📱 **See your own phone.** Each step is drawn as your phone and your apps look, with the button to press circled.
- 👆 **Help inside real apps.** On Android, CucuHelp circles the button in WhatsApp, Grab and other apps, and can do the tap for you.
- 🛡️ **Scam check.** Send a photo of a strange message. CucuTech names the warning sign and tells you to ask family.

## On the web · From a question to the next tap

| Ask in your own words | Follow one step | Get help where you’re stuck |
| :--- | :--- | :--- |
| ![CucuTech home in Mandarin with a large microphone, typing and photo buttons](docs/readme/home.png) | ![Step two of the WhatsApp guide, with a read-aloud button and an illustrated chat list](docs/readme/guide.png) | ![CucuTech highlighting the chat to press and hold in its answer](docs/readme/ask.png) |
| Press the microphone and ask “How do I delete a WhatsApp chat?” Typing and photos work too. | Read or listen to the instruction. Here the guide says to hold the chat for two seconds. Tap **I’m done** when you’re ready. | If the bin hasn’t appeared, ask about this step and add a photo. In this demo, CucuTech points back to the long press the user missed. |

The screenshots show the Mandarin web interface. The smaller phone pictures **inside** the guide are illustrations. Choose a phone brand during setup to see brand-specific instructions where available.

## Two more moments from the demo

| “Can I tap this parcel link?” | “I want to pin a WhatsApp chat.” |
| :--- | :--- |
| <img src="docs/readme/scam.png" width="250" alt="Web chat showing a sample parcel message and a warning in Mandarin to avoid its link"> | <img src="docs/readme/helper.png" width="250" alt="Real Android capture with the WhatsApp pin circled above the CucuHelp instruction card"> |
| **Photo questions on the web.** The user uploads a sample delivery SMS. ILMU reads it and warns them to leave the link alone. They can replay the answer aloud. | **On-screen help on Android.** After the user selects a chat, CucuHelp circles the pin in WhatsApp. The user can hear the step again, ask for help with the tap, call family or stop. The chat list is blurred for privacy. |

## Safe by design

- CucuTech never asks for, repeats or uses passwords, PINs or OTP codes. If one shows up in a photo, it is not read back.
- It won’t walk anyone through sending money in banking or e-wallet apps. It suggests asking a family member instead.
- It never draws payment or card screens, and the AI key stays on the server.

## Try it in a minute

1. Open the [web app](https://ilmu-b34ed.web.app), choose your language and phone, and pick a comfortable text size.
2. Open **Guides** and choose **Bigger text** to try a task on your phone. Other guides cover WhatsApp video calls, pinning chats and clearing its cache.
3. For a photo question, use the [sample parcel SMS](docs/demo/q3-parcel-scam-sms.png) and ask “Is it safe to tap this link?”
4. To try guidance over another app, open the **CucuHelp** card on the home page of an Android phone. Download the helper and enable its accessibility service during setup.

## For developers

| Part | What runs there |
| :--- | :--- |
| [Web app](web/) | React, TypeScript and Vite power the mobile interface, illustrated guides, chat and daily reminders. |
| [AI proxy](functions/) | The Cloudflare Worker handles ILMU chat, image questions, speech recognition and read-aloud. The provider key stays on the server. Tamil voice support uses the device’s speech services. |
| [Android helper](android/) | Kotlin and an accessibility service power the floating help button, spoken steps and on-screen highlights. |

<details>
<summary><b>Run the website locally</b></summary>

From the repository root:

```sh
cd web
npm install
npm run dev
```

Open the local URL printed by Vite. For a ready-made English demo profile, append `/?demo=honor&lang=en`. The guides work locally. To enable ILMU responses and voice, configure the server using [the proxy environment example](functions/.env.example).

</details>
