import { useRef, useState } from "react";
import { BookOpen, CalendarDays, ImagePlus, Keyboard, Settings } from "lucide-react";
import { go, useApp } from "../lib/app.tsx";
import { shrinkPhoto } from "../lib/chatApi.ts";
import { dateKey, forDay } from "../lib/reminders.ts";
import { clockText } from "../lib/reminderText.ts";
import { doneOn, loadReminders } from "../lib/store.ts";
import { handOffToChat } from "../components/ChatPanel.tsx";
import { MicButton } from "../components/MicButton.tsx";
import { ApkCard } from "../components/ApkCard.tsx";
import { useRemindersTick } from "./CalendarPage.tsx";

/**
 * Home page (PLAN.md D41, picked 3 Dec in tools/home-picker):
 * logo + greeting with a My day tile beside them; an ask box (round "Press and speak" button, Type and Photo; each
 * opens the chat page with what she said or picked); the CucuHelp app card; Guides and Settings at the bottom.
 * One colour family (green on cream); orange only for the ring that marks "tap here", as on the guide screenshots.
 */
export function Home() {
  const { t, profile } = useApp();
  const [note, setNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  if (!profile) return null;

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    try {
      handOffToChat({ photo: await shrinkPhoto(file) });
      go("#/chat");
    } catch {
      /* not an image: stay here */
    }
  }

  return (
    <main className="page home">
      <header className="home-head">
        <div className="home-hello">
          <a className="brand" href="#/" aria-label="CucuTech">
            <img src="/icon.svg" alt="" width={36} height={36} />
            <span className="brand-name">CucuTech</span>
          </a>
          <h1>{profile.name ? t("hello_name", { name: profile.name }) : t("hello")}</h1>
          <p className="muted">{t("what_help")}</p>
        </div>
        <DayTile />
      </header>

      <section className="ask-box">
        <MicButton
          big
          onText={(text) => {
            handOffToChat({ question: text });
            go("#/chat");
          }}
          onNote={setNote}
        />
        {note && (
          <p className="note center-text" role="status">
            {note}
          </p>
        )}
        <div className="home-pair">
          <button
            className="btn btn-secondary"
            onClick={() => {
              handOffToChat({ type: true });
              go("#/chat");
            }}
          >
            <Keyboard aria-hidden />
            {t("type_instead")}
          </button>
          <button className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            <ImagePlus aria-hidden />
            {t("photo_send")}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void pickPhoto(e.target.files?.[0])} />
        </div>
      </section>

      <ApkCard showcase />

      <nav className="home-pair home-more">
        <button className="btn btn-ghost" onClick={() => go("#/guides")}>
          <BookOpen aria-hidden />
          {t("all_guides")}
        </button>
        <button className="btn btn-ghost" onClick={() => go("#/settings")}>
          <Settings aria-hidden />
          {t("settings")}
        </button>
      </nav>
    </main>
  );
}

/** Top right: the way into My day, with the next thing still to do today. */
function DayTile() {
  const { t } = useApp();
  useRemindersTick();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const done = doneOn(dateKey(today));
  // Still "next" until 30 minutes after its time, unless ticked off.
  const mins = Math.max(0, now.getHours() * 60 + now.getMinutes() - 30);
  const from = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  const next = forDay(loadReminders(), today).find((r) => !done.includes(r.id) && r.time >= from);
  return (
    <button className="day-tile" onClick={() => go("#/calendar")}>
      <CalendarDays aria-hidden />
      <b>{t("cal_title")}</b>
      {next ? (
        <span className="day-tile-next">
          <span>{clockText(t, next.time)}</span>
          <span className="day-tile-what">{next.title}</span>
        </span>
      ) : (
        <span className="day-tile-next">{t("cal_tile_none")}</span>
      )}
    </button>
  );
}
