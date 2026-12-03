import { useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, CloudCheck, LogOut, RotateCcw, Volume2, VolumeX } from "lucide-react";
import type { BrandId, Lang } from "../shared/types.ts";
import { LANGS } from "../shared/types.ts";
import { LANG_NATIVE, type StringKey } from "../i18n/strings.ts";
import { go, otherBrandLabel, useApp } from "../lib/app.tsx";
import { BRANDS, brandInfo, brandName } from "../lib/brands.ts";
import { clearAll, type TextScale } from "../lib/store.ts";
import { googleSignIn, googleSignOut, useAccount } from "../lib/cloud.ts";
import { errorCode, isCancelled } from "../lib/firebase.ts";
import { GoogleButton } from "../components/GoogleButton.tsx";
import { ApkCard } from "../components/ApkCard.tsx";

/** A pill that shows a tick when chosen; aria-pressed tells screen readers which one is on. */
function Chip({ on, onClick, children, lang }: { on: boolean; onClick: () => void; children: ReactNode; lang?: string }) {
  return (
    <button className="chip" aria-pressed={on} onClick={onClick} lang={lang}>
      {on && <Check aria-hidden />}
      {children}
    </button>
  );
}

/** Optional Google sign-in: keeps settings, progress and reminders on every phone (D39). */
function AccountSection() {
  const { t } = useApp();
  const account = useAccount();
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const [failCode, setFailCode] = useState("");
  if (!account) return <p className="hint">{t("local_note")}</p>; // no Firebase config: local mode

  async function run(action: () => Promise<unknown>) {
    setState("busy");
    try {
      await action();
      setState("idle");
    } catch (e) {
      console.warn("[cucutech] account action failed", e);
      setFailCode(errorCode(e));
      setState(isCancelled(e) ? "idle" : "failed");
    }
  }

  return (
    <section className="section">
      <div className="field">
        <span className="field-label">{t("account_title")}</span>
        {account.google ? (
          <>
            <p className="note">
              <CloudCheck aria-hidden />
              {t("account_saved_to", { email: account.email ?? "Google" })}
            </p>
            <button className="btn btn-ghost" style={{ alignSelf: "flex-start" }} disabled={state === "busy"} onClick={() => void run(googleSignOut)}>
              <LogOut aria-hidden />
              {t("sign_out")}
            </button>
          </>
        ) : (
          <>
            <p>{t("account_why")}</p>
            <GoogleButton label={state === "busy" ? t("signing_in") : t("google_signin")} busy={state === "busy"} onClick={() => void run(googleSignIn)} />
          </>
        )}
        {state === "failed" && (
          <p className="welcome-error" role="alert">
            {t("signin_failed")}
            <small>{failCode}</small>
          </p>
        )}
      </div>
    </section>
  );
}

export function SettingsPage() {
  const { t, lang, profile, setProfile } = useApp();
  const [saved, setSaved] = useState(false);
  const timer = useRef<number>(undefined);
  if (!profile) return null;
  const p = profile;

  function update(change: Partial<typeof p>) {
    setProfile({ ...p, ...change });
    setSaved(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaved(false), 1500);
  }

  return (
    <main className="page settings">
      <div className="guide-top">
        <button className="btn btn-ghost" onClick={() => go("#/")}>
          <ArrowLeft aria-hidden />
          {t("home")}
        </button>
      </div>
      <h1>{t("profile_title")}</h1>

      <section className="section">
        <label className="field">
          <span className="field-label">{t("your_name")}</span>
          <input className="input" defaultValue={p.name} onBlur={(e) => e.target.value !== p.name && update({ name: e.target.value.trim() })} maxLength={40} />
        </label>
        <div className="field" role="group" aria-labelledby="f-lang">
          <span className="field-label" id="f-lang">
            {t("language")}
          </span>
          <div className="chips">
            {LANGS.map((l: Lang) => (
              <Chip key={l} on={l === lang} lang={l} onClick={() => update({ lang: l })}>
                {LANG_NATIVE[l]}
              </Chip>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="field" role="group" aria-labelledby="f-brand">
          <span className="field-label" id="f-brand">
            {t("phone_brand")}
          </span>
          <div className="chips">
            {BRANDS.map((b) => (
              <Chip
                key={b.id}
                on={b.id === p.phone.brand}
                onClick={() => update({ phone: { ...p.phone, brand: b.id as BrandId, model: b.id === p.phone.brand ? p.phone.model : undefined } })}
              >
                {brandName(b.id, otherBrandLabel(lang))}
              </Chip>
            ))}
          </div>
        </div>
        <div className="field" role="group" aria-labelledby="f-model">
          <span className="field-label" id="f-model">
            {t("phone_model")}
          </span>
          {brandInfo(p.phone.brand).models.length > 0 && (
            <div className="chips">
              {brandInfo(p.phone.brand).models.map((m) => (
                <Chip key={m} on={m === p.phone.model} onClick={() => update({ phone: { ...p.phone, model: m } })}>
                  {m}
                </Chip>
              ))}
            </div>
          )}
          <input
            className="input"
            key={p.phone.model ?? ""}
            defaultValue={p.phone.model ?? ""}
            placeholder={t("model_ph")}
            aria-label={t("phone_model")}
            onBlur={(e) => e.target.value.trim() !== (p.phone.model ?? "") && update({ phone: { ...p.phone, model: e.target.value.trim() || undefined } })}
            maxLength={60}
          />
          <span className="hint">{t("model_help")}</span>
          {p.phone.modelCode && <span className="hint">code: {p.phone.modelCode}</span>}
        </div>
      </section>

      <section className="section">
        <div className="field" role="group" aria-labelledby="f-size">
          <span className="field-label" id="f-size">
            {t("text_size")}
          </span>
          <div className="chips">
            {([1, 2, 3] as TextScale[]).map((s) => (
              <Chip key={s} on={s === p.textScale} onClick={() => update({ textScale: s })}>
                {t(`size_${s}` as StringKey)}
              </Chip>
            ))}
          </div>
        </div>
        <div className="field" role="group" aria-labelledby="f-read">
          <span className="field-label" id="f-read">
            {t("read_aloud")}
          </span>
          <div className="chips">
            <button className="chip" aria-pressed={p.readAloud} onClick={() => update({ readAloud: true })}>
              <Volume2 aria-hidden />
              {t("on")}
            </button>
            <button className="chip" aria-pressed={!p.readAloud} onClick={() => update({ readAloud: false })}>
              <VolumeX aria-hidden />
              {t("off")}
            </button>
          </div>
        </div>
      </section>

      <AccountSection />

      <ApkCard />

      <button
        className="btn btn-danger"
        style={{ alignSelf: "flex-start" }}
        onClick={async () => {
          // Start over on this phone: sign out first so the saved copy is not downloaded again.
          await googleSignOut().catch(() => {});
          clearAll();
          location.hash = "#/";
          location.reload();
        }}
      >
        <RotateCcw aria-hidden />
        {t("reset")}
      </button>

      {saved && (
        <div className="saved-toast" role="status">
          <Check aria-hidden />
          {t("saved")}
        </div>
      )}
    </main>
  );
}
