// Shared by the website (web/src) and the AI chat server (functions/src).
// Pure types only: no DOM, no Node APIs. Format documented in docs/DESIGN.md §16–§17.

export type Lang = "zh" | "ms" | "ta" | "en";
export const LANGS: Lang[] = ["zh", "ms", "ta", "en"];

/** Text in several languages. `en` is the fallback when a language is missing. */
export type Text = Partial<Record<Lang, string>> & { en: string };

export type BrandId = "honor" | "huawei" | "samsung" | "xiaomi" | "oppo" | "vivo" | "realme" | "other";

export type Gesture = "tap" | "long_press" | "swipe_up" | "swipe_down" | "swipe_left" | "drag" | "type" | "look";

/** [x, y, w, h] as fractions (0–1) of the screenshot, so it fits any image size. */
export type Box = [number, number, number, number];

export interface StepOverride {
  say?: Text;
  check?: Text;
  warn?: Text;
  highlight?: Box;
  image?: string;
}

export interface GuideStep extends StepOverride {
  id: string;
  gesture: Gesture;
  say: Text;
  destructive?: boolean;
  /** Shows an "Open <app>" button on this step. */
  openApp?: AppId;
  byBrand?: Partial<Record<BrandId, StepOverride>>;
  byModel?: Record<string, StepOverride>;
  onlyBrands?: BrandId[];
  skipBrands?: BrandId[];
  /** true = text or position not yet checked on a real phone. */
  verify?: boolean;
}

export interface TestedOn {
  brand: BrandId;
  model?: string;
  appVersion?: string;
  date: string;
}

export interface Guide {
  id: string;
  version: number;
  app: AppId | "settings";
  icon: string;
  title: Text;
  keywords: Partial<Record<Lang, string[]>>;
  destructive?: boolean;
  done: Text;
  testedOn: TestedOn[];
  steps: GuideStep[];
  _check?: string;
}

export type AppId = "whatsapp" | "facebook" | "youtube";

/** A guide step after brand/model overrides are applied. */
export interface ResolvedStep {
  id: string;
  gesture: Gesture;
  say: Text;
  check?: Text;
  warn?: Text;
  highlight?: Box;
  image?: string;
  destructive: boolean;
  openApp?: AppId;
  verify: boolean;
}

export interface Phone {
  brand: BrandId;
  model?: string;
  modelCode?: string;
}

// ---- Chat contract (docs/DESIGN.md §17) ----

export interface ChatQuote {
  guideId: string;
  stepId: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface ChatRequest {
  lang: Lang;
  phone: Phone;
  question: string;
  quote?: ChatQuote;
  /** Guide the user is in, when they ask without quoting a step. */
  guideId?: string;
  /** Local mode only: a small JPEG/PNG data URL of the user's own screen. */
  photo?: string;
  history?: ChatTurn[];
}

export type ChatAction =
  | { type: "go_to_step"; guideId: string; stepId: string }
  | { type: "open_guide"; guideId: string }
  | { type: "ask_family" }
  | { type: "send_photo" };

export type ChatSource = "guide" | "brand_facts" | "general" | "safety";

export interface ChatStep {
  say: string;
  gesture?: Gesture;
  /** A drawn picture of the phone screen for this step (no real screenshot exists). */
  screen?: MockScreen;
}

// ---- Drawn phone screens (docs/DESIGN.md §17.1) ----
// The AI picks a layout and fills its slots; the website draws it in the user's brand style.
// Nothing here is a generated image, so every label is real text and every field can be checked.

export const SCREEN_LAYOUTS = ["list", "app", "dialog", "home", "quick"] as const;
/**
 * list: a Settings-style page of rows. app: inside an app (top bar with icons + rows).
 * dialog: a pop-up with a message and buttons. home: home-screen app icons.
 * quick: the pull-down quick-settings tiles.
 */
export type ScreenLayout = (typeof SCREEN_LAYOUTS)[number];

/** Fixed icon set: the AI may only name these; anything else is dropped. */
export const SCREEN_ICONS = [
  "wifi", "bluetooth", "display", "sound", "storage", "apps", "battery", "notifications", "lock",
  "security", "about", "person", "text", "settings", "search", "more", "back", "delete", "pin",
  "archive", "mute", "call", "video", "camera", "message", "like", "play", "gallery", "clock",
  "calendar", "contacts", "flashlight", "location", "airplane", "moon", "data", "share", "star",
  "add", "check", "download", "rotate", "mic", "group", "language", "accessibility", "store", "globe",
  "home", "cart", "car", "compass", "menu", "send", "scan",
] as const;
export type ScreenIcon = (typeof SCREEN_ICONS)[number];

/**
 * Apps with their own drawn look (colours, header, content shape) for the "app" layout, and a
 * coloured icon on the "home" layout. Not official logos: a brand colour and a plain picture.
 */
export const MOCK_APPS = ["youtube", "whatsapp", "telegram", "facebook", "shopee", "grab", "tiktok", "wechat"] as const;
export type MockApp = (typeof MOCK_APPS)[number];

export interface ScreenItem {
  label: string;
  icon?: ScreenIcon;
  /** Small second line under the label (e.g. "On", "12 GB used"). */
  detail?: string;
  /** Shows a switch: true = on. */
  toggle?: boolean;
  /** Shown as picked (e.g. a chat held down in WhatsApp). */
  selected?: boolean;
  /** Home layout: draw this app's coloured icon. */
  app?: MockApp;
}

export interface MockScreen {
  layout: ScreenLayout;
  /** "app" layout only: draw this app's own look instead of a plain list. */
  app?: MockApp;
  title?: string;
  /** "app" layout only: the top shows a search box with this text ("" = empty box). */
  search?: string;
  /**
   * "app" layout only: a page inside the app instead of its main page. list = rows of places or
   * results (icon, name, grey second line); map = a map on top with the rows in a sheet below.
   */
  view?: "list" | "map";
  /** "app" layout only: the big full-width button at the bottom ("Choose this pickup"). */
  button?: string;
  /** "app" layout only: the bottom tab bar (icons), max 6. */
  tabs?: ScreenItem[];
  /** Dialog text. */
  message?: string;
  /** Icons at the top right (list and app layouts). */
  bar?: ScreenItem[];
  /** Rows, app icons, tiles, or dialog buttons. */
  items: ScreenItem[];
  /** What to circle. */
  target: { area: "items" | "bar" | "tabs" | "search" | "button"; index: number };
}

export interface ChatResponse {
  reply: string;
  steps?: ChatStep[];
  actions: ChatAction[];
  source: ChatSource;
  sourceId?: string;
  /** true when the answer came from a guide tested on this user's brand. */
  testedOnPhone: boolean;
  confidence: number;
  /** "ai" or "offline" (no key / AI unreachable). */
  mode: "ai" | "offline";
}

export interface BrandFact {
  id: string;
  topic: Text;
  path: Text;
  /** Only verified facts are given to the AI as grounding. */
  verified: boolean;
  checkedOn?: string;
}

export interface BrandFacts {
  brand: BrandId;
  os: string;
  facts: BrandFact[];
}
