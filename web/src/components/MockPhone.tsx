import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  Accessibility,
  ALargeSmall,
  Archive,
  ArrowDownUp,
  ArrowLeft,
  BatteryFull,
  Bell,
  BellOff,
  Bluetooth,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Circle,
  Clock,
  Contact,
  Download,
  EllipsisVertical,
  Flashlight,
  Globe,
  Images,
  Info,
  Languages,
  LayoutGrid,
  Lock,
  MapPin,
  MessageCircle,
  Mic,
  Moon,
  Pencil,
  Phone as PhoneIcon,
  Pin,
  Plane,
  Play,
  Plus,
  RotateCw,
  Search,
  Settings,
  Share2,
  Shield,
  SignalHigh,
  Square,
  Star,
  Store,
  Sun,
  ThumbsUp,
  Trash2,
  Triangle,
  UserRound,
  Users,
  Video,
  Volume2,
  Wifi,
  HardDrive,
  House,
  ShoppingCart,
  ShoppingBag,
  Car,
  Compass,
  Menu,
  Send,
  Music2,
  MessagesSquare,
  MessageSquarePlus,
  Ellipsis,
  Disc3,
  Heart,
  ScanLine,
  Bus,
  type LucideIcon,
} from "lucide-react";
import type { Gesture, Lang, MockApp, MockScreen, Phone, ScreenIcon, ScreenItem } from "../shared/types.ts";
import { useApp } from "../lib/app.tsx";
import { GESTURE_ICON } from "../lib/icons.tsx";
import { frameFor, skinFor } from "../lib/mockPhones.ts";

const ICON: Record<ScreenIcon, LucideIcon> = {
  wifi: Wifi,
  bluetooth: Bluetooth,
  display: Sun,
  sound: Volume2,
  storage: HardDrive,
  apps: LayoutGrid,
  battery: BatteryFull,
  notifications: Bell,
  lock: Lock,
  security: Shield,
  about: Info,
  person: UserRound,
  text: ALargeSmall,
  settings: Settings,
  search: Search,
  more: EllipsisVertical,
  back: ArrowLeft,
  delete: Trash2,
  pin: Pin,
  archive: Archive,
  mute: BellOff,
  call: PhoneIcon,
  video: Video,
  camera: Camera,
  message: MessageCircle,
  like: ThumbsUp,
  play: Play,
  gallery: Images,
  clock: Clock,
  calendar: Calendar,
  contacts: Contact,
  flashlight: Flashlight,
  location: MapPin,
  airplane: Plane,
  moon: Moon,
  data: ArrowDownUp,
  share: Share2,
  star: Star,
  add: Plus,
  check: Check,
  download: Download,
  rotate: RotateCw,
  mic: Mic,
  group: Users,
  language: Languages,
  accessibility: Accessibility,
  store: Store,
  globe: Globe,
  home: House,
  cart: ShoppingCart,
  car: Car,
  compass: Compass,
  menu: Menu,
  send: Send,
  scan: ScanLine,
};

/**
 * Per-app look for the "app" layout: a plain picture for its icon (never the official logo; the
 * colours are in styles.css, .mock[data-app]) and the shape of its main page.
 * [verify] each against the real app; apps redesign often.
 */
const APP_LOOK: Record<MockApp, { name: string; glyph: LucideIcon | string; content: "chat" | "video" | "post" | "grid" | "tiles" | "side" }> = {
  youtube: { name: "YouTube", glyph: Play, content: "video" },
  whatsapp: { name: "WhatsApp", glyph: MessageCircle, content: "chat" },
  telegram: { name: "Telegram", glyph: Send, content: "chat" },
  facebook: { name: "facebook", glyph: "f", content: "post" },
  shopee: { name: "Shopee", glyph: ShoppingBag, content: "grid" },
  grab: { name: "Grab", glyph: "Grab", content: "tiles" },
  tiktok: { name: "TikTok", glyph: Music2, content: "side" },
  wechat: { name: "WeChat", glyph: MessagesSquare, content: "chat" },
};

