import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { BrandId, Lang } from "../shared/types.ts";
import { translate, type StringKey } from "../i18n/strings.ts";
import { brandName } from "./brands.ts";
import { loadProfile, PROFILE_EVENT, saveProfile, type Profile } from "./store.ts";
import { startCloudSync } from "./cloud.ts";

interface AppState {
  profile: Profile | null;
  setProfile: (p: Profile) => void;
  lang: Lang;
  t: (key: StringKey, vars?: Record<string, string | number>) => string;
  /** The user's phone as words, e.g. "Honor X9d" or "Honor". */
  phoneLabel: string;
}

const Ctx = createContext<AppState | null>(null);

/** Picks a starting language from the browser before the user chooses one. */
function browserLang(): Lang {
  const l = (navigator.language || "en").toLowerCase();
  if (l.startsWith("zh")) return "zh";
  if (l.startsWith("ms")) return "ms";
  if (l.startsWith("ta")) return "ta";
  return "en";
}

/** Localhost only: open /?demo=honor (or samsung, xiaomi…) to skip sign-up with a demo profile; add &lang=en (ms, ta) for another language. */
function demoProfile(): Profile | null {
  if (!import.meta.env.DEV) return null;
  const params = new URLSearchParams(location.search);
  const brand = params.get("demo") as BrandId | null;
  if (!brand) return null;
  const asked = params.get("lang");
  const lang: Lang = asked === "en" || asked === "ms" || asked === "ta" ? asked : "zh";
  const p: Profile = { name: lang === "zh" ? "阿嬷" : "Grandma", lang, textScale: 2, readAloud: false, phone: { brand, model: brand === "honor" ? "Honor X9d" : undefined }, createdAt: new Date().toISOString() };
  saveProfile(p);
  history.replaceState(null, "", location.pathname + location.hash);
  return p;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfileState] = useState<Profile | null>(() => demoProfile() ?? loadProfile());
  const [draftLang] = useState<Lang>(browserLang);
  const lang = profile?.lang ?? draftLang;

  const setProfile = useCallback((p: Profile) => {
    saveProfile(p);
    setProfileState(p);
  }, []);

  // Google sign-in (lib/cloud.ts) may replace the profile with the one saved on another phone.
  useEffect(() => {
    const reload = () => setProfileState(loadProfile());
    window.addEventListener(PROFILE_EVENT, reload);
    startCloudSync();
    return () => window.removeEventListener(PROFILE_EVENT, reload);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : lang;
    document.documentElement.dataset.scale = String(profile?.textScale ?? 2);
  }, [lang, profile?.textScale]);

  const t = useCallback((key: StringKey, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
  const phoneLabel = profile ? profile.phone.model || brandName(profile.phone.brand, otherBrandLabel(lang)) : "";

  return <Ctx.Provider value={{ profile, setProfile, lang, t, phoneLabel }}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}

export function otherBrandLabel(lang: Lang): string {
  return { zh: "其他", ms: "Lain-lain", ta: "மற்றவை", en: "Other" }[lang];
}

// ---- Tiny hash router: #/  #/guide/<id>?step=<stepId>  #/guides  #/chat  #/settings  #/calendar?day=YYYY-MM-DD  #/helper ----

export interface Route {
  page: "home" | "guide" | "guides" | "chat" | "settings" | "calendar" | "mock" | "helper" | "thumb";
  id?: string;
  params: URLSearchParams;
}

function parseHash(): Route {
  const [path, query = ""] = location.hash.replace(/^#/, "").split("?");
  const parts = path.split("/").filter(Boolean);
  const params = new URLSearchParams(query);
  if (parts[0] === "guide" && parts[1]) return { page: "guide", id: decodeURIComponent(parts[1]), params };
  if (parts[0] === "guides") return { page: "guides", params };
  if (parts[0] === "chat") return { page: "chat", params };
  if (parts[0] === "settings") return { page: "settings", params };
  if (parts[0] === "calendar") return { page: "calendar", params };
  if (parts[0] === "mock") return { page: "mock", params };
  if (parts[0] === "helper") return { page: "helper", params };
  if (parts[0] === "thumb") return { page: "thumb", params };
  return { page: "home", params };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const on = () => {
      setRoute(parseHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

export function go(hash: string): void {
  location.hash = hash;
}
