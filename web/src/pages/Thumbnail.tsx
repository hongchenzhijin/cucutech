// Localhost only (#/thumb): the 1920×1080 cover picture for the README and the hackathon submission.
// Left phone: the real chat page (#/thumb?part=chat, in an iframe) answering a sample Grab question.
// Right phone: a real screenshot of CucuTech helping inside Grab (thumb-grab.jpg, the balance blurred).
// Re-render it with docs/demo/render-thumbnail.ps1.
import type { ChatResponse } from "../shared/types.ts";
import { parseScreen } from "../shared/mockScreen.ts";
import { ChatPage } from "./ChatPage.tsx";
import { seedChat } from "../components/ChatPanel.tsx";
import grabShot from "./thumb-grab.jpg";

const QUESTION = "How do I call a Grab to the clinic?";

const ANSWER: ChatResponse = {
  reply: "Here is how to book a Grab car, one step at a time.",
  steps: [
    {
      say: "Tap Grab, the green square with the word “Grab”.",
      gesture: "tap",
      screen: parseScreen({
        layout: "home",
        items: [
          { label: "WhatsApp", app: "whatsapp" }, { label: "Grab", app: "grab" }, { label: "YouTube", app: "youtube" },
          { label: "Facebook", app: "facebook" }, { label: "Shopee", app: "shopee" }, { label: "TikTok", app: "tiktok" },
        ],
        target: { area: "items", index: 1 },
      }),
    },
    { say: "Press “Car”.", gesture: "tap" },
    { say: "Tap “Where to?”.", gesture: "tap" },
    { say: "Type the clinic's name.", gesture: "type" },
    { say: "Tap the clinic in the list.", gesture: "tap" },
    { say: "Press “Choose this pickup”.", gesture: "tap" },
    { say: "Check the price, then press “Book Standard”.", gesture: "tap" },
  ],
  actions: [],
  source: "general",
  testedOnPhone: false,
  confidence: 0.9,
  mode: "ai",
};

const CSS = `
.thumb { position: fixed; inset: 0; width: 1920px; height: 1080px; overflow: hidden; background: #1d5b3f; color: #f8f4ec;
  font-family: var(--font), "Microsoft YaHei", "Nirmala UI", sans-serif; }
.thumb::before { content: ""; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(1000px 760px at 74% 52%, #2a7550 0%, transparent 70%), radial-gradient(700px 500px at 0% 100%, #123d2a 0%, transparent 70%); }
.thumb-left { position: absolute; left: 110px; top: 92px; bottom: 84px; width: 840px; display: flex; flex-direction: column; }
.thumb-event { align-self: flex-start; font-size: 24px; font-weight: 600; color: #ffd3a8; border: 2px solid #ffd3a866; border-radius: 999px; padding: 6px 20px; }
.thumb-brand { display: flex; align-items: center; gap: 20px; margin-top: 34px; font-size: 44px; font-weight: 800; letter-spacing: -0.01em; }
.thumb-brand img { width: 76px; height: 76px; border-radius: 18px; box-shadow: 0 0 0 3px #f8f4ec33; }
.thumb-q { margin: 44px 0 0; padding: 0; list-style: none; line-height: 1.06; }
.thumb-q li { font-weight: 800; letter-spacing: -0.02em; }
.thumb-q li:nth-child(1) { font-size: 104px; }
.thumb-q li:nth-child(2) { font-size: 80px; color: #f8f4ecd9; margin-top: 12px; }
.thumb-q li:nth-child(3) { font-size: 54px; color: #f8f4ecb3; margin-top: 16px; font-weight: 700; }
.thumb-q li:nth-child(4) { font-size: 44px; color: #f8f4ec8c; margin-top: 12px; font-weight: 700; }
.thumb-a { margin: auto 0 0; font-size: 40px; line-height: 1.3; font-weight: 600; }
.thumb-a b { color: #ffb36b; }
.thumb-foot { margin-top: 26px; display: flex; gap: 12px; flex-wrap: wrap; font-size: 25px; color: #d5e8dc; }
.thumb-foot span { border: 2px solid #f8f4ec40; border-radius: 999px; padding: 8px 18px; }

.thumb-phone { position: absolute; width: 400px; padding: 10px; border-radius: 44px; background: #1d2521; box-shadow: 0 40px 70px #0b2a1c99, inset 0 0 0 2px #3a4540; }
.thumb-phone.chat { left: 990px; top: 150px; transform: rotate(-4deg); }
.thumb-phone.real { left: 1450px; top: 70px; transform: rotate(4deg); }
.thumb-phone.real .thumb-screen { height: 786px; }
.thumb-screen { position: relative; height: 720px; border-radius: 34px; overflow: hidden; background: #f8f4ec; }
.thumb-screen iframe { display: block; width: 380px; height: 720px; border: 0; }
.thumb-screen img { display: block; width: 380px; }
.thumb-label { position: absolute; z-index: 3; font-size: 32px; font-weight: 700; line-height: 1.25; padding: 18px 26px; border-radius: 26px; box-shadow: 0 22px 44px #0b2a1c80; }
.thumb-label small { display: block; font-size: 22px; font-weight: 500; opacity: 0.9; }
.thumb-label.chat { left: 960px; top: 900px; background: #f8f4ec; color: #1b2620; border-top-left-radius: 8px; }
.thumb-label.real { left: 1500px; top: 900px; white-space: nowrap; background: #e46f0c; color: #fff; border-top-right-radius: 8px; }
`;

export function Thumbnail() {
  // The left phone's iframe loads this same page with part=chat: the chat page with the sample answer.
  if (new URLSearchParams(location.hash.split("?")[1] ?? "").get("part") === "chat") {
    seedChat("home", [{ role: "user", text: QUESTION }, { role: "assistant", text: ANSWER.reply, response: ANSWER }]);
    return <ChatPage />;
  }
  return (
    <div className="thumb">
      <style>{CSS}</style>
      <section className="thumb-left">
        <span className="thumb-event">ILMUcode: Jom Bina Hackathon</span>
        <div className="thumb-brand"><img src="/icon.svg" alt="" />CucuTech</div>
        <ul className="thumb-q">
          <li lang="en">Where do I tap?</li>
          <li lang="zh">要按哪里？</li>
          <li lang="ms">Nak tekan mana?</li>
          <li lang="ta">எதை அழுத்த வேண்டும்?</li>
        </ul>
        <p className="thumb-a">Patient phone help for Malaysian grandparents, <b>one tap at a time</b>.</p>
        <div className="thumb-foot"><span>Chinese, Malay, Tamil, English</span><span>Voice and big text</span><span>Scam check</span></div>
      </section>

      <div className="thumb-phone chat">
        <div className="thumb-screen">
          <iframe title="CucuTech chat" src="/?demo=honor&lang=en#/thumb?part=chat" />
        </div>
      </div>
      <div className="thumb-phone real">
        <div className="thumb-screen">
          <img src={grabShot} alt="CucuTech circling Map in the Grab app, with its helper card below" />
        </div>
      </div>
      <div className="thumb-label chat">Ask in your own words<small>Every step drawn on your phone</small></div>
      <div className="thumb-label real">On your real screen<small>CucuTech helping inside Grab</small></div>
    </div>
  );
}
