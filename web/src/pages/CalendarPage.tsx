import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Clock, Pencil, Plus, Stethoscope, Trash2, Volume2 } from "lucide-react";
import type { StringKey } from "../i18n/strings.ts";
import { go, useApp } from "../lib/app.tsx";
import { addDays, comingAppointments, dateKey, forDay, KINDS, newId, parseKey, PRESET_TIMES, validTime, WEEK_ORDER, type Reminder, type ReminderKind, type Repeat } from "../lib/reminders.ts";
import { clockText, dayName, KIND_ICON, KIND_TONE, longDate, repeatText, weekdayShort } from "../lib/reminderText.ts";
import { deleteReminder, doneOn, loadReminders, REMINDERS_EVENT, saveReminder, setDone } from "../lib/store.ts";
import { speak } from "../lib/speech.ts";
import { MicButton } from "../components/MicButton.tsx";

/** Re-renders when reminders change anywhere on the page (the due alert ticks one off, another tab saves). */
export function useRemindersTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener(REMINDERS_EVENT, on);
    window.addEventListener("storage", on);
    const timer = setInterval(on, 60_000); // "Next:" moves on as the day goes by.
    return () => {
      window.removeEventListener(REMINDERS_EVENT, on);
      window.removeEventListener("storage", on);
      clearInterval(timer);
    };
  }, []);
  return tick;
}

/**
 * "My day": one day at a time with big Day before / Next day buttons (no swiping, no month grid),
 * the day's medicine, appointments and exercise, and the appointments coming up (docs/DESIGN.md §18).
 */
export function CalendarPage({ startDay }: { startDay?: string | null }) {
  const { t, lang } = useApp();
  useRemindersTick();
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const [dayKey, setDayKey] = useState(() => (startDay && /^\d{4}-\d{2}-\d{2}$/.test(startDay) ? startDay : dateKey(today)));
  const [editing, setEditing] = useState<Reminder | "new" | null>(null);
  const day = parseKey(dayKey);
  const isToday = dayKey === dateKey(today);
  const all = loadReminders();
  const items = forDay(all, day);
  const done = doneOn(dayKey);
  const canTick = dayKey <= dateKey(today);

  if (editing) return <ReminderEditor initial={editing === "new" ? null : editing} defaultDay={dayKey} onClose={() => setEditing(null)} />;

  function readDay() {
    const parts = items.map((r) => t("cal_said_item", { time: clockText(t, r.time), title: r.title }) + (done.includes(r.id) ? t("cal_said_done") : ""));
    speak(items.length ? `${t("cal_said_intro", { day: dayName(t, lang, day, today) })} ${parts.join(" ")}` : t("cal_empty"), lang);
  }

  const coming = comingAppointments(all, today).filter((c) => dateKey(c.day) !== dayKey).slice(0, 5);

  return (
    <main className="page calendar">
      <div className="guide-top">
        <button className="btn btn-ghost" onClick={() => go("#/")}>
          <ArrowLeft aria-hidden />
          {t("home")}
        </button>
      </div>
      <h1>{t("cal_title")}</h1>

      <section className="day-card" aria-live="polite">
        <div className="day-name">{dayName(t, lang, day, today)}</div>
        <div className="day-date">{longDate(lang, day)}</div>
        <div className="day-nav">
          <button className="btn btn-ghost btn-grow" onClick={() => setDayKey(dateKey(addDays(day, -1)))}>
            <ChevronLeft aria-hidden />
            {t("cal_prev")}
          </button>
          <button className="btn btn-ghost btn-grow" onClick={() => setDayKey(dateKey(addDays(day, 1)))}>
            {t("cal_next")}
            <ChevronRight aria-hidden />
          </button>
        </div>
        {!isToday && (
          <button className="btn btn-secondary btn-block" onClick={() => setDayKey(dateKey(today))}>
            {t("cal_back_today")}
          </button>
        )}
      </section>

      {items.length === 0 ? (
        <p className="muted">{t("cal_empty")}</p>
      ) : (
        <>
          <button className="btn btn-help btn-block" onClick={readDay}>
            <Volume2 aria-hidden />
            {t("cal_read")}
          </button>
          <ul className="agenda">
            {items.map((r) => (
              <li key={r.id}>
                <ReminderCard r={r} done={done.includes(r.id)} canTick={canTick} onToggle={() => setDone(r.id, dayKey, !done.includes(r.id))} onEdit={() => setEditing(r)} />
              </li>
            ))}
          </ul>
        </>
      )}

      <button className="btn btn-primary btn-lg btn-block" onClick={() => setEditing("new")}>
        <Plus aria-hidden />
        {t("cal_add")}
      </button>

      {coming.length > 0 && (
        <section className="stack">
          <h2>{t("cal_coming")}</h2>
          {coming.map(({ day: d, r }) => (
            <button key={r.id} className="coming-row" onClick={() => setDayKey(dateKey(d))}>
              <span className="icon-chip tone-appointment" aria-hidden>
                <Stethoscope />
              </span>
              <span className="coming-text">
                <span className="coming-when">
                  {dayName(t, lang, d, today)} · {longDate(lang, d)} · {clockText(t, r.time)}
                </span>
                <span className="coming-title">{r.title}</span>
              </span>
              <ChevronRight className="guide-row-go" aria-hidden />
            </button>
          ))}
        </section>
      )}

      <p className="hint">{t("cal_local_note")}</p>
    </main>
  );
}

