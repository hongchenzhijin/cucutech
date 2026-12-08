import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  ImagePlus,
  Info,
  MessageCircle,
  SendHorizontal,
  ShieldAlert,
  ShieldCheck,
  Users,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ChatAction, ChatResponse, ChatStep, ChatTurn, Phone } from "../shared/types.ts";
import { resolveSteps, tr } from "../shared/guide.ts";
import { go, useApp } from "../lib/app.tsx";
import { brandName } from "../lib/brands.ts";
import { askChat, shrinkPhoto } from "../lib/chatApi.ts";
import { guideById } from "../lib/guides.ts";
import { speak, stopSpeaking } from "../lib/speech.ts";
import { MicButton } from "./MicButton.tsx";
import { MockPhone } from "./MockPhone.tsx";

export interface Quote {
  guideId: string;
  stepId: string;
  index: number;
  say: string;
}

export interface Message {
  role: "user" | "assistant";
  text: string;
  quote?: Quote;
  photo?: string;
  response?: ChatResponse;
  error?: boolean;
}

interface Props {
  guideId?: string;
  quote?: Quote | null;
  initialQuestion?: string;
  onGoToStep?: (stepId: string) => void;
  onClose?: () => void;
  /** Part of a page (the home page): no header or close button. */
  embedded?: boolean;
  /** Keeps the conversation while moving around the site (e.g. home → guide → home). Lost on reload. */
  persistKey?: string;
  /** The chat page: take what the home page handed over (handOffToChat). */
  takeHandOff?: boolean;
}

const memory = new Map<string, Message[]>();

/** Dev pages only (#/thumb): start a conversation with sample messages. */
export function seedChat(key: string, messages: Message[]): void {
  memory.set(key, messages);
}

/** What the home page hands to the chat page: words she said, a photo she picked, or "open the keyboard". */
export interface HandOff {
  question?: string;
  photo?: string;
  type?: boolean;
}
let pending: HandOff | null = null;

/** Called on the home page just before going to #/chat; the chat page picks it up once. */
export function handOffToChat(h: HandOff): void {
  pending = h;
}

/** Enter sends on a computer keyboard; on phones Enter stays a new line. */
const enterSends = typeof matchMedia !== "undefined" && matchMedia("(pointer: fine)").matches;

