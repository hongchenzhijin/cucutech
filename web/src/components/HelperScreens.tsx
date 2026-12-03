// Drawn phone screens for the CucuHelp app tour (pages/HelperPage.tsx). Pictures only: nothing in
// here is pressable. Styles in helper.css (all text inside the phone is 24px, CLAUDE.md rule 3).
import type { ReactNode } from "react";
import {
  ArrowLeft,
  BatteryFull,
  Camera,
  Check,
  EllipsisVertical,
  Globe,
  HandHelping,
  Images,
  Lock,
  MessageCircle,
  Mic,
  Phone as PhoneIcon,
  Pin,
  Pointer,
  Search,
  SignalHigh,
  ThumbsUp,
  Trash2,
  Volume2,
  Wifi,
  X,
  type LucideIcon,
} from "lucide-react";

// ---------- Frame ----------

export function Phone({ children, dim = false }: { children: ReactNode; dim?: boolean }) {
  return (
    <div className="hp-phone" aria-hidden>
      <div className="hp-phone-screen">
        <div className="hp-status">
          <span>10:30</span>
          <span className="hp-status-icons">
            <SignalHigh />
            <Wifi />
            <BatteryFull />
          </span>
        </div>
        <div className="hp-phone-body">{children}</div>
        {dim && <div className="hp-dim" />}
        <div className="hp-navbar">
          <span />
        </div>
      </div>
    </div>
  );
}

/** The orange floating Help button. */
export function Bubble({ pos = "side", pulse = true }: { pos?: "side" | "bin"; pulse?: boolean }) {
  return (
    <span className={`hp-bubble hp-bubble-${pos} ${pulse ? "is-pulsing" : ""}`}>
      <HandHelping />
    </span>
  );
}

/** A finger that taps, or presses and holds, on its parent (which must be position: relative). */
export function Finger({ hold = false }: { hold?: boolean }) {
  return (
    <span className={`hp-finger ${hold ? "is-hold" : ""}`}>
      <Pointer />
    </span>
  );
}

/** Wraps something with the orange "press here" ring. */
export function Target({ children, hold, className = "" }: { children: ReactNode; hold?: boolean; className?: string }) {
  return (
    <span className={`hp-target ${className}`}>
      {children}
      <span className="hp-ring" />
      <Finger hold={hold} />
    </span>
  );
}

// ---------- Home screen ----------

const APPS: { icon: LucideIcon; hue: string }[] = [
  { icon: PhoneIcon, hue: "green" },
  { icon: MessageCircle, hue: "wa" },
  { icon: ThumbsUp, hue: "blue" },
  { icon: Camera, hue: "grey" },
  { icon: Images, hue: "pink" },
  { icon: Globe, hue: "orange" },
  { icon: Volume2, hue: "purple" },
  { icon: Search, hue: "teal" },
];