function ReminderCard({ r, done, canTick, onToggle, onEdit }: { r: Reminder; done: boolean; canTick: boolean; onToggle: () => void; onEdit: () => void }) {
  const { t, lang } = useApp();
  const Icon = KIND_ICON[r.kind] ?? KIND_ICON.other;
  return (
    <article className="reminder" data-done={done}>
      <div className="reminder-head">
        <span className={`icon-chip ${KIND_TONE[r.kind] ?? ""}`} aria-hidden>
          <Icon />
        </span>
        <div className="reminder-text">
          <span className="reminder-time">{clockText(t, r.time)}</span>
          <span className="reminder-title">{r.title}</span>
        </div>
      </div>
      {r.note && <p>{r.note}</p>}
      <p className="muted">{repeatText(t, lang, r)}</p>
      <div className="row-wrap">
        {canTick && (
          <button className={`btn btn-grow ${done ? "btn-secondary" : "btn-primary"}`} aria-pressed={done} onClick={onToggle}>
            <Check aria-hidden />
            {t(done ? "cal_done" : "cal_mark_done")}
          </button>
        )}
        <button className="btn btn-ghost" onClick={onEdit}>
          <Pencil aria-hidden />
          {t("cal_edit")}
        </button>
      </div>
    </article>
  );
}

type Step = "kind" | "title" | "time" | "repeat" | "note";
const STEPS: Step[] = ["kind", "title", "time", "repeat", "note"];

