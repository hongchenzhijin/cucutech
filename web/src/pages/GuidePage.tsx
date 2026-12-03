import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronLeft,
  CircleCheck,
  CircleHelp,
  ExternalLink,
  Info,
  MessageCircle,
  PartyPopper,
  RotateCcw,
  TriangleAlert,
  Volume2,
} from "lucide-react";
import { resolveSteps, testedOnBrand, tr } from "../shared/guide.ts";
import { go, useApp } from "../lib/app.tsx";
import { brandName } from "../lib/brands.ts";
import { APP_NAMES, appLink, guideById } from "../lib/guides.ts";
import { guideIcon, guideTone } from "../lib/icons.tsx";
import { preloadSpeech, speak, stopSpeaking } from "../lib/speech.ts";
import { loadProgress, markStuck, saveProgress } from "../lib/store.ts";
import { StepScreen } from "../components/StepScreen.tsx";
import { ChatPanel, type Quote } from "../components/ChatPanel.tsx";

/** Interactive guide player: one step per screen, read aloud, with "Ask about this step" (D26). */
export function GuidePage({ id, startStep }: { id: string; startStep?: string | null }) {
  const { t, lang, profile } = useApp();
  const guide = guideById(id);
  const phone = profile!.phone;
  const steps = useMemo(() => (guide ? resolveSteps(guide, phone) : []), [guide, phone]);

  const saved = guide ? loadProgress(guide.id) : null;
  const savedIndex = saved && !saved.doneAt ? steps.findIndex((s) => s.id === saved.stepId) : -1;
  const linkedIndex = startStep ? steps.findIndex((s) => s.id === startStep) : -1;
  const [index, setIndex] = useState(Math.max(0, linkedIndex));
  const [askResume, setAskResume] = useState(linkedIndex < 0 && savedIndex > 0);
  const [chat, setChat] = useState<{ quote: Quote | null; question?: string } | null>(null);

  const step = steps[index];
  const done = index >= steps.length;

  useEffect(() => {
    if (!guide || askResume) return;
    if (done) {
      saveProgress(guide.id, { stepId: steps[0]?.id ?? "", doneAt: new Date().toISOString() });
      if (profile!.readAloud) speak(`${t("well_done")} ${tr(guide.done, lang)}`, lang);
    } else {
      saveProgress(guide.id, { stepId: step.id, doneAt: undefined });
      if (profile!.readAloud) {
        speak(tr(step.say, lang), lang);
        // Fetch the next step's voice now, so it starts at once when they press Next.
        const next = steps[index + 1];
        if (next) preloadSpeech(tr(next.say, lang), lang);
      }
    }
    return () => stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, askResume, guide?.id]);

  // A new step starts at the top, so the instruction is the first thing seen.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index]);

  if (!guide) {
    go("#/");
    return null;
  }

  function ask(question?: string) {
    markStuck(guide!.id, step.id);
    setChat({ quote: { guideId: guide!.id, stepId: step.id, index, say: tr(step.say, lang) }, question });
  }

  const tested = testedOnBrand(guide, phone.brand);
  const link = step?.openApp ? appLink(step.openApp) : null;
  const Icon = guideIcon(guide);
  const stepLabel = t("step_of", { n: index + 1, total: steps.length });

  return (
    <main className="page guide">
      <div className="guide-top">
        <button className="btn btn-ghost" onClick={() => go("#/")}>
          <ArrowLeft aria-hidden />
          {t("home")}
        </button>
        <span className={`badge ${tested ? "badge-ok" : "badge-untested"}`}>
          {tested ? <BadgeCheck aria-hidden /> : <Info aria-hidden />}
          {tested ? t("tested_badge", { brand: brandName(phone.brand, "") }) : t("not_tested_badge")}
        </span>
      </div>

      <div className="guide-head">
        <span className={`icon-chip ${guideTone(guide)}`} aria-hidden>
          <Icon />
        </span>
        <h1 className="guide-title">{tr(guide.title, lang)}</h1>
      </div>

      {askResume ? (
        <section className="card center">
          <span className="icon-chip icon-chip-lg" aria-hidden>
            <RotateCcw />
          </span>
          <p className="lead">{t("continue_from", { n: savedIndex + 1 })}</p>
          <div className="row-center">
            <button className="btn btn-ghost" onClick={() => setAskResume(false)}>
              {t("start_over")}
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                setIndex(savedIndex);
                setAskResume(false);
              }}
            >
              {t("continue_yes")}
            </button>
          </div>
        </section>
      ) : done ? (
        <section className="card center done">
          <span className="icon-chip icon-chip-lg done-icon" aria-hidden>
            <PartyPopper />
          </span>
          <h2>{t("well_done")}</h2>
          <p className="lead">{tr(guide.done, lang)}</p>
          <div className="row-center">
            <button className="btn btn-ghost" onClick={() => setIndex(0)}>
              <RotateCcw aria-hidden />
              {t("do_again")}
            </button>
            <button className="btn btn-primary" onClick={() => go("#/")}>
              {t("back_home")}
            </button>
          </div>
        </section>
      ) : (
        <>
          <div className="progress-wrap">
            <div className="progress-label">
              <strong>{stepLabel}</strong>
            </div>
            <div className="progress" role="progressbar" aria-label={stepLabel} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}>
              <div className="progress-bar" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
            </div>
          </div>

          <div className="step-layout">
            {(step.warn || step.destructive) && (
              <div className="warn" role="alert">
                <TriangleAlert aria-hidden />
                <p>
                  <strong>{t("careful")}</strong> {tr(step.warn, lang)}
                </p>
              </div>
            )}

            {/* Instruction first: on a phone it must be visible without scrolling. */}
            <div className="card instruction-card">
              <p className="instruction">{tr(step.say, lang)}</p>
              <div className="row-wrap">
                <button className="btn btn-secondary" onClick={() => speak(tr(step.say, lang), lang)}>
                  <Volume2 aria-hidden />
                  {t("say_again")}
                </button>
                {link && step.openApp && (
                  <a className="btn btn-secondary" href={link}>
                    <ExternalLink aria-hidden />
                    {t("open_app", { app: APP_NAMES[step.openApp] })}
                  </a>
                )}
              </div>
            </div>

            <StepScreen guideId={guide.id} step={step} brand={phone.brand} />

            {step.check && (
              <p className="check">
                <CircleCheck aria-hidden />
                <span>
                  <span className="muted">{t("after_step")}</span> {tr(step.check, lang)}
                </span>
              </p>
            )}

            <div className="help-card">
              <button className="btn btn-help" onClick={() => ask()}>
                <MessageCircle aria-hidden />
                {t("ask_step")}
              </button>
              <button className="btn btn-ghost" onClick={() => ask(t("not_my_phone_q"))}>
                <CircleHelp aria-hidden />
                {t("not_my_phone")}
              </button>
            </div>
          </div>

          <div className="step-nav">
            <button className="btn btn-ghost btn-back" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              <ChevronLeft aria-hidden />
              {t("back")}
            </button>
            <button className="btn btn-primary btn-grow" onClick={() => setIndex(index + 1)}>
              <Check aria-hidden />
              {t("did_it")}
            </button>
          </div>
        </>
      )}

      {chat && (
        <ChatSheet onClose={() => setChat(null)}>
          <ChatPanel
            key={`${chat.quote?.stepId}-${chat.question ?? ""}`}
            guideId={guide.id}
            quote={chat.quote}
            initialQuestion={chat.question}
            onGoToStep={(stepId) => {
              const i = steps.findIndex((s) => s.id === stepId);
              if (i >= 0) setIndex(i);
            }}
            onClose={() => setChat(null)}
          />
        </ChatSheet>
      )}
    </main>
  );
}

/** Full screen on a phone, a side panel on a wide screen. Esc or Close shuts it; the page behind doesn't scroll. */
function ChatSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      back?.focus?.();
    };
  }, []);
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="chat-title" tabIndex={-1} ref={ref}>
        {children}
      </div>
    </>
  );
}
