// Checks a drawn-screen description from the AI before the website draws it (CLAUDE.md rule 5).
// Shared by the chat server and the website's dev preview. Pure: no DOM, no Node APIs.
import type { MockApp, MockScreen, ScreenIcon, ScreenItem, ScreenLayout } from "./types.ts";
import { MOCK_APPS, SCREEN_ICONS, SCREEN_LAYOUTS } from "./types.ts";

/** Most items each layout may show; more would not fit at ≥ 24px text. */
export const MAX_ITEMS: Record<ScreenLayout, number> = { list: 7, app: 6, dialog: 3, home: 12, quick: 8 };
const MAX_BAR = 3;
const MAX_TABS = 6; // Facebook has 6

function app(v: unknown): MockApp | undefined {
  return MOCK_APPS.includes(v as MockApp) ? (v as MockApp) : undefined;
}

function text(v: unknown, max: number): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.replace(/\s+/g, " ").trim();
  return s ? s.slice(0, max) : undefined;
}

function icon(v: unknown): ScreenIcon | undefined {
  return SCREEN_ICONS.includes(v as ScreenIcon) ? (v as ScreenIcon) : undefined;
}

function item(v: unknown): ScreenItem | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const label = text(o.label, 32);
  if (!label) return null;
  const out: ScreenItem = { label };
  const ic = icon(o.icon);
  if (ic) out.icon = ic;
  const detail = text(o.detail, 32);
  if (detail) out.detail = detail;
  if (typeof o.toggle === "boolean") out.toggle = o.toggle;
  if (o.selected === true) out.selected = true;
  const a = app(o.app);
  if (a) out.app = a;
  return out;
}

/**
 * Returns a safe screen, or undefined when anything essential is wrong: unknown layout,
 * no items, or a target that does not point at a real item. A screen without a valid
 * target is never drawn, because the circle is the whole point.
 */
export function parseScreen(raw: unknown): MockScreen | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  const layout = o.layout as ScreenLayout;
  if (!SCREEN_LAYOUTS.includes(layout)) return undefined;

  // Items that fail are removed; the target index is then checked against what is left, so
  // a dropped item before the target would shift it: reject the screen instead of guessing.
  const rawItems = Array.isArray(o.items) ? o.items : [];
  const items = rawItems.map(item);
  if (items.some((i) => !i) || items.length > MAX_ITEMS[layout]) return undefined;

  const hasBar = layout === "list" || layout === "app";
  const isApp = layout === "app";
  const rawBar = hasBar && Array.isArray(o.bar) ? o.bar : [];
  const t = (o.target ?? {}) as Record<string, unknown>;
  // No target at all on a page with a big button: that button is what gets pressed.
  const defaultArea = t.area === undefined && t.index === undefined && isApp && text(o.button, 32) ? "button" : "items";
  const area =
    t.area === "bar" || t.area === "tabs" || t.area === "search" || t.area === "button" ? t.area : t.area === "items" ? "items" : t.area === undefined ? defaultArea : null;
  const index = typeof t.index === "number" && Number.isInteger(t.index) ? t.index : area === "search" || area === "button" ? 0 : -1;

  // Top-bar and tab entries are icons; one without a known icon cannot be drawn. A broken
  // bar or tab row is dropped, unless the circle is on it.
  const icons = (raw: unknown, max: number, own: string) => {
    // An icon button's label is only read aloud by screen readers: the icon's name will do.
    const withLabel = (v: unknown) => (v && typeof v === "object" ? { ...v, label: (v as { label?: unknown }).label || (v as { icon?: unknown }).icon } : v);
    const list = isApp || own === "bar" ? (Array.isArray(raw) ? raw : []).map((v) => item(withLabel(v))) : [];
    if (list.length > max || list.some((b) => !b || !b.icon)) return area === own ? null : [];
    return list as ScreenItem[];
  };
  const bar = icons(rawBar, MAX_BAR, "bar");
  const tabs = icons(o.tabs, MAX_TABS, "tabs");
  if (!bar || !tabs) return undefined;
  const search = isApp ? text(o.search, 40) ?? (typeof o.search === "string" ? "" : undefined) : undefined;

  const button = isApp ? text(o.button, 32) : undefined;
  const view = isApp && (o.view === "list" || o.view === "map") ? o.view : undefined;
  const poolSize = { items: items.length, bar: bar.length, tabs: tabs.length, search: search === undefined ? 0 : 1, button: button ? 1 : 0 };
  if (!area || index < 0 || index >= poolSize[area]) return undefined;
  // Rows are needed to find the target among them; an app page circled on its bar or tabs
  // is still recognisable from the app's own look.
  if (!items.length && !(isApp && area !== "items")) return undefined;

  const screen: MockScreen = { layout, items: items as ScreenItem[], target: { area, index } };
  const a = isApp ? app(o.app) : undefined;
  if (a) screen.app = a;
  if (search !== undefined) screen.search = search;
  if (view) screen.view = view;
  if (button) screen.button = button;
  if (tabs.length) screen.tabs = tabs;
  const title = text(o.title, 32);
  if (title) screen.title = title;
  if (layout === "dialog") {
    const message = text(o.message, 140);
    if (message) screen.message = message;
  }
  if (bar.length) screen.bar = bar as ScreenItem[];
  return screen;
}

