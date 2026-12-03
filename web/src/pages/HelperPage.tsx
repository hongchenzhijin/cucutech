// #/helper: what the CucuHelp helper app does, screen by screen (opened from the home page's
// CucuHelp card). Every feature shown here exists in android/ (PLAN.md "Helper app" and "Daily
// tools"); the phone pictures are drawn (components/HelperScreens.tsx), not screenshots.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import {
  Accessibility,
  AlarmClock,
  ArrowLeft,
  BatteryCharging,
  Brain,
  Check,
  Download,
  EllipsisVertical,
  Eye,
  HandHelping,
  Languages,
  Megaphone,
  Mic,
  Pause,
  Phone as PhoneIcon,
  PhoneCall,
  Play,
  Pointer,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Smartphone,
  Sparkles,
  Trash2,
  UserPlus,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import { go, useApp } from "../lib/app.tsx";
import type { StringKey } from "../i18n/strings.ts";
import {
  AdScreen,
  Badge,
  Bubble,
  CallChooser,
  Calling,
  ChatList,
  FormScreen,
  HelpCard,
  HomeScreen,
  Listening,
  LockScreen,
  Phone,
  PostScreen,
  Sheet,
  SkillHome,
  SmsScreen,
  Target,
  Toast,
  type Chat,
} from "../components/HelperScreens.tsx";
import "../helper.css";
import { APK_URL } from "../lib/api.ts";

const FRAME_MS = 3400;

// ---------- Small hooks ----------

function useReducedMotion(): boolean {
  const [reduced] = useState(() => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  return reduced;
}

/** True while the element is on screen (or, with once, from the first time it appears). */
function useInView(ref: RefObject<HTMLElement | null>, threshold = 0.3, once = false): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          if (once) io.disconnect();
        } else if (!once) setSeen(false);
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold, once]);
  return seen;
}

/** Fades and lifts its content in the first time it scrolls into view. */
function Reveal({ children, className = "", delay = 0, id }: { children: ReactNode; className?: string; delay?: number; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, 0.15, true);
  return (
    <div ref={ref} id={id} className={`hp-reveal ${seen ? "is-in" : ""} ${className}`} style={{ "--d": `${delay}ms` } as CSSProperties}>
      {children}
    </div>
  );
}

// ---------- The screen-by-screen player ----------

interface Frame {
  screen: ReactNode;
  caption: string;
  dim?: boolean;
}

function Demo({ frames }: { frames: Frame[] }) {
  const { t } = useApp();
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(!reduced);
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref, 0.45);
  const running = playing && visible && frames.length > 1;

  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => setI((n) => (n + 1) % frames.length), FRAME_MS);
    return () => clearTimeout(id);
  }, [i, running, frames.length]);

  const frame = frames[i];
  return (
    <figure className="hp-demo" ref={ref}>
      <div className="hp-demo-stage">
        <div key={i} className="hp-frame">
          <Phone dim={frame.dim}>{frame.screen}</Phone>
        </div>
      </div>
      <figcaption className="hp-demo-caption">
        {frames.length > 1 && (
          <span className="hp-pips" aria-hidden>
            {frames.map((_, n) => (
              <i
                key={n === i ? `on-${i}` : n}
                className={n < i ? "is-done" : n === i ? "is-on" : ""}
                style={{ "--dur": `${FRAME_MS}ms`, "--state": running ? "running" : "paused" } as CSSProperties}
              />
            ))}
          </span>
        )}
        <span>
          {frames.length > 1 && <span className="sr-only">{t("hp_screen_of", { n: i + 1, total: frames.length })}: </span>}
          {frame.caption}
        </span>
      </figcaption>
      {frames.length > 1 && (
        <div className="hp-demo-ctrl">
          <button type="button" className="btn btn-ghost" onClick={() => setPlaying((p) => !p)} aria-pressed={!playing}>
            {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
            {playing ? t("hp_pause") : t("hp_play")}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setPlaying(false);
              setI((n) => (n + 1) % frames.length);
            }}
          >
            <SkipForward aria-hidden />
            {t("hp_next_screen")}
          </button>
        </div>
      )}
    </figure>
  );
}

