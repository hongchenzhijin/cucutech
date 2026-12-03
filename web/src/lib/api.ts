import { idToken } from "./firebase.ts";

// On localhost the AI server runs inside the Vite dev server (same origin). The built site calls the
// Cloudflare Worker named in VITE_API_BASE (web/.env.local), with the user's Firebase ID token (D39).
const API_BASE = import.meta.env.DEV ? "" : String(import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "");

/**
 * The CucuHelp APK. Firebase's free plan refuses APK files, so the built site downloads it from the
 * Worker (functions/public/downloads, D39); the dev server serves it from web/public/downloads.
 */
export const APK_URL = `${API_BASE}/downloads/cucuhelp.apk`;

/** fetch() for /api/* paths: adds the server address and the Firebase ID token. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = await idToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(API_BASE + path, { ...init, headers });
}
