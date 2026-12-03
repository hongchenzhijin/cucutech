// Reminders: medicine, appointments, exercise (docs/DESIGN.md §18).
// Same JSON shape and rules as the helper app's android/.../reminder/Reminder.kt, so both can
// later share one Firestore collection. Dates are the phone's local dates as "YYYY-MM-DD".

export type ReminderKind = "medicine" | "appointment" | "exercise" | "other";
export type Repeat = "daily" | "weekly" | "once";

export interface Reminder {
  id: string;
  kind: ReminderKind;
  /** In the elder's words: "降血压药", "Dr Tan, Klinik Kesihatan", "散步". */
  title: string;
  /** "HH:MM", 24-hour, local time. */
  time: string;
  repeat: Repeat;
  /** weekly only: 0 = Sunday … 6 = Saturday (JavaScript's getDay()). */
  days?: number[];
  /** once only. */
  date?: string;
  note?: string;
  /** Epoch ms. */
  createdAt: number;
}

export const KINDS: ReminderKind[] = ["medicine", "appointment", "exercise", "other"];
export const PRESET_TIMES = ["07:00", "08:00", "12:00", "13:00", "18:00", "21:00"];
/** Monday first, as on Malaysian calendars. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function dateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export function validTime(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

export function occursOn(r: Reminder, day: Date): boolean {
  if (r.repeat === "once") return r.date === dateKey(day);
  if (r.repeat === "weekly") return (r.days ?? []).includes(day.getDay());
  return true;
}

/** The day's reminders, earliest first. */
export function forDay(all: Reminder[], day: Date): Reminder[] {
  return all.filter((r) => validTime(r.time) && occursOn(r, day)).sort((a, b) => a.time.localeCompare(b.time));
}

/** Appointments ring an hour early, so there is time to get ready and travel. */
export function leadMinutes(r: Reminder): number {
  return r.kind === "appointment" ? 60 : 0;
}

export function eventAt(r: Reminder, day: Date): Date {
  const [h, m] = r.time.split(":").map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

export function ringAt(r: Reminder, day: Date): Date {
  return new Date(eventAt(r, day).getTime() - leadMinutes(r) * 60_000);
}

/** One-off appointments from [from] over the next [days] days, soonest first ("Coming up"). */
export function comingAppointments(all: Reminder[], from: Date, days = 60): { day: Date; r: Reminder }[] {
  const start = dateKey(from);
  const end = dateKey(addDays(from, days));
  return all
    .filter((r) => r.kind === "appointment" && r.repeat === "once" && r.date && r.date >= start && r.date <= end && validTime(r.time))
    .map((r) => ({ day: parseKey(r.date!), r }))
    .sort((a, b) => (a.r.date! + a.r.time).localeCompare(b.r.date! + b.r.time));
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `r${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
}