/** Colour family per icon, like the coloured icons in phone Settings (see .hue-* in styles.css). */
const HUE: Record<ScreenIcon, string> = {
  wifi: "blue", bluetooth: "blue", data: "blue", airplane: "orange", display: "orange", sound: "purple",
  storage: "teal", apps: "green", battery: "green", notifications: "red", lock: "blue", security: "green",
  about: "grey", person: "grey", text: "orange", settings: "grey", search: "grey", more: "grey", back: "grey",
  delete: "red", pin: "grey", archive: "grey", mute: "grey", call: "green", video: "green", camera: "grey",
  message: "green", like: "blue", play: "red", gallery: "purple", clock: "grey", calendar: "red",
  contacts: "teal", flashlight: "orange", location: "blue", moon: "purple", share: "blue", star: "orange",
  add: "blue", check: "green", download: "blue", rotate: "teal", mic: "blue", group: "teal",
  language: "blue", accessibility: "blue", store: "orange", globe: "blue",
  home: "grey", cart: "orange", car: "green", compass: "blue", menu: "grey", send: "blue", scan: "grey",
};

interface Props {
  screen: MockScreen;
  phone: Phone;
  gesture?: Gesture;
}

/**
 * A drawn picture of the user's phone screen, in their brand's style, with the button to press
 * circled (docs/DESIGN.md §17.1). Used when no real screenshot exists. Every label is real text.
 */
