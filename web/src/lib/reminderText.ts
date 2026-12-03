// How reminders are said and shown, in the user's language. Same sentences as the helper app.
import { Bell, Footprints, Pill, Stethoscope, type LucideIcon } from "lucide-react";
import type { Lang } from "../shared/types.ts";
import type { StringKey } from "../i18n/strings.ts";
import { addDays, dateKey, WEEK_ORDER, type Reminder, type ReminderKind } from "./reminders.ts";

type T = (key: StringKey, vars?: Record<string, string | number>) => string;

const LOCALE: Record<Lang, string> = { zh: "zh-CN", ms: "ms-MY", ta: "ta-IN", en: "en-GB" };

export const KIND_ICON: Record<ReminderKind, LucideIcon> = { medicine: Pill, appointment: Stethoscope, exercise: Footprints, other: Bell };
export const KIND_TONE: Record<ReminderKind, string> = { medicine: "tone-medicine", appointment: "tone-appointment", exercise: "tone-exercise", other: "tone-help" };

/** "早上 8:00", "9:00 malam": 21:00 is easier to read with the part of the day beside it. */
export function clockText(t: T, time: string): string {
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const period = h >= 5 && h <= 11 ? "period_morning" : h <= 13 && h >= 12 ? "period_noon" : h >= 14 && h <= 17 ? "period_afternoon" : h >= 18 && h <= 19 ? "period_evening" : "period_night";
  return t("clock", { period: t(period), time: `${h}:${String(m).padStart(2, "0")}` });
}

export function dayName(t: T, lang: Lang, day: Date, today: Date): string {
  const k = dateKey(day);
  if (k === dateKey(today)) return t("cal_today");
  if (k === dateKey(addDays(today, 1))) return t("cal_tomorrow");
  if (k === dateKey(addDays(today, -1))) return t("cal_yesterday");
  return day.toLocaleDateString(LOCALE[lang], { weekday: "long" });
}

export function longDate(lang: Lang, day: Date): string {
  return day.toLocaleDateString(LOCALE[lang], { day: "numeric", month: "long", year: "numeric" });
}

/** 0 = Sunday … 6 = Saturday → "周一", "Isn", "Mon". 4 Jan 2026 was a Sunday. */
export function weekdayShort(lang: Lang, d: number): string {
  return new Date(2026, 0, 4 + d).toLocaleDateString(LOCALE[lang], { weekday: "short" });
}

export function repeatText(t: T, lang: Lang, r: Reminder): string {
  if (r.repeat === "once") return t("cal_once");
  if (r.repeat === "weekly") return t("cal_some_days", { days: WEEK_ORDER.filter((d) => r.days?.includes(d)).map((d) => weekdayShort(lang, d)).join(", ") });
  return t("cal_every_day");
}

/** "8:00 了，该吃药了：降血压药。饭后吃。" */
export function reminderSentence(t: T, r: Reminder): string {
  const [h, m] = r.time.split(":").map(Number);
  const time = `${h}:${String(m).padStart(2, "0")}`;
  const key = ({ medicine: "rem_say_medicine", appointment: "rem_say_appointment", exercise: "rem_say_exercise", other: "rem_say_other" } as const)[r.kind];
  const main = t(key, { time, title: r.title });
  return r.note?.trim() ? `${main} ${r.note.trim()}` : main;
}
