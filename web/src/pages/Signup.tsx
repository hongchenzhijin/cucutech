import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import type { BrandId, Lang } from "../shared/types.ts";
import { LANGS } from "../shared/types.ts";
import { LANG_NATIVE, translate, type StringKey } from "../i18n/strings.ts";
import { otherBrandLabel, useApp } from "../lib/app.tsx";
import { BRANDS, brandInfo, brandName, detectPhone, type Detected } from "../lib/brands.ts";
import type { TextScale } from "../lib/store.ts";
import { speak } from "../lib/speech.ts";
import { googleSignIn } from "../lib/cloud.ts";
import { errorCode, firebaseEnabled, isCancelled } from "../lib/firebase.ts";
import { GoogleButton } from "../components/GoogleButton.tsx";

type Stage = "welcome" | "lang" | "name" | "brand" | "model" | "size";
const ORDER: Stage[] = ["welcome", "lang", "name", "brand", "model", "size"];

/** Sign-up: one question per screen. Brand is required (guides branch on it), model is optional (D25). */
export function Signup() {
  const { setProfile, lang: startLang } = useApp();
  const [stage, setStage] = useState<Stage>("welcome");
  const [lang, setLang] = useState<Lang>(startLang);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState<BrandId | null>(null);
  const [model, setModel] = useState("");
  const [scale, setScale] = useState<TextScale>(2);
  const [detected, setDetected] = useState<Detected>({});
  const [signIn, setSignIn] = useState<"idle" | "busy" | "failed" | "done">("idle");
  const [failCode, setFailCode] = useState("");
  const t = (key: StringKey, vars?: Record<string, string | number>) => translate(lang, key, vars);

  useEffect(() => {
    void detectPhone().then((d) => {
      setDetected(d);
      if (d.model) setModel(d.model);
    });
  }, []);
  useEffect(() => {
    document.documentElement.dataset.scale = String(scale);
  }, [scale]);

  const stepNo = ORDER.indexOf(stage);
  const next = () => setStage(ORDER[Math.min(ORDER.length - 1, stepNo + 1)]);
  const back = () => setStage(ORDER[Math.max(0, stepNo - 1)]);

  /** Google sign-in from the landing page: a saved profile goes straight home, a new account carries on with set-up. */
  async function signInGoogle() {
    setSignIn("busy");
    try {
      const { hasProfile, name: googleName } = await googleSignIn();
      if (hasProfile) return; // the app now has the saved profile and shows the home page
      if (googleName && !name) setName(googleName);
      setSignIn("done");
      next();
    } catch (e) {
      console.warn("[cucutech] Google sign-in failed", e);
      setFailCode(errorCode(e));
      setSignIn(isCancelled(e) ? "idle" : "failed");
    }
  }

  function finish() {
    setProfile({
      name: name.trim(),
      lang,
      textScale: scale,
      readAloud: true,
      phone: { brand: brand ?? "other", model: model.trim() || undefined, modelCode: detected.modelCode },
      createdAt: new Date().toISOString(),
    });
  }

  return (
    <main className="page signup">
      {stage !== "welcome" && (
        <div className="signup-top">
          <button className="btn btn-ghost" onClick={back}>
            <ArrowLeft aria-hidden />
            {t("back")}
          </button>
          <div className="progress signup-progress" aria-hidden>
            <div className="progress-bar" style={{ width: `${(stepNo / (ORDER.length - 1)) * 100}%` }} />
          </div>
        </div>
      )}

      {stage === "welcome" && (
        <section className="center welcome">
          <img className="welcome-mark" src="/icon.svg" alt="" width={120} height={120} />
          <h1>CucuTech</h1>
          <p className="lead">{t("welcome_sub")}</p>
          {firebaseEnabled ? (
            <div className="welcome-actions">
              <GoogleButton label={signIn === "busy" ? t("signing_in") : t("google_signin")} busy={signIn === "busy"} onClick={() => void signInGoogle()} />
              {signIn === "failed" && (
                <p className="welcome-error" role="alert">
                  {t("signin_failed")}
                  <small>{failCode}</small>
                </p>
              )}
              <button type="button" className="link-quiet" onClick={next}>
                {t("visitor_link")}
              </button>
            </div>
          ) : (
            <button className="btn btn-primary btn-lg" onClick={next}>
              {t("start")}
              <ArrowRight aria-hidden />
            </button>
          )}
        </section>
      )}

      {stage === "lang" && (
        <section>
          {signIn === "done" && (
            <p className="note" role="status">
              <Check aria-hidden />
              {t("signed_in_setup")}
            </p>
          )}
          <h1>{t("choose_lang")}</h1>
          <div className="choice-list">
            {LANGS.map((l) => (
              <button
                key={l}
                className="choice"
                aria-pressed={l === lang}
                lang={l}
                onClick={() => {
                  setLang(l);
                  speak(LANG_NATIVE[l], l);
                  next();
                }}
              >
                <span>{LANG_NATIVE[l]}</span>
                <span className="choice-mark" aria-hidden>
                  {l === lang && <Check />}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {stage === "name" && (
        <section>
          <h1>{t("name_q")}</h1>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("name_ph")} autoFocus maxLength={40} />
          <div className="form-actions">
            <button className="btn btn-ghost" onClick={next}>
              {t("skip")}
            </button>
            <button className="btn btn-primary" onClick={next}>
              {t("next")}
              <ArrowRight aria-hidden />
            </button>
          </div>
        </section>
      )}

      {stage === "brand" && (
        <section>
          <h1>{t("brand_q")}</h1>
          {detected.brand && (
            <div className="detected">
              <p>{t("brand_detected", { brand: brandInfo(detected.brand).name })}</p>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setBrand(detected.brand!);
                  next();
                }}
              >
                <Check aria-hidden />
                {t("yes")}
              </button>
              <p className="hint">{t("no_other")}</p>
            </div>
          )}
          <div className="brand-grid">
            {BRANDS.map((b) => (
              <button
                key={b.id}
                className="brand-tile"
                aria-pressed={brand === b.id}
                style={{ ["--brand" as string]: b.color }}
                onClick={() => {
                  setBrand(b.id);
                  if (b.id !== detected.brand) setModel("");
                  next();
                }}
              >
                {brandName(b.id, otherBrandLabel(lang))}
              </button>
            ))}
          </div>
          <p className="muted">{t("brand_hint")}</p>
        </section>
      )}

      {stage === "model" && (
        <section>
          <h1>{t("model_q")}</h1>
          <p className="muted">{t("model_optional")}</p>
          {brand && brandInfo(brand).models.length > 0 && (
            <div className="chips">
              {brandInfo(brand).models.map((m) => (
                <button key={m} className="chip" aria-pressed={model === m} onClick={() => setModel(m)}>
                  {model === m && <Check aria-hidden />}
                  {m}
                </button>
              ))}
            </div>
          )}
          <input className="input" value={model} onChange={(e) => setModel(e.target.value)} placeholder={t("model_ph")} maxLength={60} />
          <p className="hint">{t("model_help")}</p>
          <div className="form-actions">
            <button
              className="btn btn-ghost"
              onClick={() => {
                setModel("");
                next();
              }}
            >
              {t("skip")}
            </button>
            <button className="btn btn-primary" onClick={next}>
              {t("next")}
              <ArrowRight aria-hidden />
            </button>
          </div>
        </section>
      )}

      {stage === "size" && (
        <section>
          <h1>{t("size_q")}</h1>
          <div className="choice-list">
            {([1, 2, 3] as TextScale[]).map((s) => (
              <button key={s} className={`choice size-${s}`} aria-pressed={scale === s} onClick={() => setScale(s)}>
                <span>{t(`size_${s}` as StringKey)}</span>
                <span className="choice-mark" aria-hidden>
                  {scale === s && <Check />}
                </span>
              </button>
            ))}
          </div>
          <p className="preview">{t("size_preview")}</p>
          <button className="btn btn-primary btn-lg btn-block" onClick={finish}>
            <Check aria-hidden />
            {t("finish")}
          </button>
        </section>
      )}
    </main>
  );
}
