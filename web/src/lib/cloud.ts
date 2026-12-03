// Keeps the person's data in Firestore when they sign in with Google (PLAN.md D39).
// One document per person: users/{uid} = { profile, progress, reminders, reminderDone, updatedAt }.
// localStorage stays the working copy (lib/store.ts); this file uploads after each change and
// downloads when the site opens, so a second phone gets the same settings and reminders.
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore/lite";
import { db, ensureUser, firebaseEnabled, onUserChange, signInWithGoogle, signOutGoogle } from "./firebase.ts";
import type { Reminder } from "./reminders.ts";
import { applySnapshot, onSyncedWrite, snapshot, type SyncedData } from "./store.ts";

/** Set while this phone has changes the cloud has not got yet (offline, or the tab closed too soon). */
const DIRTY_KEY = "cucutech.cloudDirty.v1";

function googleUser(u: User | null | undefined): User | null {
  return u && !u.isAnonymous ? u : null;
}

function setDirty(on: boolean): void {
  try {
    if (on) localStorage.setItem(DIRTY_KEY, "1");
    else localStorage.removeItem(DIRTY_KEY);
  } catch {
    /* ignore */
  }
}

function isDirty(): boolean {
  try {
    return localStorage.getItem(DIRTY_KEY) === "1";
  } catch {
    return false;
  }
}

let current: User | null = null;
let pushTimer: number | undefined;

async function push(): Promise<void> {
  clearTimeout(pushTimer);
  pushTimer = undefined;
  const u = googleUser(current);
  if (!u || !db) return;
  try {
    // JSON round trip drops `undefined` fields, which Firestore rejects.
    await setDoc(doc(db, "users", u.uid), { ...JSON.parse(JSON.stringify(snapshot())), updatedAt: serverTimestamp() });
    setDirty(false);
  } catch (e) {
    console.warn("[cucutech] cloud save failed, will retry on the next change", e);
  }
}

/** Both sides kept: used when this phone may hold changes the cloud has not seen. */
function merge(local: SyncedData, remote: Partial<SyncedData>): SyncedData {
  const reminders = new Map<string, Reminder>();
  for (const r of remote.reminders ?? []) reminders.set(r.id, r);
  for (const r of local.reminders) reminders.set(r.id, r);
  const done: Record<string, string[]> = { ...remote.reminderDone };
  for (const [day, ids] of Object.entries(local.reminderDone)) done[day] = [...new Set([...(done[day] ?? []), ...ids])];
  return {
    // The saved profile wins: it is the person's real set-up from their first phone.
    profile: remote.profile ?? local.profile,
    progress: { ...remote.progress, ...local.progress },
    reminders: [...reminders.values()],
    reminderDone: done,
  };
}

/**
 * Downloads the person's document. `union` keeps this phone's data too (first sign-in, or unsent
 * changes); otherwise the cloud copy replaces this phone's copy, so deletions on another phone stick.
 */
async function pull(u: User, union: boolean): Promise<SyncedData> {
  const local = snapshot();
  if (!db) return local;
  const s = await getDoc(doc(db, "users", u.uid));
  if (!s.exists()) {
    await push(); // first time: the cloud starts from this phone
    return local;
  }
  const remote = s.data() as Partial<SyncedData>;
  const data = union
    ? merge(local, remote)
    : { profile: remote.profile ?? local.profile, progress: remote.progress ?? {}, reminders: remote.reminders ?? [], reminderDone: remote.reminderDone ?? {} };
  applySnapshot(data);
  if (union) await push();
  return data;
}

// ---- Who is signed in, for the Settings page.

export interface Account {
  google: boolean;
  email: string | null;
}
const accountListeners = new Set<(a: Account) => void>();
function account(): Account {
  const g = googleUser(current);
  return { google: Boolean(g), email: g?.email ?? null };
}
function notify(): void {
  for (const fn of accountListeners) fn(account());
}

/** Null in local mode (no Firebase config). */
export function useAccount(): Account | null {
  const [a, setA] = useState<Account>(account);
  useEffect(() => {
    accountListeners.add(setA);
    setA(account());
    return () => void accountListeners.delete(setA);
  }, []);
  return firebaseEnabled ? a : null;
}

let started = false;

/** Called once when the site opens. */
export function startCloudSync(): void {
  if (!firebaseEnabled || started) return;
  started = true;
  onUserChange((u) => {
    current = u;
    notify();
  });
  onSyncedWrite(() => {
    if (!googleUser(current)) return;
    setDirty(true);
    clearTimeout(pushTimer);
    pushTimer = window.setTimeout(() => void push(), 1500);
  });
  // Leaving the page: send a pending change now instead of waiting for the timer.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && pushTimer !== undefined) void push();
  });
  void ensureUser().then(async (u) => {
    current = u;
    notify();
    const g = googleUser(u);
    if (g) await pull(g, isDirty()).catch((e) => console.warn("[cucutech] cloud load failed", e));
  });
}

/**
 * Google sign-in, then brings this phone and the account together. Returns whether a saved profile was
 * found, and the Google name to suggest. A failed download does not undo the sign-in: it retries next visit.
 */
export async function googleSignIn(): Promise<{ hasProfile: boolean; name: string }> {
  const u = await signInWithGoogle();
  current = u;
  notify();
  let data = snapshot();
  try {
    data = await pull(u, true);
  } catch (e) {
    setDirty(true);
    console.warn("[cucutech] signed in, but the saved data could not be loaded yet", e);
  }
  return { hasProfile: Boolean(data.profile), name: u.displayName ?? "" };
}

export async function googleSignOut(): Promise<void> {
  if (pushTimer !== undefined) await push();
  await signOutGoogle();
  setDirty(false);
  notify();
}