export function MockPhone({ screen, phone, gesture = "tap" }: Props) {
  const { t, lang } = useApp();
  const frame = frameFor(phone);
  const { layout, items, bar = [], target } = screen;
  const isTarget = (area: MockScreen["target"]["area"], i: number) => target.area === area && target.index === i;
  const ring = (on: boolean) => (on ? <Ring gesture={gesture} /> : null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // The screen has a fixed height like a real phone. If the circled button falls below the
  // bottom edge, scroll its page (an app's middle part, else the whole body) until it shows.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const hit = body?.querySelector<HTMLElement>(".is-target");
    if (!body || !hit) return;
    const box = hit.closest<HTMLElement>(".app-content") ?? body;
    box.scrollTop = 0;
    const below = hit.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
    if (below > 0) box.scrollTop = below + 12;
  }, [screen]);

  let body: ReactNode;
  if (layout === "app" && screen.app) {
    body = <AppScreen screen={screen} app={screen.app} lang={lang} isTarget={isTarget} ring={ring} />;
  } else if (layout === "dialog") {
    body = (
      <div className="mock-dialog-wrap">
        <div className="mock-ghost" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="mock-scrim" aria-hidden />
        <div className="mock-dialog" role="group">
          {screen.title && <div className="mock-dialog-title">{screen.title}</div>}
          {screen.message && <p className="mock-dialog-msg">{screen.message}</p>}
          <div className="mock-dialog-btns">
            {items.map((it, i) => (
              <span key={i} className={`mock-dialog-btn ${isTarget("items", i) ? "is-target" : ""}`}>
                {it.label}
                {ring(isTarget("items", i))}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  } else if (layout === "home") {
    body = (
      <div className={`mock-home ${items.some((it) => labelWidth(it.label) > 4.2) ? "mock-home-wide" : ""}`}>
        {items.map((it, i) => (
          <span key={i} className={`mock-app ${isTarget("items", i) ? "is-target" : ""}`}>
            {it.app ? (
              <AppMark app={it.app} className="mock-app-icon" />
            ) : (
              <span className={`mock-app-icon hue-${it.icon ? HUE[it.icon] : "grey"}`}>
                <ItemIcon icon={it.icon} fallback={Circle} />
              </span>
            )}
            <span className="mock-app-label">{it.label}</span>
            {ring(isTarget("items", i))}
          </span>
        ))}
      </div>
    );
  } else if (layout === "quick") {
    body = (
      <div className="mock-quick">
        <div className="mock-bright" aria-hidden>
          <Sun />
          <span />
        </div>
        <div className="mock-tiles">
          {items.map((it, i) => (
            <span key={i} className={`mock-tile ${it.toggle ? "is-on" : ""} ${isTarget("items", i) ? "is-target" : ""}`}>
              <span className="mock-tile-icon">
                <ItemIcon icon={it.icon} fallback={Circle} />
              </span>
              <span className="mock-tile-label">{it.label}</span>
              {ring(isTarget("items", i))}
            </span>
          ))}
        </div>
      </div>
    );
  } else {
    // list (Settings-style) and app (inside an app) share the header + rows shape. The Settings
    // main page has a big title, no back arrow and a search box instead of the magnifier.
    const home = layout === "list" && SETTINGS_TITLE.test(screen.title ?? "");
    body = (
      <>
        <div className={`mock-head mock-head-${layout} ${home ? "mock-head-home" : ""}`}>
          {layout === "list" && !home && <ArrowLeft className="mock-head-back" aria-hidden />}
          <span className="mock-title">{screen.title ?? ""}</span>
          {bar.length > 0 && (
            <span className="mock-bar">
              {bar.map((b, i) => (
                <span key={i} className={`mock-bar-btn ${home && b.icon === "search" ? "mock-searchbox" : ""} ${isTarget("bar", i) ? "is-target" : ""}`} title={b.label}>
                  <ItemIcon icon={b.icon} fallback={Circle} />
                  <span className={home && b.icon === "search" ? "" : "sr-only"}>{b.label}</span>
                  {ring(isTarget("bar", i))}
                </span>
              ))}
            </span>
          )}
        </div>
        <div className={`mock-card mock-card-${layout}`}>
          {items.map((it, i) => (
            <Row key={i} item={it} layout={layout} target={isTarget("items", i)}>
              {ring(isTarget("items", i))}
            </Row>
          ))}
        </div>
      </>
    );
  }

  return (
    <figure className="mock-figure">
      <div className="mock" data-skin={skinFor(phone.brand)} data-layout={layout} data-cutout={frame.cutout} data-app={layout === "app" ? screen.app : undefined} data-view={layout === "app" && screen.app ? screen.view : undefined}>
        <div className="mock-screen">
          <div className="mock-status" aria-hidden>
            <span className="mock-cutout" />
            <span className="mock-status-icons">
              <SignalHigh />
              <Wifi />
              <BatteryFull />
            </span>
          </div>
          <div className="mock-body" ref={bodyRef}>{body}</div>
          <div className={`mock-nav mock-nav-${frame.nav}`} aria-hidden>
            {frame.nav === "buttons" ? (
              <>
                <Triangle />
                <Circle />
                <Square />
              </>
            ) : (
              <span />
            )}
          </div>
        </div>
      </div>
      <figcaption className="mock-note">
        <Pencil aria-hidden />
        {t("mock_note")}
      </figcaption>
    </figure>
  );
}

/** The app's icon: its brand colour with a plain picture (styles.css .app-mark). */
function AppMark({ app, className = "" }: { app: MockApp; className?: string }) {
  const G = APP_LOOK[app].glyph;
  return (
    <span className={`app-mark app-mark-${app} ${className}`} aria-hidden>
      {typeof G === "string" ? <b>{G}</b> : <G />}
    </span>
  );
}

type Area = MockScreen["target"]["area"];

// Made-up content colours, times and lengths, so app pages look lived-in rather than grey boxes.
const AVATAR = ["#f4a259", "#5b8def", "#e76f8a", "#43aa8b", "#9b7ede", "#f6c344"];
const THUMB = [
  "linear-gradient(135deg, #f6a35b, #e0567a)", "linear-gradient(135deg, #4facfe, #3a5bd9)",
  "linear-gradient(135deg, #43e97b, #2c9a8a)", "linear-gradient(135deg, #fbc2eb, #a18cd1)",
  "linear-gradient(135deg, #ffd86f, #fc6262)", "linear-gradient(135deg, #89f7fe, #66a6ff)",
];
const TIMES = ["10:24", "09:51", "08:15", "07:02", "06:40", "05:12"];
const TILE = ["#00a650", "#f08a12", "#e5483d", "#2f7cf6", "#9b59b6", "#11a3a3"];
const DURATIONS = ["12:34", "8:05", "21:47", "3:16", "15:02", "6:58"];
// Pictures from the colour emoji font stand in for profile photos and Grab's drawn icons.
const FACES = ["👨🏻", "👩🏻", "👴🏽", "👵🏻", "🧑🏾", "👩🏽"];
const FOOD = [
  { name: "Nasi Lemak Ayam", pic: "🍛", bg: "linear-gradient(135deg, #ffd59e, #f29e4c)", off: 3, stars: "4.5", km: "0.8km" },
  { name: "Tom Yam Seafood", pic: "🍜", bg: "linear-gradient(135deg, #ffb59e, #e0603b)", off: 7, stars: "4.7", km: "2.5km" },
];

/** Grab's service pictures, by the tile's name in any language, else by its icon. */
function grabPicture(it: ScreenItem): string {
  const l = it.label.toLowerCase();
  if (/food|美食|外卖|makan|உணவு/.test(l)) return "🍳";
  if (/mall|商城|மால்/.test(l)) return "🛍️";
  if (/mart|超市|kedai/.test(l)) return "🛒";
  if (/express|快递|kurier|courier/.test(l)) return "📦";
  if (/dine|堂食/.test(l)) return "🍔";
  if (/map|地图|peta|வரைபடம்/.test(l)) return "🗺️";
  return ({ car: "🚗", cart: "🛒", store: "🏪", download: "📦", location: "🗺️", home: "🏠", clock: "⏰", star: "⭐", calendar: "📅", gallery: "🖼️" } as Partial<Record<ScreenIcon, string>>)[it.icon ?? "car"] ?? "🚗";
}

/** The title of the Settings main page, in the four languages. */
const SETTINGS_TITLE = /^(settings|设置|設定|tetapan|அமைப்புகள்)$/i;

/** Words printed on fixed parts of an app's main page (never circled), in the reply language. */
const DECOR: Record<Lang, { waSearch: string; waChips: string[]; grabBanner: string; grabJoin: string; grabOff: (rm: number) => string }> = {
  en: { waSearch: "Ask Meta AI or Search", waChips: ["All", "Unread", "Favourites", "Groups"], grabBanner: "Earn GrabCoins as you ride", grabJoin: "Join now", grabOff: (rm) => `RM${rm}.00 off` },
  zh: { waSearch: "询问 Meta AI 或搜索", waChips: ["全部", "未读", "收藏", "群组"], grabBanner: "坐车赚 GrabCoins", grabJoin: "立即参加", grabOff: (rm) => `减 RM${rm}.00` },
  ms: { waSearch: "Tanya Meta AI atau Cari", waChips: ["Semua", "Belum dibaca", "Kegemaran", "Kumpulan"], grabBanner: "Kumpul GrabCoins setiap kali naik", grabJoin: "Sertai sekarang", grabOff: (rm) => `Diskaun RM${rm}.00` },
  ta: { waSearch: "Meta AI-யிடம் கேளுங்கள் அல்லது தேடுங்கள்", waChips: ["அனைத்தும்", "படிக்காதவை", "பிடித்தவை", "குழுக்கள்"], grabBanner: "பயணம் செய்து GrabCoins பெறுங்கள்", grabJoin: "இப்போது சேருங்கள்", grabOff: (rm) => `RM${rm}.00 தள்ளுபடி` },
};

/** Inside one of the MOCK_APPS: its header, its main-page shape, and its bottom tabs. */
function AppScreen({ screen, app, lang, isTarget, ring }: {
  screen: MockScreen;
  app: MockApp;
  lang: Lang;
  isTarget: (area: Area, i: number) => boolean;
  ring: (on: boolean) => ReactNode;
}) {
  const look = APP_LOOK[app];
  const d = DECOR[lang];
  const { items, bar = [], tabs = [], search } = screen;
  const typed = !!search; // text in the search box: the rows are search suggestions
  const inner = !!screen.view; // a page inside the app: no main-page extras, a back arrow
  const mainPage = !inner && (!screen.title || screen.title.toLowerCase() === look.name.toLowerCase());
  const cls = (base: string, i: number, it?: ScreenItem) =>
    [base, isTarget("items", i) && "is-target", it?.selected && "is-selected"].filter(Boolean).join(" ");

  let content: ReactNode;
  if (typed || inner) {
    // Search suggestions, places and results: a small grey picture, the name, a grey second line.
    const rows = items.map((it, i) => (
      <div key={i} className={cls("mock-row app-suggest", i, it)}>
        {it.icon ? <ItemIcon icon={it.icon} fallback={Circle} /> : typed ? <Search aria-hidden /> : <Clock aria-hidden />}
        <span className="mock-text">
          <span className="mock-label">{it.label}</span>
          {it.detail && <span className="mock-detail">{it.detail}</span>}
        </span>
        {ring(isTarget("items", i))}
      </div>
    ));
    content =
      screen.view === "map" ? (
        <>
          <span className="app-map" aria-hidden>
            <i /><i /><i />
            <b className="app-map-me" />
            <MapPin className="app-map-pin" />
          </span>
          <div className="app-sheet">{rows}</div>
        </>
      ) : (
        rows
      );
  } else if (look.content === "chat") {
    content = items.map((it, i) => (
      <div key={i} className={cls("mock-row app-chat", i, it)}>
        <span className="mock-avatar app-avatar-big" style={{ background: AVATAR[i % AVATAR.length] }}>
          {!it.icon || it.icon === "group" ? <span className="app-emoji">{it.icon ? "👨‍👩‍👧" : FACES[i % FACES.length]}</span> : <ItemIcon icon={it.icon} fallback={UserRound} />}
          {it.selected && (
            <span className="mock-avatar-check">
              <Check />
            </span>
          )}
        </span>
        <span className="mock-text">
          <span className="mock-label">{it.label}</span>
          {it.detail && <span className="mock-detail">{it.detail}</span>}
        </span>
        <span className="app-chat-side" aria-hidden>
          <span className="app-time">{TIMES[i % TIMES.length]}</span>
          {i === 0 && <span className="app-badge">2</span>}
        </span>
        {ring(isTarget("items", i))}
      </div>
    ));
  } else if (look.content === "video" || look.content === "post") {
    content = items.map((it, i) => {
      const meta = (
        <span className="app-meta">
          <span className="mock-avatar app-avatar" style={{ background: AVATAR[i % AVATAR.length] }}>
            <ItemIcon icon={it.icon} fallback={UserRound} />
          </span>
          <span className="mock-text">
            <span className="mock-label">{it.label}</span>
            {it.detail && <span className="mock-detail">{it.detail}</span>}
          </span>
          <Ellipsis className="app-meta-more" aria-hidden />
        </span>
      );
      return (
        <div key={i} className={cls(`app-${look.content}`, i, it)}>
          {look.content === "post" && meta}
          <span className="app-thumb" style={{ background: THUMB[i % THUMB.length] }}>
            {look.content === "video" && (
              <>
                <Play aria-hidden />
                <span className="app-duration" aria-hidden>{DURATIONS[i % DURATIONS.length]}</span>
              </>
            )}
          </span>
          {look.content === "video" && meta}
          {look.content === "post" && (
            <span className="app-post-actions" aria-hidden>
              <ThumbsUp />
              <MessageCircle />
              <Share2 />
            </span>
          )}
          {ring(isTarget("items", i))}
        </div>
      );
    });
  } else if (look.content === "grid") {
    content = (
      <div className="app-grid">
        {items.map((it, i) => (
          <div key={i} className={cls("app-product", i, it)}>
            <span className="app-thumb" style={{ background: THUMB[(i + 2) % THUMB.length] }}>
              <ItemIcon icon={it.icon} fallback={ShoppingBag} />
            </span>
            <span className="mock-label">{it.label}</span>
            {it.detail && <span className="app-price">{it.detail}</span>}
            {ring(isTarget("items", i))}
          </div>
        ))}
      </div>
    );
  } else if (look.content === "tiles") {
    content = (
      <div className="app-tiles">
        {items.map((it, i) => (
          <div key={i} className={cls("app-tile", i, it)}>
            <span className="app-tile-ic" style={{ color: TILE[i % TILE.length] }}>
              {app === "grab" ? <span className="app-emoji">{grabPicture(it)}</span> : <ItemIcon icon={it.icon} fallback={Circle} />}
            </span>
            <span className="mock-label">{it.label}</span>
            {ring(isTarget("items", i))}
          </div>
        ))}
      </div>
    );
  } else {
    // side: a full-screen video with the action buttons down the right edge (TikTok), the
    // poster's picture above them, a turning record below, and the caption bottom left.
    content = (
      <div className="app-side-wrap">
        <div className="app-caption" aria-hidden>
          <b>@</b>
          <i />
          <i />
        </div>
        <div className="app-side">
          <span className="app-side-avatar" aria-hidden>
            <UserRound />
            <Plus />
          </span>
          {items.map((it, i) => (
            <div key={i} className={cls(`app-side-btn ${it.icon ? "" : "is-text"}`, i, it)}>
              {it.icon === "like" ? <Heart aria-hidden /> : it.icon && <ItemIcon icon={it.icon} fallback={Circle} />}
              <span className="app-side-label">{it.detail ?? it.label}</span>
              {ring(isTarget("items", i))}
            </div>
          ))}
          <span className="app-disc" aria-hidden>
            <Disc3 />
          </span>
        </div>
      </div>
    );
  }

  // Fixed parts of each app's main page that are never pressed in a step (their few words are in DECOR).
  const decor: ReactNode = typed || inner || (app === "facebook" && !mainPage) ? null : (
    {
      whatsapp: (
        <>
          <span className="app-fake-search" aria-hidden><Search /><span>{d.waSearch}</span></span>
          <span className="app-wa-chips" aria-hidden>{d.waChips.map((c) => <i key={c}>{c}</i>)}</span>
        </>
      ),
      wechat: <span className="app-fake-search" aria-hidden><Search /></span>,
      telegram: null,
      youtube: <span className="app-chips" aria-hidden><i /><i /><i /><i /></span>,
      facebook: (
        <span className="app-fb-top" aria-hidden>
          <span className="app-composer">
            <span className="mock-avatar app-avatar" style={{ background: AVATAR[3] }}><UserRound /></span>
            <i />
            <Images />
          </span>
          <span className="app-stories"><i /><i /><i /><i /></span>
        </span>
      ),
      shopee: (
        <span className="app-shop-top" aria-hidden>
          <span className="app-banner" />
          <span className="app-cats">{[Store, Play, Star, Download, Globe].map((C, k) => <span key={k}><C /></span>)}</span>
        </span>
      ),
      grab: (
        <>
          <span className="app-dots" aria-hidden><i /><i /></span>
          <span className="app-banner app-banner-grab" aria-hidden>
            <i>{d.grabBanner}</i>
            <b>{d.grabJoin}</b>
            <span className="app-emoji">🎁</span>
          </span>
          <span className="app-food" aria-hidden>
            {FOOD.map((f) => (
              <span key={f.name}>
                <span className="app-thumb" style={{ background: f.bg }}>
                  <span className="app-emoji">{f.pic}</span>
                  <i>{d.grabOff(f.off)}</i>
                </span>
                <b>{f.name}</b>
                <small>★ {f.stars}<span>{f.km}</span></small>
              </span>
            ))}
          </span>
        </>
      ),
      tiktok: null,
    }[app]
  );
  const Fab = typed || inner ? null : ({ whatsapp: MessageSquarePlus, telegram: Pencil, grab: Bus } as Partial<Record<MockApp, LucideIcon>>)[app];

  return (
    <>
      <div className="app-head">
        {typed || inner ? <ArrowLeft className="mock-head-back" aria-hidden /> : <AppMark app={app} />}
        {search !== undefined ? (
          <span className={`app-search ${isTarget("search", 0) ? "is-target" : ""}`}>
            <Search aria-hidden />
            <span className={typed ? "" : "app-search-hint"}>{search || screen.title || ""}</span>
            {ring(isTarget("search", 0))}
          </span>
        ) : (
          <span className={`mock-title app-title ${mainPage ? "app-title-main" : ""}`}>{screen.title ?? (inner ? "" : look.name)}</span>
        )}
        {app === "grab" && !typed && !inner && (
          <span className="app-grab-me" aria-hidden>
            <b>G</b>
            <span><UserRound /></span>
          </span>
        )}
        {bar.length > 0 && (
          <span className="mock-bar">
            {bar.map((b, i) => (
              <span key={i} className={`mock-bar-btn ${isTarget("bar", i) ? "is-target" : ""}`} title={b.label}>
                <ItemIcon icon={b.icon} fallback={Circle} />
                <span className="sr-only">{b.label}</span>
                {ring(isTarget("bar", i))}
              </span>
            ))}
          </span>
        )}
      </div>
      <div className={`app-content app-content-${typed ? "suggest" : look.content}`}>
        {decor}
        {content}
        {Fab && <span className="app-fab" aria-hidden><Fab /></span>}
      </div>
      {screen.button && (
        <div className="app-cta-wrap">
          <span className={`app-cta ${isTarget("button", 0) ? "is-target" : ""}`}>
            {screen.button}
            {ring(isTarget("button", 0))}
          </span>
        </div>
      )}
      {tabs.length > 0 && (
        <div className="app-tabs">
          {tabs.map((b, i) => (
            <span key={i} className={`app-tab ${isTarget("tabs", i) ? "is-target" : ""}`} title={b.label}>
              <span className="app-tab-ic"><ItemIcon icon={b.icon} fallback={Circle} /></span>
              <span className="app-tab-label">{b.label}</span>
              {ring(isTarget("tabs", i))}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

function Row({ item, layout, target, children }: { item: ScreenItem; layout: "list" | "app"; target: boolean; children: ReactNode }) {
  const hue = item.icon ? HUE[item.icon] : "grey";
  return (
    <div className={["mock-row", target && "is-target", item.selected && "is-selected"].filter(Boolean).join(" ")}>
      {layout === "app" ? (
        <span className={`mock-avatar hue-${hue}`}>
          <ItemIcon icon={item.icon} fallback={UserRound} />
          {item.selected && (
            <span className="mock-avatar-check">
              <Check />
            </span>
          )}
        </span>
      ) : (
        item.icon && (
          <span className={`mock-ic hue-${hue}`}>
            <ItemIcon icon={item.icon} fallback={Circle} />
          </span>
        )
      )}
      <span className="mock-text">
        <span className="mock-label">{item.label}</span>
        {item.detail && <span className="mock-detail">{item.detail}</span>}
      </span>
      {item.toggle !== undefined ? (
        <span className={`mock-switch ${item.toggle ? "is-on" : ""}`} aria-hidden>
          <span />
        </span>
      ) : (
        layout === "list" && <ChevronRight className="mock-chev" aria-hidden />
      )}
      {children}
    </div>
  );
}

/** Rough label width in big-text characters: a Chinese character is about twice a Latin letter. */
function labelWidth(label: string): number {
  return Math.max(...label.split(" ").map((w) => [...w].reduce((n, ch) => n + (/[⺀-￯]/.test(ch) ? 1 : 0.55), 0)));
}

function ItemIcon({ icon, fallback }: { icon?: ScreenIcon; fallback: LucideIcon }) {
  const I = icon ? ICON[icon] : fallback;
  return <I aria-hidden />;
}

/** The same pulsing ring and hand as on guide screenshots. */
function Ring({ gesture }: { gesture: Gesture }) {
  const G = GESTURE_ICON[gesture];
  return (
    <span className={`ring ring-${gesture} mock-ring`} aria-hidden>
      <span className="hand">
        <G />
      </span>
    </span>
  );
}