/** AI chat with step quotes (docs/DESIGN.md §17). Embedded on the home page, or a sheet on a guide. */
export function ChatPanel({ guideId, quote: initialQuote, initialQuestion, onGoToStep, onClose, embedded, persistKey, takeHandOff }: Props) {
  const { t, lang, profile } = useApp();
  const [messages, setMessages] = useState<Message[]>(() => (persistKey && memory.get(persistKey)) || []);
  const [input, setInput] = useState(initialQuestion ?? "");
  const [quote, setQuote] = useState<Quote | null>(initialQuote ?? null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Bring the newest message's start into view, so a long answer is read from the top.
  // Block body on purpose: newer Chrome returns a Promise from scrollIntoView, and an effect
  // that returns a non-function crashes React ("destroy is not a function").
  useEffect(() => {
    if (persistKey) memory.set(persistKey, messages);
    // Nothing said yet: stay at the top so the page header stays in view.
    if (messages.length || busy) lastRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [messages, busy, persistKey]);
  useEffect(() => () => stopSpeaking(), []);
  // Taken once: clearing it first keeps React's dev double-run from sending twice.
  useEffect(() => {
    if (!takeHandOff || !pending) return;
    const h = pending;
    pending = null;
    if (h.photo) {
      // No keyboard: it would cover half the screen. Voice first; Send also works with no words.
      setPhoto(h.photo);
      setNote(t("photo_ready"));
    }
    if (h.question) void send(h.question);
    else if (h.type) inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [takeHandOff]);

  if (!profile) return null;
  const phone = profile.phone;

  async function send(text: string) {
    const question = text.trim() || (photo ? t("photo_default_q") : "");
    if (!question || busy) return;
    const history: ChatTurn[] = messages
      .filter((m) => !m.error)
      .map((m) => ({ role: m.role, text: m.text }))
      .slice(-6);
    const userMsg: Message = { role: "user", text: question, quote: quote ?? undefined, photo: photo ?? undefined };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setNote("");
    setBusy(true);
    const sentQuote = quote;
    const sentPhoto = photo;
    setQuote(null);
    setPhoto(null);
    try {
      const response = await askChat({
        lang,
        phone,
        question,
        quote: sentQuote ? { guideId: sentQuote.guideId, stepId: sentQuote.stepId } : undefined,
        guideId,
        photo: sentPhoto ?? undefined,
        history,
      });
      setMessages((m) => [...m, { role: "assistant", text: response.reply, response }]);
      if (profile!.readAloud) speak([response.reply, ...(response.steps ?? []).map((s) => s.say)].join(" "), lang);
    } catch {
      setMessages((m) => [...m, { role: "assistant", text: t("chat_error"), error: true }]);
    } finally {
      setBusy(false);
    }
  }

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    try {
      setPhoto(await shrinkPhoto(file));
    } catch {
      /* not an image */
    }
  }

  function runAction(a: ChatAction) {
    if (a.type === "go_to_step") {
      if (onGoToStep && a.guideId === guideId) onGoToStep(a.stepId);
      else go(`#/guide/${a.guideId}?step=${a.stepId}`);
      onClose?.();
    } else if (a.type === "open_guide") {
      go(`#/guide/${a.guideId}`);
      onClose?.();
    } else if (a.type === "send_photo") {
      fileRef.current?.click();
    } else if (a.type === "ask_family") {
      setMessages((m) => [...m, { role: "assistant", text: t("family_soon") }]);
    }
  }

  function actionLabel(a: ChatAction): string {
    if (a.type === "go_to_step") {
      const g = guideById(a.guideId);
      const n = g ? resolveSteps(g, phone).findIndex((s) => s.id === a.stepId) + 1 : 0;
      return t("act_go_step", { n: n || "?" });
    }
    if (a.type === "open_guide") return t("act_open_guide", { title: tr(guideById(a.guideId)?.title, lang) });
    if (a.type === "send_photo") return t("act_send_photo");
    return t("act_ask_family");
  }

  const ACTION_ICON: Record<ChatAction["type"], LucideIcon> = { go_to_step: ArrowRight, open_guide: BookOpen, send_photo: Camera, ask_family: Users };

  function sourceLabel(r: ChatResponse): { text: string; kind: string; Icon: LucideIcon } {
    if (r.source === "safety") return { text: t("src_safety"), kind: "warn", Icon: ShieldAlert };
    if (r.source === "guide")
      return r.testedOnPhone ? { text: t("src_guide_tested"), kind: "ok", Icon: BadgeCheck } : { text: t("src_guide"), kind: "info", Icon: BookOpen };
    if (r.source === "brand_facts") return { text: t("src_brand", { brand: brandName(phone.brand, "") }), kind: "ok", Icon: BadgeCheck };
    return { text: t("src_general"), kind: "untested", Icon: Info };
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // isComposing: Chinese/Tamil input methods use Enter to pick a word.
    if (enterSends && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(input);
    }
  }

  const log = (
    <div className="chat-log" aria-live="polite">
      {messages.map((m, i) => {
        const last = i === messages.length - 1 && !busy;
        if (m.role === "user")
          return (
            <div key={i} ref={last ? lastRef : undefined} className="msg msg-user" style={{ scrollMarginTop: 16 }}>
              <div className="bubble">
                {m.quote && <QuoteCard quote={m.quote} />}
                {m.photo && <img className="msg-photo" src={m.photo} alt={t("photo_attached")} />}
                <p>{m.text}</p>
              </div>
            </div>
          );
        const src = m.response && sourceLabel(m.response);
        return (
          <div key={i} ref={last ? lastRef : undefined} className={`msg msg-assistant ${m.error ? "msg-error" : ""}`} style={{ scrollMarginTop: 16 }}>
            <span className="msg-avatar" aria-hidden>
              <HeartHandshake />
            </span>
            <div className="bubble">
              <p>{m.text}</p>
              {m.response?.steps && <StepsCard steps={m.response.steps} phone={phone} />}
              {m.response && (
                <>
                  {m.response.actions.length > 0 && (
                    <div className="msg-actions">
                      {m.response.actions.map((a, j) => {
                        const Icon = ACTION_ICON[a.type];
                        return (
                          <button key={j} className="btn btn-secondary" onClick={() => runAction(a)}>
                            <Icon aria-hidden />
                            {actionLabel(a)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="msg-foot">
                    {src && (
                      <span className={`badge badge-${src.kind}`}>
                        <src.Icon aria-hidden />
                        {src.text}
                      </span>
                    )}
                    <button className="btn btn-quiet" onClick={() => speak([m.text, ...(m.response!.steps ?? []).map((s) => s.say)].join(" "), lang)}>
                      <Volume2 aria-hidden />
                      {t("say_again")}
                    </button>
                  </div>
                  {m.response.mode === "offline" && m.response.source !== "safety" && <span className="muted small">{t("offline_note")}</span>}
                </>
              )}
            </div>
          </div>
        );
      })}
      {busy && (
        <div ref={lastRef} className="msg msg-assistant" style={{ scrollMarginTop: 16 }}>
          <span className="msg-avatar" aria-hidden>
            <HeartHandshake />
          </span>
          <div className="bubble">
            <p className="thinking">
              <span className="dots-anim" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              {t("thinking")}
            </p>
          </div>
        </div>
      )}
    </div>
  );

  const composer = (
    <>
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        {(quote || photo) && (
          <div className="composer-attach">
            {quote && (
              <div className="attach-row">
                <QuoteCard quote={quote} />
                <button type="button" className="btn btn-ghost" onClick={() => setQuote(null)} aria-label={t("remove_quote")}>
                  <X aria-hidden />
                </button>
              </div>
            )}
            {photo && (
              <div className="attach-row">
                <img className="attach-photo" src={photo} alt={t("photo_attached")} />
                <button type="button" className="btn btn-ghost" onClick={() => setPhoto(null)} aria-label={t("remove_quote")}>
                  <X aria-hidden />
                </button>
              </div>
            )}
          </div>
        )}
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t("chat_ph")}
          aria-label={t("chat_ph")}
          rows={2}
        />
        {note && (
          <p className="note composer-note" role="status">
            {note}
          </p>
        )}
        <div className="composer-bar">
          <div className="composer-tools">
            <MicButton onText={(text) => void send(text)} onNote={setNote} />
            <button type="button" className="btn btn-tool" onClick={() => fileRef.current?.click()}>
              <ImagePlus aria-hidden />
              {t("photo_add")}
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void pickPhoto(e.target.files?.[0])} />
          </div>
          <button type="submit" className="btn btn-primary btn-send" disabled={busy || (!input.trim() && !photo)}>
            <SendHorizontal aria-hidden />
            {t("send")}
          </button>
        </div>
      </form>
      <p className="safety">
        <ShieldCheck aria-hidden />
        <span>{t("photo_warn")}</span>
      </p>
    </>
  );

  const empty = !messages.length && !busy;

  if (embedded)
    return (
      <div className={["chat", "chat-home", empty && "chat-empty"].filter(Boolean).join(" ")}>
        {log}
        <div className="composer-wrap stack">{composer}</div>
      </div>
    );

  return (
    <>
      <div className="sheet-head">
        <h2 id="chat-title">
          <span className="icon-chip" aria-hidden>
            <MessageCircle />
          </span>
          {t("chat_title")}
        </h2>
        {onClose && (
          <button className="btn btn-ghost" onClick={onClose}>
            <X aria-hidden />
            {t("close")}
          </button>
        )}
      </div>
      <div className="sheet-body">
        <div className={["chat", empty && "chat-empty"].filter(Boolean).join(" ")}>{log}</div>
      </div>
      <div className="sheet-foot">{composer}</div>
    </>
  );
}

function QuoteCard({ quote }: { quote: Quote }) {
  const { t, lang } = useApp();
  const g = guideById(quote.guideId);
  return (
    <blockquote className="quote">
      <span className="small muted">{t("quote_label")}</span>
      <span className="quote-title">
        {tr(g?.title, lang)} · {t("step_n", { n: quote.index + 1 })}
      </span>
      <span>“{quote.say}”</span>
    </blockquote>
  );
}

/**
 * AI answers shown one step at a time, like the guide player, not as a paragraph. A step with a
 * drawn screen shows it above the words, with the button circled (docs/DESIGN.md §17.1).
 */
function StepsCard({ steps, phone }: { steps: ChatStep[]; phone: Phone }) {
  const { t, lang } = useApp();
  const [i, setI] = useState(0);
  const many = steps.length > 1;
  return (
    <div className="steps-card">
      <div className="steps-card-top">
        <span>{t("follow_steps")}</span>
        {many && <strong>{t("step_of", { n: i + 1, total: steps.length })}</strong>}
      </div>
      {steps[i].screen && <MockPhone key={i} screen={steps[i].screen!} phone={phone} gesture={steps[i].gesture} />}
      <p className="steps-card-text" aria-live="polite">
        {steps[i].say}
      </p>
      {many && (
        <div className="steps-card-nav">
          <button className="btn btn-ghost" disabled={i === 0} onClick={() => setI(i - 1)} aria-label={t("back")}>
            <ChevronLeft aria-hidden />
          </button>
          <button className="btn btn-ghost" onClick={() => speak(steps[i].say, lang)} aria-label={t("say_again")}>
            <Volume2 aria-hidden />
          </button>
          <button className="btn btn-primary btn-grow" disabled={i === steps.length - 1} onClick={() => setI(i + 1)}>
            {t("next")}
            <ChevronRight aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
