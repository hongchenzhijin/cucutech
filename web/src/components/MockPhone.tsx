import type { ReactNode } from "react";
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
  type LucideIcon,
} from "lucide-react";
import type { Gesture, MockScreen, Phone, ScreenIcon, ScreenItem } from "../shared/types.ts";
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
  const { t } = useApp();
  const frame = frameFor(phone);
  const { layout, items, bar = [], target } = screen;
  const isTarget = (area: "items" | "bar", i: number) => target.area === area && target.index === i;
  const ring = (on: boolean) => (on ? <Ring gesture={gesture} /> : null);

  let body: ReactNode;
  if (layout === "dialog") {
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
            <span className={`mock-app-icon hue-${it.icon ? HUE[it.icon] : "grey"}`}>
              <ItemIcon icon={it.icon} fallback={Circle} />
            </span>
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
    // list (Settings-style) and app (inside an app) share the header + rows shape.
    body = (
      <>
        <div className={`mock-head mock-head-${layout}`}>
          {layout === "list" && <ArrowLeft className="mock-head-back" aria-hidden />}
          <span className="mock-title">{screen.title ?? ""}</span>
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
      <div className="mock" data-skin={skinFor(phone.brand)} data-layout={layout} data-cutout={frame.cutout}>
        <div className="mock-screen">
          <div className="mock-status" aria-hidden>
            <span className="mock-cutout" />
            <span className="mock-status-icons">
              <SignalHigh />
              <Wifi />
              <BatteryFull />
            </span>
          </div>
          <div className="mock-body">{body}</div>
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