/** Add or change a reminder, one question per screen (same order as the helper app). */
function ReminderEditor({ initial, defaultDay, onClose }: { initial: Reminder | null; defaultDay: string; onClose: () => void }) {
  const { t, lang } = useApp();
  const [step, setStep] = useState<Step>(initial ? "title" : "kind");
  const [kind, setKind] = useState<ReminderKind>(initial?.kind ?? "medicine");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [time, setTime] = useState(initial?.time ?? "08:00");
  const [repeat, setRepeat] = useState<Repeat>(initial?.repeat ?? "daily");
  const [days, setDays] = useState<number[]>(initial?.days ?? [parseKey(defaultDay).getDay()]);
  const [date, setDate] = useState(initial?.date ?? defaultDay);
  const [note, setNote] = useState(initial?.note ?? "");
  const [micNote, setMicNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const i = STEPS.indexOf(step);

  const canGoOn =
    (step !== "title" || title.trim().length > 0) &&
    (step !== "time" || validTime(time)) &&
    (step !== "repeat" || (repeat !== "weekly" || days.length > 0) && (repeat !== "once" || /^\d{4}-\d{2}-\d{2}$/.test(date)));

  function save() {
    saveReminder({
      id: initial?.id ?? newId(),
      kind,
      title: title.trim(),
      time,
      repeat,
      days: repeat === "weekly" ? [...days].sort() : undefined,
      date: repeat === "once" ? date : undefined,
      note: note.trim() || undefined,
      createdAt: initial?.createdAt ?? Date.now(),
    });
    onClose();
  }

  const suggestions = t(`sug_${kind}` as StringKey).split("|");

  return (
    <main className="page signup editor">
      <div className="signup-top">
        <button className="btn btn-ghost" onClick={() => (i === 0 || (initial && step === "title") ? onClose() : setStep(STEPS[i - 1]))}>
          <ArrowLeft aria-hidden />
          {i === 0 || (initial && step === "title") ? t("ed_cancel") : t("back")}
        </button>
        <div className="progress signup-progress" aria-hidden>
          <div className="progress-bar" style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>

      {step === "kind" && (
        <section>
          <h1>{t("ed_kind_q")}</h1>
          <div className="choice-list">
            {KINDS.map((k) => {
              const Icon = KIND_ICON[k];
              return (
                <button
                  key={k}
                  className="choice"
                  aria-pressed={k === kind}
                  onClick={() => {
                    if (k !== kind) {
                      setKind(k);
                      // Appointments are usually one day; medicine and exercise every day.
                      setRepeat(k === "appointment" ? "once" : "daily");
                      setTitle("");
                    }
                    setStep("title");
                  }}
                >
                  <span className={`icon-chip ${KIND_TONE[k]}`} aria-hidden>
                    <Icon />
                  </span>
                  <span>{t(`kind_${k}` as StringKey)}</span>
                  <span className="choice-mark" aria-hidden>
                    {k === kind && <Check />}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {step === "title" && (
        <section>
          <h1>{t("ed_title_q")}</h1>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("ed_title_ph")} maxLength={60} aria-label={t("ed_title_q")} />
          <div className="row-wrap">
            <MicButton onText={(s) => setTitle(s.slice(0, 60))} onNote={setMicNote} />
          </div>
          {micNote && <p className="note">{micNote}</p>}
          <div className="chips">
            {suggestions.map((s) => (
              <button key={s} className="chip" aria-pressed={s === title} onClick={() => setTitle(s)}>
                {s === title && <Check aria-hidden />}
                {s}
              </button>
            ))}
          </div>
        </section>
      )}

      {step === "time" && (
        <section>
          <h1>{t("ed_time_q")}</h1>
          {validTime(time) && <p className="big-time">{clockText(t, time)}</p>}
          {kind === "appointment" && <p className="muted">{t("ed_time_appt_note")}</p>}
          <div className="time-grid">
            {PRESET_TIMES.map((p) => (
              <button key={p} className="chip" aria-pressed={p === time} onClick={() => setTime(p)}>
                {p === time && <Check aria-hidden />}
                {clockText(t, p)}
              </button>
            ))}
          </div>
          <label className="field">
            <span className="field-label">
              <Clock aria-hidden className="inline-icon" /> {t("ed_time_other")}
            </span>
            <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </section>
      )}

      {step === "repeat" && (
        <section>
          <h1>{t("ed_repeat_q")}</h1>
          <div className="choice-list">
            {(["daily", "weekly", "once"] as Repeat[]).map((v) => (
              <button key={v} className="choice" aria-pressed={v === repeat} onClick={() => setRepeat(v)}>
                <span>{t(`ed_repeat_${v}` as StringKey)}</span>
                <span className="choice-mark" aria-hidden>
                  {v === repeat && <Check />}
                </span>
              </button>
            ))}
          </div>
          {repeat === "weekly" && (
            <div className="chips" role="group" aria-label={t("ed_repeat_weekly")}>
              {WEEK_ORDER.map((d) => {
                const on = days.includes(d);
                return (
                  <button key={d} className="chip" aria-pressed={on} onClick={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])}>
                    {on && <Check aria-hidden />}
                    {weekdayShort(lang, d)}
                  </button>
                );
              })}
            </div>
          )}
          {repeat === "once" && (
            <label className="field">
              <span className="field-label">{t("ed_pick_date")}</span>
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              {/^\d{4}-\d{2}-\d{2}$/.test(date) && <span className="hint">{longDate(lang, parseKey(date))}</span>}
            </label>
          )}
        </section>
      )}

      {step === "note" && (
        <section>
          <h1>{t("ed_note_q")}</h1>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("ed_note_ph")} maxLength={120} aria-label={t("ed_note_q")} />
        </section>
      )}

      {step !== "kind" && (
        <div className="form-actions">
          {initial && step !== "note" && canGoOn && (
            <button className="btn btn-secondary" onClick={save}>
              <Check aria-hidden />
              {t("ed_save")}
            </button>
          )}
          {step === "note" ? (
            <button className="btn btn-primary btn-lg" onClick={save}>
              <Check aria-hidden />
              {t("ed_save")}
            </button>
          ) : (
            <button className="btn btn-primary" disabled={!canGoOn} onClick={() => setStep(STEPS[i + 1])}>
              {t("next")}
              <ArrowRight aria-hidden />
            </button>
          )}
        </div>
      )}

      {initial &&
        (confirmDelete ? (
          // Deleting always asks first (CLAUDE.md rule 4), and says what will go.
          <div className="warn confirm" role="alertdialog" aria-label={t("ed_delete")}>
            <p>{t("ed_delete_q", { title: initial.title })}</p>
            <div className="row-wrap">
              <button
                className="btn btn-danger"
                onClick={() => {
                  deleteReminder(initial.id);
                  onClose();
                }}
              >
                <Trash2 aria-hidden />
                {t("ed_yes_delete")}
              </button>
              <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
                {t("ed_no")}
              </button>
            </div>
          </div>
        ) : (
          <button className="btn btn-danger" style={{ alignSelf: "flex-start" }} onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden />
            {t("ed_delete")}
          </button>
        ))}
    </main>
  );
}