export function HomeScreen({ children }: { children?: ReactNode }) {
  return (
    <div className="hp-home">
      <div className="hp-clock">10:30</div>
      <div className="hp-apps">
        {APPS.map(({ icon: Icon, hue }, i) => (
          <span key={i} className={`hp-app hue-${hue}`}>
            <Icon />
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}

// ---------- WhatsApp-style chat list ----------

export interface Chat {
  name: string;
  msg: string;
  hue: string;
}

export function ChatList({
  chats,
  target,
  hold,
  selected,
  barTarget,
  pinned,
}: {
  chats: Chat[];
  /** Row to circle. */
  target?: number;
  hold?: boolean;
  /** Row shown as selected (after a long press): the top bar shows pin and bin. */
  selected?: number;
  barTarget?: "pin" | "bin";
  /** Row with a pin mark. */
  pinned?: number;
}) {
  const selecting = selected !== undefined;
  const barIcon = (Icon: LucideIcon, name: "pin" | "bin") =>
    barTarget === name ? (
      <Target>
        <Icon />
      </Target>
    ) : (
      <Icon />
    );
  return (
    <div className="hp-app-screen">
      <div className={`hp-appbar ${selecting ? "is-selecting" : ""}`}>
        {selecting ? (
          <>
            <ArrowLeft />
            <span className="hp-appbar-title">1</span>
            <span className="hp-appbar-icons">
              {barIcon(Pin, "pin")}
              {barIcon(Trash2, "bin")}
              <EllipsisVertical />
            </span>
          </>
        ) : (
          <>
            <span className="hp-appbar-title">WhatsApp</span>
            <span className="hp-appbar-icons">
              <Camera />
              <Search />
              <EllipsisVertical />
            </span>
          </>
        )}
      </div>
      <div className="hp-chats">
        {chats.map((c, i) => {
          const row = (
            <span className={`hp-chat ${selected === i ? "is-selected" : ""}`}>
              <span className={`hp-avatar hue-${c.hue}`}>{selected === i ? <Check /> : c.name.slice(0, 1)}</span>
              <span className="hp-chat-text">
                <span className="hp-chat-name">{c.name}</span>
                <span className="hp-chat-msg">{c.msg}</span>
              </span>
              {pinned === i && <Pin className="hp-chat-pin" />}
            </span>
          );
          return (
            <div key={c.name} className="hp-chat-wrap">
              {target === i ? (
                <Target hold={hold} className="hp-target-row">
                  {row}
                </Target>
              ) : (
                row
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- CucuTech's own pieces ----------

/** The instruction card CucuTech shows over another app. */
export function HelpCard({ text, buttons, pressed, top = false }: { text: string; buttons: string[]; pressed?: number; top?: boolean }) {
  return (
    <div className={`hp-card ${top ? "is-top" : ""}`}>
      <p className="hp-card-text">
        <Volume2 className="hp-speaking" />
        {text}
      </p>
      <div className="hp-card-btns">
        {buttons.map((b, i) =>
          pressed === i ? (
            <Target key={b} className="hp-target-btn">
              <span className="hp-btn is-primary">{b}</span>
            </Target>
          ) : (
            <span key={b} className={`hp-btn ${i === 0 ? "is-primary" : ""}`}>
              {b}
            </span>
          ),
        )}
      </div>
    </div>
  );
}

/** "I'm listening…" sheet, with what the person said. */
export function Listening({ label, said }: { label: string; said?: string }) {
  return (
    <div className="hp-sheet">
      {said && <div className="hp-said">“{said}”</div>}
      <div className="hp-listen">
        <span className="hp-mic">
          <Mic />
        </span>
        <span className="hp-waves">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      </div>
      <p className="hp-sheet-text">{label}</p>
    </div>
  );
}

/** A bottom sheet with a message and buttons (questions, answers, verdicts). */
export function Sheet({
  text,
  buttons = [],
  tone = "plain",
  icon: Icon,
  target,
}: {
  text: string;
  buttons?: string[];
  tone?: "plain" | "danger" | "good";
  icon?: LucideIcon;
  target?: number;
}) {
  return (
    <div className={`hp-sheet tone-${tone}`}>
      <p className="hp-sheet-text">
        {Icon && <Icon className="hp-sheet-icon" />}
        {text}
      </p>
      {buttons.length > 0 && (
        <div className="hp-card-btns">
          {buttons.map((b, i) =>
            target === i ? (
              <Target key={b} className="hp-target-btn">
                <span className="hp-btn is-primary">{b}</span>
              </Target>
            ) : (
              <span key={b} className={`hp-btn ${i === 0 ? "is-primary" : ""}`}>
                {b}
              </span>
            ),
          )}
        </div>
      )}
    </div>
  );
}

/** A centred pop-up, like an app's own "Delete this chat?" box. */
export function Dialog({ text, buttons, target, danger }: { text: string; buttons: string[]; target?: number; danger?: number }) {
  return (
    <div className="hp-dialog-wrap">
      <div className="hp-dialog">
        <p>{text}</p>
        <div className="hp-dialog-btns">
          {buttons.map((b, i) => {
            const btn = <span className={`hp-dialog-btn ${danger === i ? "is-danger" : ""}`}>{b}</span>;
            return target === i ? (
              <Target key={b} className="hp-target-btn">
                {btn}
              </Target>
            ) : (
              <span key={b}>{btn}</span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function Toast({ text }: { text: string }) {
  return (
    <div className="hp-toast">
      <Check />
      {text}
    </div>
  );
}

export function Badge({ text }: { text: string }) {
  return (
    <div className="hp-badge">
      <span className="hp-badge-dot" />
      {text}
    </div>
  );
}

// ---------- Other apps ----------

export function PostScreen({ text }: { text: string }) {
  return (
    <div className="hp-app-screen">
      <div className="hp-appbar hp-appbar-fb">
        <span className="hp-appbar-title">facebook</span>
        <span className="hp-appbar-icons">
          <Search />
        </span>
      </div>
      <div className="hp-post">
        <div className="hp-post-head">
          <span className="hp-avatar hue-orange">K</span>
          <span className="hp-chat-name">Kedai Buah</span>
        </div>
        <p className="hp-post-text">{text}</p>
        <div className="hp-post-photo">
          <span />
          <span />
          <span />
        </div>
      </div>
    </div>
  );
}

export function SmsScreen({ from, text }: { from: string; text: string }) {
  return (
    <div className="hp-app-screen">
      <div className="hp-appbar">
        <ArrowLeft />
        <span className="hp-appbar-title">{from}</span>
      </div>
      <div className="hp-sms">
        <span className="hp-sms-from">66300</span>
        <div className="hp-sms-bubble">{text}</div>
      </div>
    </div>
  );
}

export function AdScreen({ text, closeTarget }: { text: string; closeTarget: boolean }) {
  return (
    <div className="hp-ad">
      <span className="hp-ad-close">
        {closeTarget ? (
          <Target>
            <X />
          </Target>
        ) : (
          <X />
        )}
      </span>
      <div className="hp-ad-burst">90%</div>
      <p className="hp-ad-text">{text}</p>
      <span className="hp-ad-btn">▶ ▶ ▶</span>
    </div>
  );
}

export interface Field {
  label: string;
  value: string;
  ok?: boolean;
  focus?: boolean;
}

export function FormScreen({ title, fields, submit, submitTarget }: { title: string; fields: Field[]; submit: string; submitTarget?: boolean }) {
  const button = <span className="hp-submit">{submit}</span>;
  return (
    <div className="hp-app-screen hp-web">
      <div className="hp-urlbar">
        <Lock />
        <span>hospital.my</span>
      </div>
      <div className="hp-form">
        <div className="hp-form-title">{title}</div>
        {fields.map((f) => (
          <div key={f.label} className={`hp-field ${f.focus ? "is-focus" : ""}`}>
            <span className="hp-field-label">{f.label}</span>
            <span className="hp-field-box">
              {f.value}
              {f.ok && <Check className="hp-field-ok" />}
            </span>
          </div>
        ))}
        {submitTarget ? <Target className="hp-target-btn">{button}</Target> : button}
      </div>
    </div>
  );
}

export function LockScreen({ kind, title, done, later }: { kind: string; title: string; done: string; later: string }) {
  return (
    <div className="hp-lock">
      <Lock className="hp-lock-icon" />
      <div className="hp-lock-time">8:00</div>
      <div className="hp-alarm">
        <span className="hp-alarm-kind">💊 {kind}</span>
        <span className="hp-alarm-title">{title}</span>
        <span className="hp-btn is-primary">{done}</span>
        <span className="hp-btn">{later}</span>
      </div>
    </div>
  );
}

export function SkillHome({ title, task, go }: { title: string; task: string; go: string }) {
  return (
    <div className="hp-app-screen hp-cucu">
      <div className="hp-appbar hp-appbar-cucu">
        <HandHelping />
        <span className="hp-appbar-title">CucuHelp</span>
      </div>
      <div className="hp-skills">
        <div className="hp-skills-title">{title}</div>
        <div className="hp-skill">
          <span className="hp-chat-name">{task}</span>
          <Target className="hp-target-btn">
            <span className="hp-btn is-primary">▶ {go}</span>
          </Target>
        </div>
      </div>
    </div>
  );
}

export function CallChooser({ title, people }: { title: string; people: { name: string; hue: string }[] }) {
  return (
    <div className="hp-calls">
      <p className="hp-sheet-text">{title}</p>
      <div className="hp-call-tiles">
        {people.map((p, i) => {
          const tile = (
            <span className="hp-call-tile">
              <span className={`hp-avatar hp-avatar-lg hue-${p.hue}`}>{p.name.slice(0, 1)}</span>
              <span className="hp-chat-name">{p.name}</span>
            </span>
          );
          return i === 0 ? (
            <Target key={p.name} className="hp-target-btn">
              {tile}
            </Target>
          ) : (
            <span key={p.name}>{tile}</span>
          );
        })}
      </div>
    </div>
  );
}

export function Calling({ name, text }: { name: string; text: string }) {
  return (
    <div className="hp-calling">
      <span className="hp-avatar hp-avatar-xl hue-green">{name.slice(0, 1)}</span>
      <span className="hp-calling-name">{name}</span>
      <span className="hp-calling-text">{text}</span>
      <span className="hp-hangup">
        <PhoneIcon />
      </span>
    </div>
  );
}
