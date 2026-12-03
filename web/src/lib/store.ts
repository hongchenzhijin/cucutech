// Profile, progress and reminders. Always kept in this browser's localStorage, so every read is
// instant and works offline. When the person signs in with Google, lib/cloud.ts copies the synced
// keys to Firestore (users/{uid}, D39) after each write and brings them back on another phone.
import type { Lang, Phone } from "../shared/types.ts";
import type { Reminder } from "./reminders.ts";

export type TextScale = 1 | 2 | 3;

export interface Profile {
  name: string;
  lang: Lang;
  textScale: TextScale;
  readAloud: boolean;
  phone: Phone;
  createdAt: string;
}

export interface GuideProgress {
  stepId: string;
  doneAt?: string;
  /** Step ids the user asked about or said looked different. */
  stuck: string[];
}

const PROFILE_KEY = "cucutech.profile.v1";
const PROGRESS_KEY = "cucutech.progress.v1";

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeQuiet(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or storage full: the app still works for this visit */
  }
}

function write(key: string, value: unknown): void {
  writeQuiet(key, value);
  if (SYNCED.includes(key)) for (const fn of writeListeners) fn();
}

// ---- Sync hooks for lib/cloud.ts (Firestore). Snooze times stay on this phone only.

/** Everything that is copied to the person's Google account. */
export interface SyncedData {
  profile: Profile | null;
  progress: Record<string, GuideProgress>;
  reminders: Reminder[];
  reminderDone: Record<string, string[]>;
}

/** Tells the app that the profile was replaced from the cloud. */
export const PROFILE_EVENT = "cucutech:profile";

const writeListeners: (() => void)[] = [];

/** Called after every change to synced data on this phone. */
export function onSyncedWrite(fn: () => void): void {
  writeListeners.push(fn);
}

export function snapshot(): SyncedData {
  return {
    profile: loadProfile(),
    progress: allProgress(),
    reminders: loadReminders(),
    reminderDone: read<Record<string, string[]>>(REMINDERS_DONE_KEY) ?? {},
  };
}

/** Replaces the synced data on this phone (after a download) without triggering another upload. */
export function applySnapshot(d: SyncedData): void {
  if (d.profile) writeQuiet(PROFILE_KEY, d.profile);
  writeQuiet(PROGRESS_KEY, d.progress);
  writeQuiet(REMINDERS_KEY, d.reminders);
  writeQuiet(REMINDERS_DONE_KEY, d.reminderDone);
  window.dispatchEvent(new Event(PROFILE_EVENT));
  changed();
}

export function loadProfile(): Profile | null {
  return read<Profile>(PROFILE_KEY);
}

export function saveProfile(p: Profile): void {
  write(PROFILE_KEY, p);
}

export function clearAll(): void {
  try {
    for (const k of [PROFILE_KEY, PROGRESS_KEY, REMINDERS_KEY, REMINDERS_DONE_KEY, REMINDERS_SNOOZE_KEY]) localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}

// ---- Reminders (lib/reminders.ts). Firestore later: users/{uid}/reminders, users/{uid}/reminderDone/{date}.

const REMINDERS_KEY = "cucutech.reminders.v1";
const REMINDERS_DONE_KEY = "cucutech.reminderDone.v1";
const REMINDERS_SNOOZE_KEY = "cucutech.reminderSnooze.v1";
const SYNCED = [PROFILE_KEY, PROGRESS_KEY, REMINDERS_KEY, REMINDERS_DONE_KEY];

/** Tells open parts of the page (the due-reminder alert, the home strip) that reminders changed. */
export const REMINDERS_EVENT = "cucutech:reminders";
function changed(): void {
  window.dispatchEvent(new Event(REMINDERS_EVENT));
}

export function loadReminders(): Reminder[] {
  return read<Reminder[]>(REMINDERS_KEY) ?? [];
}

export function saveReminder(r: Reminder): void {
  write(REMINDERS_KEY, [...loadReminders().filter((x) => x.id !== r.id), r]);
  changed();
}

export function deleteReminder(id: string): void {
  write(REMINDERS_KEY, loadReminders().filter((x) => x.id !== id));
  changed();
}

/** Reminder ids ticked "Done", per day ("YYYY-MM-DD"). Only the last two weeks are kept. */
export function doneOn(day: string): string[] {
  return read<Record<string, string[]>>(REMINDERS_DONE_KEY)?.[day] ?? [];
}

export function setDone(id: string, day: string, done: boolean): void {
  const all = read<Record<string, string[]>>(REMINDERS_DONE_KEY) ?? {};
  const now = new Set(all[day] ?? []);
  if (done) now.add(id);
  else now.delete(id);
  all[day] = [...now];
  const twoWeeksAgo = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
  for (const k of Object.keys(all)) if (k < twoWeeksAgo) delete all[k];
  write(REMINDERS_DONE_KEY, all);
  changed();
}

/** "Remind me in 10 minutes": `${id}@${day}` → epoch ms when it may show again. */
export function snoozedUntil(id: string, day: string): number {
  return read<Record<string, number>>(REMINDERS_SNOOZE_KEY)?.[`${id}@${day}`] ?? 0;
}

export function snooze(id: string, day: string, minutes: number): void {
  const all = read<Record<string, number>>(REMINDERS_SNOOZE_KEY) ?? {};
  all[`${id}@${day}`] = Date.now() + minutes * 60_000;
  for (const [k, until] of Object.entries(all)) if (until < Date.now() - 86_400_000) delete all[k];
  write(REMINDERS_SNOOZE_KEY, all);
  changed();
}

function allProgress(): Record<string, GuideProgress> {
  return read<Record<string, GuideProgress>>(PROGRESS_KEY) ?? {};
}

export function loadProgress(guideId: string): GuideProgress | null {
  return allProgress()[guideId] ?? null;
}

export function saveProgress(guideId: string, update: Partial<GuideProgress>): void {
  const all = allProgress();
  const prev = all[guideId] ?? { stepId: "", stuck: [] };
  all[guideId] = { ...prev, ...update };
  write(PROGRESS_KEY, all);
}

export function markStuck(guideId: string, stepId: string): void {
  const prev = loadProgress(guideId);
  const stuck = prev?.stuck ?? [];
  saveProgress(guideId, { stepId: prev?.stepId || stepId, stuck: stuck.includes(stepId) ? stuck : [...stuck, stepId] });
}
