import type { AppId, Guide } from "../shared/types.ts";

// Every guide JSON in src/guides/ (not brands/) is bundled into the site.
const modules = import.meta.glob<Guide>("../guides/*.json", { eager: true, import: "default" });

// Order on the home screen: most-asked first (from the observation log).
const ORDER = ["wa-delete-chat", "wa-clear-cache", "bigger-text", "wa-video-call", "wa-pin-chat", "fb-not-interested"];

export const GUIDES: Guide[] = Object.values(modules).sort((a, b) => {
  const ia = ORDER.indexOf(a.id);
  const ib = ORDER.indexOf(b.id);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
});

export function guideById(id: string): Guide | undefined {
  return GUIDES.find((g) => g.id === id);
}

export const APP_NAMES: Record<AppId, string> = { whatsapp: "WhatsApp", facebook: "Facebook", youtube: "YouTube" };

/**
 * Links that open an app from Chrome on Android. [verify] each on Honor: Chrome needs an
 * intent:// link with the app's package; Settings pages cannot be opened from a web link.
 */
const APP_LINKS: Record<AppId, string> = {
  whatsapp: "intent://send/#Intent;scheme=whatsapp;package=com.whatsapp;end",
  facebook: "intent://feed/#Intent;scheme=fb;package=com.facebook.katana;end",
  youtube: "intent://www.youtube.com/#Intent;scheme=https;package=com.google.android.youtube;end",
};

export function appLink(app: AppId): string | null {
  return /Android/i.test(navigator.userAgent) ? APP_LINKS[app] : null;
}