/** Every piece of text on the screen, for safety checks. */
export function screenText(s: MockScreen): string {
  return [s.title, s.message, s.search, s.button, ...s.items.flatMap((i) => [i.label, i.detail]), ...[...(s.bar ?? []), ...(s.tabs ?? [])].map((b) => b.label)]
    .filter(Boolean)
    .join(" ");
}

const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Names a step's words put in quotes ('Car', “KL Sentral”, 「设置」) or in brackets after a
 * quoted English label (按“Storage”（存储）). An apostrophe inside a word (don't) is not a quote.
 */
function quotedNames(say: string): string[] {
  const out: string[] = [];
  const res = [/“([^”]{1,40})”/g, /‘([^’]{1,40})’/g, /"([^"]{1,40})"/g, /「([^」]{1,40})」/g, /（([^）]{1,40})）/g, /\(([^)]{1,40})\)/g,
    /(?:^|[\s(（])'([^']{1,40})'(?=[\s.,!?;:)）]|$)/g];
  for (const re of res) for (const m of say.matchAll(re)) out.push(m[1]);
  return out.map(norm).filter(Boolean);
}

/** The words of whatever the circle is on. */
function targetText(s: MockScreen): string {
  const { area, index } = s.target;
  if (area === "button") return s.button ?? "";
  if (area === "search") return `${s.search ?? ""} ${s.title ?? ""}`;
  const pool = area === "bar" ? s.bar : area === "tabs" ? s.tabs : s.items;
  return pool?.[index]?.label ?? "";
}

/**
 * False when a step's words and its picture disagree, so the wrong thing would be circled. A wrong
 * picture is worse than none. Two checks:
 * - The big button: the circle is on it but the words never name it ("Press Choose this pickup"
 *   with "Book Standard" circled), or the words name it but the circle is elsewhere. Naming the
 *   button's first word is enough ("Press Book" for "Book Standard").
 * - Quoted names: if the words quote names, the circled thing must match one of them
 *   ("Tap 'KL Sentral'" with "Current Location" circled is refused). No quotes: not checked.
 */
export function screenFitsWords(say: string, s: MockScreen): boolean {
  const words = norm(say);
  if (s.button) {
    const full = norm(s.button);
    const first = full.split(" ")[0];
    const named = words.includes(full) || (first.length >= 3 && words.split(" ").includes(first));
    if (s.target.area === "button" ? !named : words.includes(full)) return false;
  }
  const names = quotedNames(say);
  if (!names.length) return true;
  const hit = norm(targetText(s));
  return !!hit && names.some((n) => hit.includes(n) || n.includes(hit));
}

/**
 * Gives each step the picture that fits its words. The AI often draws a picture one step late
 * (step 5 shows the page step 6 is about), so a picture that does not fit its own step moves to
 * the next step when it fits that step's words and that step has no fitting picture of its own
 * (circling the page's big button instead, if those words name it).
 * `says[i]` is null for a step that cannot have a picture (a swipe). Everything else is dropped.
 */
export function placeScreens(says: (string | null)[], screens: (MockScreen | undefined)[]): (MockScreen | undefined)[] {
  const fits = (i: number, sc: MockScreen | undefined) => !!sc && says[i] !== null && screenFitsWords(says[i]!, sc);
  const out = screens.map((sc, i) => (fits(i, sc) ? sc : undefined));
  screens.forEach((sc, i) => {
    if (!sc || out[i] || i + 1 >= says.length || out[i + 1]) return;
    // The late picture may circle a row on the page whose button the next step presses.
    const onButton: MockScreen | undefined = sc.button ? { ...sc, target: { area: "button", index: 0 } } : undefined;
    out[i + 1] = [sc, onButton].find((c) => fits(i + 1, c));
  });
  // A step still without a picture that quotes a row shown on the previous step's page (type a
  // name -> tap it in the results) reuses that page with the row circled.
  out.forEach((sc, i) => {
    const prev = out[i - 1];
    if (sc || !prev || says[i] === null || !quotedNames(says[i]!).length) return;
    const k = prev.items.findIndex((_, j) => fits(i, { ...prev, target: { area: "items", index: j } }));
    if (k >= 0) out[i] = { ...prev, target: { area: "items", index: k } };
  });
  return out;
}
