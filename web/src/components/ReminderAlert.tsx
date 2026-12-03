import { useEffect, useRef, useState } from "react";
import { AlarmClock, Check, Volume2 } from "lucide-react";
import { useApp } from "../lib/app.tsx";
import { dateKey, forDay, ringAt, type Reminder } from "../lib/reminders.ts";
import { KIND_ICON, KIND_TONE, reminderSentence } from "../lib/reminderText.ts";
import { doneOn, loadReminders, REMINDERS_EVENT, setDone, snooze, snoozedUntil } from "../lib/store.ts";
import { speak } from "../lib/speech.ts";

/** How long after its time a missed reminder still pops up. */
const SHOW_FOR_MS = 60 * 60_000;

/** The reminder that is due now: rung, not done, not snoozed, and not added after its time today. */
function dueNow(now: Date): Reminder | null {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const key = dateKey(day);
  const done = doneOn(key);
  return (
    forDay(loadReminders(), day).find((r) => {
      const at = ringAt(r, day).getTime();
      return now.getTime() >= at && now.getTime() < at + SHOW_FOR_MS && !done.includes(r.id) && snoozedUntil(r.id, key) <= now.getTime() && r.createdAt < at;
    }) ?? null
  );
}

/**
 * Pops up a due reminder anywhere on the site while it is open, and reads it aloud. The website
 * cannot ring when the browser is closed; the CucuHelp app does that with real phone alarms.
 */
export function ReminderAlert() {
  const { t, lang } = useApp();
  const [due, setDue] = useState<Reminder | null>(null);
  const spokenFor = useRef("");

  useEffect(() => {
    const check = () => setDue(dueNow(new Date()));
    check();
    const timer = setInterval(check, 20_000);
    window.addEventListener(REMINDERS_EVENT, check);
    return () => {
      clearInterval(timer);
      window.removeEventListener(REMINDERS_EVENT, check);
    };
  }, []);

  const sentence = due ? reminderSentence(t, due) : "";
  useEffect(() => {
    const key = due ? `${due.id}@${dateKey(new Date())}` : "";
    // Speak once per showing. Browsers may block speech before the first tap on the page.
    if (due && spokenFor.current !== key) {
      spokenFor.current = key;
      speak(sentence, lang);
    }
  }, [due, sentence, lang]);

  if (!due) return null;
  const Icon = KIND_ICON[due.kind] ?? KIND_ICON.other;
  const key = dateKey(new Date());

  return (
    <div className="sheet-backdrop alert-backdrop">
      <div className="alert-card" role="alertdialog" aria-modal="true" aria-labelledby="rem-alert-text">
        <span className="badge badge-warn">
          <AlarmClock aria-hidden />
          {t("rem_label")}
        </span>
        <span className={`icon-chip icon-chip-lg ${KIND_TONE[due.kind] ?? ""}`} aria-hidden>
          <Icon />
        </span>
        <p className="alert-text" id="rem-alert-text">
          {sentence}
        </p>
        <button className="btn btn-primary btn-lg btn-block" onClick={() => setDone(due.id, key, true)} autoFocus>
          <Check aria-hidden />
          {t("cal_mark_done")}
        </button>
        <button className="btn btn-secondary btn-block" onClick={() => snooze(due.id, key, 10)}>
          <AlarmClock aria-hidden />
          {t("rem_btn_later")}
        </button>
        <button className="btn btn-ghost btn-block" onClick={() => speak(sentence, lang)}>
          <Volume2 aria-hidden />
          {t("say_again")}
        </button>
      </div>
    </div>
  );
}
