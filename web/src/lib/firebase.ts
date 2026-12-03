// Firebase on the website (PLAN.md D39). Every visitor gets a hidden anonymous account, so the AI
// server can check a Firebase ID token; signing in with Google is optional and keeps the profile,
// progress and reminders in Firestore (lib/cloud.ts). Config comes from web/.env.local (VITE_FIREBASE_*,
// see web/.env.example). These values are public by design; without them the site runs in local mode.
import { initializeApp, type FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  linkWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore/lite";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const firebaseEnabled = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

const app = firebaseEnabled ? initializeApp(config) : null;
export const auth: Auth | null = app ? getAuth(app) : null;
export const db: Firestore | null = app ? getFirestore(app) : null;

let userPromise: Promise<User | null> | null = null;

/** The signed-in user; signs in anonymously the first time. Null in local mode or when offline. */
export function ensureUser(): Promise<User | null> {
  if (!auth) return Promise.resolve(null);
  userPromise ??= (async () => {
    await auth.authStateReady();
    if (auth.currentUser) return auth.currentUser;
    try {
      return (await signInAnonymously(auth)).user;
    } catch {
      userPromise = null; // offline: try again on the next call
      return null;
    }
  })();
  return userPromise;
}

/** A fresh ID token for the AI server, or null in local mode. */
export async function idToken(): Promise<string | null> {
  const user = await ensureUser();
  try {
    return user ? await user.getIdToken() : null;
  } catch {
    return null;
  }
}

/**
 * Google sign-in in a popup. An anonymous visitor's account is upgraded in place (same uid); if that
 * Google account already exists (set up on another phone), we switch to it instead.
 */
export async function signInWithGoogle(): Promise<User> {
  if (!auth) throw new Error("firebase not configured");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const current = await ensureUser();
  let user: User;
  if (current?.isAnonymous) {
    try {
      user = (await linkWithPopup(current, provider)).user;
    } catch (e) {
      const cred = (e as FirebaseError).code === "auth/credential-already-in-use" ? GoogleAuthProvider.credentialFromError(e as FirebaseError) : null;
      if (!cred) throw e;
      user = (await signInWithCredential(auth, cred)).user;
    }
  } else {
    user = (await signInWithPopup(auth, provider)).user;
  }
  userPromise = Promise.resolve(user);
  return user;
}

/** Signs out of Google and goes back to a fresh anonymous account (local data on this phone stays). */
export async function signOutGoogle(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
  userPromise = null;
  await ensureUser();
}

/** The Firebase error code (e.g. "auth/popup-blocked"), shown small under the error so family can report it. */
export function errorCode(e: unknown): string {
  return (e as FirebaseError | undefined)?.code ?? (e instanceof Error ? e.message : "unknown");
}

/** True when the person closed the Google window themselves: not an error worth showing. */
export function isCancelled(e: unknown): boolean {
  const code = (e as FirebaseError | undefined)?.code ?? "";
  return code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request" || code === "auth/user-cancelled";
}

export function onUserChange(cb: (u: User | null) => void): () => void {
  return auth ? onAuthStateChanged(auth, cb) : () => {};
}
