// Checks a drawn-screen description from the AI before the website draws it (CLAUDE.md rule 5).
// Shared by the chat server and the website's dev preview. Pure: no DOM, no Node APIs.
import type { MockScreen, ScreenIcon, ScreenItem, ScreenLayout } from "./types.ts";
import { SCREEN_ICONS, SCREEN_LAYOUTS } from "./types.ts";

/** Most items each layout may show; more would not fit at ≥ 24px text. */
export const MAX_ITEMS: Record<ScreenLayout, number> = { list: 7, app: 6, dialog: 3, home: 12, quick: 8 };
const MAX_BAR = 3;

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
  if (!items.length || items.some((i) => !i) || items.length > MAX_ITEMS[layout]) return undefined;

  const hasBar = layout === "list" || layout === "app";
  const rawBar = hasBar && Array.isArray(o.bar) ? o.bar : [];
  const t = (o.target ?? {}) as Record<string, unknown>;
  const area = t.area === "bar" ? "bar" : t.area === "items" || t.area === undefined ? "items" : null;
  const index = typeof t.index === "number" && Number.isInteger(t.index) ? t.index : -1;

  // Top-bar entries are icons; one without a known icon cannot be drawn. A broken bar is
  // dropped, unless the circle is on it.
  let bar = rawBar.map(item);
  if (bar.length > MAX_BAR || bar.some((b) => !b || !b.icon)) {
    if (area === "bar") return undefined;
    bar = [];
  }
  const pool = area === "bar" ? bar : items;
  if (!area || index < 0 || index >= pool.length) return undefined;

  const screen: MockScreen = { layout, items: items as ScreenItem[], target: { area, index } };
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
  return [s.title, s.message, ...s.items.flatMap((i) => [i.label, i.detail]), ...(s.bar ?? []).map((b) => b.label)]
    .filter(Boolean)
    .join(" ");
}