// ---------- Page ----------

export function HelperPage() {
  const { t, profile } = useApp();

  // Names in the pictures are made up (CLAUDE.md: no real contacts).
  const chats: Chat[] = [
    { name: t("hp_m_family"), msg: t("hp_m_msg_1"), hue: "wa" },
    { name: "Mei Ling", msg: t("hp_m_msg_2"), hue: "purple" },
    { name: t("hp_m_clinic"), msg: t("hp_m_msg_3"), hue: "blue" },
    { name: "Wei", msg: "👍", hue: "orange" },
    { name: "Ah Hock", msg: "😊", hue: "teal" },
  ];
  const family = chats[0].name;
  const old = chats[4].name;
  const grandchild = t("hp_m_grandchild");
  const cardBtns = [t("hp_m_say_again"), t("hp_m_do_it")];
  const filled = [
    { label: t("hp_m_name"), value: "Tan Ah Kow", ok: true },
    { label: t("hp_m_ic"), value: "••••••••5678", ok: true },
  ];

  const features: { id: string; icon: LucideIcon; title: StringKey; body: StringKey; frames: Frame[] }[] = [
    {
      id: "button",
      icon: HandHelping,
      title: "hp_f_button_title",
      body: "hp_f_button_body",
      frames: [
        { screen: <HomeScreen><Bubble /></HomeScreen>, caption: t("hp_f_button_c1") },
        {
          screen: (
            <HomeScreen>
              <div className="hp-fab-row">
                <Target className="hp-target-btn">
                  <span className="hp-btn is-primary">{t("hp_m_help_me")}</span>
                </Target>
                <span className="hp-btn">{t("close")}</span>
              </div>
              <Bubble pulse={false} />
            </HomeScreen>
          ),
          caption: t("hp_f_button_c2"),
          dim: true,
        },
        {
          screen: (
            <HomeScreen>
              <div className="hp-bin">
                <Trash2 />
                {t("hp_m_bin")}
              </div>
              <Bubble pos="bin" pulse={false} />
            </HomeScreen>
          ),
          caption: t("hp_f_button_c3"),
        },
      ],
    },
    {
      id: "voice",
      icon: Mic,
      title: "hp_f_voice_title",
      body: "hp_f_voice_body",
      frames: [
        { screen: <><ChatList chats={chats} /><Listening label={t("hp_m_listening")} said={t("hp_m_said_pin")} /></>, caption: t("hp_f_voice_c1") },
        {
          screen: <><ChatList chats={chats} /><Sheet text={t("hp_m_confirm_pin")} buttons={[t("hp_m_yes"), t("hp_m_no")]} target={0} /></>,
          caption: t("hp_f_voice_c2"),
        },
      ],
    },
    {
      id: "point",
      icon: Pointer,
      title: "hp_f_point_title",
      body: "hp_f_point_body",
      frames: [
        {
          screen: <><ChatList chats={chats} target={0} hold /><HelpCard text={t("hp_m_step_hold", { name: family })} buttons={cardBtns} /></>,
          caption: t("hp_f_point_c1"),
        },
        {
          screen: <><ChatList chats={chats} selected={0} barTarget="pin" /><HelpCard text={t("hp_m_step_pin")} buttons={cardBtns} /></>,
          caption: t("hp_f_point_c2"),
        },
        { screen: <><ChatList chats={chats} pinned={0} /><Toast text={t("hp_m_done")} /></>, caption: t("hp_f_point_c3") },
      ],
    },
    {
      id: "doit",
      icon: Sparkles,
      title: "hp_f_doit_title",
      body: "hp_f_doit_body",
      frames: [
        {
          screen: <><ChatList chats={chats} selected={3} barTarget="bin" /><HelpCard text={t("hp_m_step_bin")} buttons={cardBtns} pressed={1} /></>,
          caption: t("hp_f_doit_c1"),
        },
        {
          screen: (
            <>
              <ChatList chats={chats} selected={3} />
              <Sheet tone="danger" icon={Trash2} text={t("hp_m_confirm_delete")} buttons={[t("hp_m_yes_delete"), t("hp_m_no")]} />
            </>
          ),
          caption: t("hp_f_doit_c2"),
          dim: true,
        },
      ],
    },
    {
      id: "read",
      icon: Eye,
      title: "hp_f_read_title",
      body: "hp_f_read_body",
      frames: [
        { screen: <><PostScreen text={t("hp_m_post")} /><Listening label={t("hp_m_listening")} said={t("hp_m_what_is_this")} /></>, caption: t("hp_f_read_c1") },
        { screen: <><PostScreen text={t("hp_m_post")} /><Sheet tone="good" icon={Volume2} text={t("hp_m_read_answer")} /></>, caption: t("hp_f_read_c2") },
      ],
    },
    {
      id: "scam",
      icon: ShieldAlert,
      title: "hp_f_scam_title",
      body: "hp_f_scam_body",
      frames: [
        { screen: <><SmsScreen from={t("hp_m_sms_from")} text={t("hp_m_sms")} /><Bubble /></>, caption: t("hp_f_scam_c1") },
        {
          screen: (
            <>
              <SmsScreen from={t("hp_m_sms_from")} text={t("hp_m_sms")} />
              <Sheet tone="danger" icon={ShieldAlert} text={t("hp_m_scam")} buttons={[t("hp_m_ask_family")]} />
            </>
          ),
          caption: t("hp_f_scam_c2"),
        },
      ],
    },
    {
      id: "ad",
      icon: Megaphone,
      title: "hp_f_ad_title",
      body: "hp_f_ad_body",
      frames: [
        { screen: <><AdScreen text={t("hp_m_ad")} closeTarget /><Sheet text={t("hp_m_ad_closing")} /></>, caption: t("hp_f_ad_c1") },
        { screen: <><ChatList chats={chats} /><Toast text={t("hp_m_ad_closed")} /></>, caption: t("hp_f_ad_c2") },
      ],
    },
    {
      id: "learn",
      icon: Brain,
      title: "hp_f_learn_title",
      body: "hp_f_learn_body",
      frames: [
        {
          screen: (
            <>
              <FormScreen title={t("hp_m_form_title")} fields={[...filled, { label: t("hp_m_date"), value: t("hp_m_date_value"), focus: true }]} submit={t("hp_m_submit")} />
              <Badge text={t("hp_m_watching")} />
            </>
          ),
          caption: t("hp_f_learn_c1"),
        },
        {
          screen: (
            <>
              <FormScreen title={t("hp_m_form_title")} fields={[...filled, { label: t("hp_m_date"), value: t("hp_m_date_value") }]} submit={t("hp_m_submit")} />
              <Sheet tone="good" icon={Check} text={t("hp_m_remembered")} />
            </>
          ),
          caption: t("hp_f_learn_c2"),
        },
        { screen: <SkillHome title={t("hp_m_learned")} task={t("hp_m_task")} go={t("hp_m_do_for_me")} />, caption: t("hp_f_learn_c3") },
      ],
    },
    {
      id: "day",
      icon: AlarmClock,
      title: "hp_f_day_title",
      body: "hp_f_day_body",
      frames: [
        {
          screen: <LockScreen kind={t("hp_m_rem_kind")} title={t("hp_m_rem_title")} done={t("hp_m_did_it")} later={t("hp_m_later")} />,
          caption: t("hp_f_day_c1"),
        },
      ],
    },
    {
      id: "call",
      icon: PhoneCall,
      title: "hp_f_call_title",
      body: "hp_f_call_body",
      frames: [
        {
          screen: <CallChooser title={t("hp_m_who_call")} people={[{ name: grandchild, hue: "green" }, { name: "Mei Ling", hue: "purple" }]} />,
          caption: t("hp_f_call_c1"),
        },
        { screen: <Calling name={grandchild} text={t("hp_m_calling", { name: grandchild })} />, caption: t("hp_f_call_c2") },
      ],
    },
  ];

  const stories: { who: string; title: StringKey; quote: StringKey; end: StringKey; frames: Frame[] }[] = [
    {
      who: "👴",
      title: "hp_s1_title",
      quote: "hp_s1_quote",
      end: "hp_s1_end",
      frames: [
        { screen: <><ChatList chats={chats} /><Listening label={t("hp_m_listening")} said={t("hp_s1_quote")} /></>, caption: t("hp_s1_c1") },
        // The card goes to the side away from the target, like the real app (CardPlacement).
        { screen: <><ChatList chats={chats} target={4} hold /><HelpCard top text={t("hp_m_step_hold", { name: old })} buttons={cardBtns} /></>, caption: t("hp_s1_c2") },
        { screen: <><ChatList chats={chats} selected={4} barTarget="bin" /><HelpCard text={t("hp_m_step_bin")} buttons={cardBtns} /></>, caption: t("hp_s1_c3") },
        {
          screen: (
            <>
              <ChatList chats={chats} selected={4} />
              <Sheet tone="danger" icon={Trash2} text={t("hp_m_confirm_delete")} buttons={[t("hp_m_yes_delete"), t("hp_m_no")]} target={0} />
            </>
          ),
          caption: t("hp_s1_c4"),
          dim: true,
        },
        { screen: <><ChatList chats={chats.slice(0, 4)} /><Toast text={t("hp_m_done")} /></>, caption: t("hp_s1_c5") },
      ],
    },
    {
      who: "👴",
      title: "hp_s2_title",
      quote: "hp_s2_quote",
      end: "hp_s2_end",
      frames: [
        {
          screen: (
            <>
              <SkillHome title={t("hp_m_learned")} task={t("hp_m_task")} go={t("hp_m_do_for_me")} />
              <Sheet text={t("hp_m_skill_intro")} buttons={[t("hp_m_do_for_me"), t("hp_m_show_me")]} target={0} />
            </>
          ),
          caption: t("hp_s2_c1"),
          dim: true,
        },
        {
          screen: (
            <>
              <FormScreen title={t("hp_m_form_title")} fields={[...filled, { label: t("hp_m_date"), value: "" }]} submit={t("hp_m_submit")} />
              <Badge text={t("hp_m_helping")} />
            </>
          ),
          caption: t("hp_s2_c2"),
        },
        {
          screen: (
            <>
              <FormScreen title={t("hp_m_form_title")} fields={[...filled, { label: t("hp_m_date"), value: "", focus: true }]} submit={t("hp_m_submit")} />
              <Sheet text={t("hp_m_ask_date")} buttons={[t("hp_m_date_value")]} target={0} />
            </>
          ),
          caption: t("hp_s2_c3"),
        },
        {
          screen: (
            <>
              <FormScreen
                title={t("hp_m_form_title")}
                fields={[...filled, { label: t("hp_m_date"), value: t("hp_m_date_value"), ok: true }]}
                submit={t("hp_m_submit")}
                submitTarget
              />
              <HelpCard top text={t("hp_m_check_submit")} buttons={[]} />
            </>
          ),
          caption: t("hp_s2_c4"),
        },
      ],
    },
    {
      who: "👵",
      title: "hp_s3_title",
      quote: "hp_s3_quote",
      end: "hp_s3_end",
      frames: [
        { screen: <><SmsScreen from={t("hp_m_sms_from")} text={t("hp_m_sms")} /><Bubble /></>, caption: t("hp_s3_c1") },
        {
          screen: <><SmsScreen from={t("hp_m_sms_from")} text={t("hp_m_sms")} /><Listening label={t("hp_m_listening")} said={t("hp_s3_quote")} /></>,
          caption: t("hp_s3_c2"),
        },
        {
          screen: (
            <>
              <SmsScreen from={t("hp_m_sms_from")} text={t("hp_m_sms")} />
              <Sheet tone="danger" icon={ShieldAlert} text={t("hp_m_scam")} buttons={[t("hp_m_ask_family")]} target={0} />
            </>
          ),
          caption: t("hp_s3_c3"),
        },
        { screen: <Calling name={grandchild} text={t("hp_m_calling", { name: grandchild })} />, caption: t("hp_s3_c4") },
      ],
    },
  ];

  const setup: { icon: LucideIcon; title: StringKey; body: StringKey; extra?: ReactNode }[] = [
    { icon: Download, title: "hp_setup_1_title", body: "hp_setup_1_body" },
    { icon: Languages, title: "hp_setup_2_title", body: "hp_setup_2_body" },
    { icon: Mic, title: "hp_setup_3_title", body: "hp_setup_3_body" },
    { icon: EllipsisVertical, title: "hp_setup_4_title", body: "hp_setup_4_body" },
    {
      icon: Accessibility,
      title: "hp_setup_5_title",
      body: "hp_setup_5_body",
      extra: (
        <span className="hp-switch-demo" aria-hidden>
          CucuTech helper
          <span className="hp-switch">
            <i />
          </span>
        </span>
      ),
    },
    { icon: BatteryCharging, title: "hp_setup_6_title", body: "hp_setup_6_body" },
    { icon: UserPlus, title: "hp_setup_7_title", body: "hp_setup_7_body" },
  ];

  const perms: { icon: LucideIcon; name: StringKey; why: StringKey; never: StringKey }[] = [
    { icon: Accessibility, name: "hp_p_a11y", why: "hp_p_a11y_why", never: "hp_p_a11y_never" },
    { icon: Mic, name: "hp_p_mic", why: "hp_p_mic_why", never: "hp_p_mic_never" },
    { icon: PhoneIcon, name: "hp_p_call", why: "hp_p_call_why", never: "hp_p_call_never" },
    { icon: AlarmClock, name: "hp_p_alarm", why: "hp_p_alarm_why", never: "hp_p_alarm_never" },
    { icon: Brain, name: "hp_p_ai", why: "hp_p_ai_why", never: "hp_p_ai_never" },
  ];
  const rules: StringKey[] = ["hp_rule_delete", "hp_rule_money", "hp_rule_codes", "hp_rule_private", "hp_rule_stop", "hp_rule_off"];

  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const downloadBtn = (
    <a className="btn btn-primary" href={APK_URL} download="CucuHelp.apk" aria-label={t("apk_download")}>
      <Download aria-hidden />
      {t("download")}
    </a>
  );

  return (
    <main className="page hp-page">
      <div className="guide-top">
        <button className="btn btn-ghost" onClick={() => go("#/")}>
          <ArrowLeft aria-hidden />
          {profile ? t("home") : t("back")}
        </button>
        {downloadBtn}
      </div>

      {/* Hero */}
      <section className="hp-hero">
        <div className="hp-hero-text">
          <span className="hp-kicker">
            <Smartphone aria-hidden />
            {t("hp_kicker")}
          </span>
          <h1>{t("apk_title")}</h1>
          <p className="lead">{t("hp_hero")}</p>
          <p className="muted">{t("hp_hero_note")}</p>
          <nav className="hp-jump">
            <button type="button" className="chip" onClick={() => jump("hp-features")}>
              {t("hp_nav_features")}
            </button>
            <button type="button" className="chip" onClick={() => jump("hp-stories")}>
              {t("hp_nav_stories")}
            </button>
            <button type="button" className="chip" onClick={() => jump("hp-setup")}>
              {t("hp_nav_setup")}
            </button>
            <button type="button" className="chip" onClick={() => jump("hp-safety")}>
              {t("hp_nav_safety")}
            </button>
          </nav>
        </div>
        <div className="hp-hero-phone">
          <Phone>
            <ChatList chats={chats} target={0} hold />
            <HelpCard text={t("hp_m_step_hold", { name: family })} buttons={cardBtns} />
            <Bubble pulse={false} />
          </Phone>
          <span className="hp-hero-glow" aria-hidden />
        </div>
      </section>

      {/* Features */}
      <section className="hp-section" id="hp-features" aria-labelledby="hp-features-h">
        <Reveal className="hp-section-head">
          <h2 id="hp-features-h">{t("hp_features_title")}</h2>
          <p className="muted">{t("hp_features_sub")}</p>
        </Reveal>
        {features.map((f, n) => (
          <Reveal key={f.id} className={`hp-feature ${n % 2 ? "is-flipped" : ""}`}>
            <div className="hp-feature-text">
              <span className="hp-feature-mark" aria-hidden>
                <span className="hp-num">{n + 1}</span>
                <span className="icon-chip">
                  <f.icon />
                </span>
              </span>
              <h3>{t(f.title)}</h3>
              <p>{t(f.body)}</p>
            </div>
            <Demo frames={f.frames} />
          </Reveal>
        ))}
      </section>

      {/* Stories */}
      <section className="hp-section" id="hp-stories" aria-labelledby="hp-stories-h">
        <Reveal className="hp-section-head">
          <h2 id="hp-stories-h">{t("hp_stories_title")}</h2>
          <p className="muted">{t("hp_stories_sub")}</p>
        </Reveal>
        {stories.map((s, n) => (
          <Reveal key={s.title} className="hp-story card">
            <div className="hp-story-text">
              <span className="hp-story-label">
                {t("hp_story_label")} {n + 1}
              </span>
              <h3>
                <span className="hp-story-who" aria-hidden>
                  {s.who}
                </span>
                {t(s.title)}
              </h3>
              <blockquote className="hp-quote">
                <span className="muted">{t("hp_story_says")}</span>“{t(s.quote)}”
              </blockquote>
              <p className="hp-story-end">
                <Check aria-hidden />
                {t(s.end)}
              </p>
            </div>
            <Demo frames={s.frames} />
          </Reveal>
        ))}
      </section>

      {/* Setup */}
      <section className="hp-section" id="hp-setup" aria-labelledby="hp-setup-h">
        <Reveal className="hp-section-head">
          <h2 id="hp-setup-h">{t("hp_setup_title")}</h2>
          <p className="muted">{t("hp_setup_sub")}</p>
          <span className="tested">
            <ShieldCheck aria-hidden />
            {t("hp_setup_honor")}
          </span>
        </Reveal>
        <ol className="hp-steps">
          {setup.map((s, n) => (
            <li key={s.title}>
              <Reveal className="hp-step" delay={n * 60}>
                <span className="hp-step-num" aria-hidden>
                  {n + 1}
                </span>
                <div className="hp-step-body">
                  <h3>
                    <s.icon aria-hidden />
                    {t(s.title)}
                  </h3>
                  <p>{t(s.body)}</p>
                  {s.extra}
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
        <Reveal className="hp-center">{downloadBtn}</Reveal>
      </section>

      {/* Safety */}
      <section className="hp-section" id="hp-safety" aria-labelledby="hp-safety-h">
        <Reveal className="hp-section-head">
          <h2 id="hp-safety-h">{t("hp_safety_title")}</h2>
          <p className="muted">{t("hp_safety_sub")}</p>
        </Reveal>
        <div className="hp-perms">
          {perms.map((p, n) => (
            <Reveal key={p.name} className="hp-perm card" delay={n * 60}>
              <h3>
                <span className="icon-chip" aria-hidden>
                  <p.icon />
                </span>
                {t(p.name)}
              </h3>
              <p className="hp-perm-why">
                <Check aria-hidden />
                <span>
                  <strong>{t("hp_why")}: </strong>
                  {t(p.why)}
                </span>
              </p>
              <p className="hp-perm-never">
                <X aria-hidden />
                <span>
                  <strong>{t("hp_never")}: </strong>
                  {t(p.never)}
                </span>
              </p>
            </Reveal>
          ))}
        </div>
        <Reveal className="hp-rules card">
          <h3>{t("hp_rules_title")}</h3>
          <ul>
            {rules.map((r) => (
              <li key={r}>
                <ShieldCheck aria-hidden />
                {t(r)}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal className="hp-why-apk">
          <h3>{t("hp_why_apk_title")}</h3>
          <p>{t("hp_why_apk_body")}</p>
        </Reveal>
      </section>

      {/* Call to action */}
      <Reveal className="hp-cta">
        <h2>{t("hp_cta_title")}</h2>
        <p>{t("hp_cta_body")}</p>
        <div className="row-center">
          {downloadBtn}
          <button className="btn btn-ghost" onClick={() => go("#/")}>
            <ArrowLeft aria-hidden />
            {profile ? t("home") : t("back")}
          </button>
        </div>
      </Reveal>
    </main>
  );
}
