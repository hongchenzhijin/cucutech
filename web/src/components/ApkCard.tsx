import { useEffect, useState } from "react";
import { ChevronRight, Clock, Compass, Download, Smartphone } from "lucide-react";
import { go, useApp } from "../lib/app.tsx";
import { APK_URL } from "../lib/api.ts";

/** Is the helper APK there? The dev server answers a missing file with index.html, so check the type, not just the status. */
function useApkReady(): boolean | null {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    fetch(APK_URL, { method: "HEAD" })
      .then((r) => setReady(r.ok && !(r.headers.get("content-type") ?? "").includes("text/html")))
      .catch(() => setReady(false));
  }, []);
  return ready;
}

/**
 * The CucuHelp helper app (PLAN.md D24, D41).
 * `showcase`: the home page card, with a small drawn phone showing the orange ring the app puts on screen.
 * Otherwise the quieter card in Settings.
 */
export function ApkCard({ showcase }: { showcase?: boolean }) {
  const { t } = useApp();
  const ready = useApkReady();

  if (showcase)
    return (
      <section className="apk-show" aria-labelledby="apk-title">
        <div className="apk-show-top">
          <span className="mini-phone" aria-hidden>
            <i />
            <i />
            <i className="mini-ring" />
            <i />
          </span>
          <div className="apk-show-text">
            <h2 id="apk-title">{t("apk_hero_title")}</h2>
            <p>{t("apk_hero_sub")}</p>
          </div>
        </div>
        {ready === false ? (
          <span className="promo-off">
            <Clock aria-hidden />
            {t("apk_missing")}
          </span>
        ) : (
          <a className="btn btn-primary btn-block" href={APK_URL} download="CucuHelp.apk">
            <Download aria-hidden />
            {t("apk_hero_dl")}
          </a>
        )}
        <button type="button" className="btn btn-quiet apk-how" onClick={() => go("#/helper")}>
          {t("apk_how")}
          <ChevronRight aria-hidden />
        </button>
      </section>
    );

  return (
    <section className="promo" aria-labelledby="apk-title">
      <div className="promo-head">
        <span className="icon-chip" aria-hidden>
          <Smartphone />
        </span>
        <h2 id="apk-title">{t("apk_title")}</h2>
      </div>
      <div className="promo-actions">
        <button type="button" className="btn btn-secondary" onClick={() => go("#/helper")}>
          <Compass aria-hidden />
          {t("explore")}
        </button>
        {ready === false ? (
          <span className="promo-off">
            <Clock aria-hidden />
            {t("apk_missing")}
          </span>
        ) : (
          <a className="btn btn-ghost" href={APK_URL} download="CucuHelp.apk" aria-label={t("apk_download")}>
            <Download aria-hidden />
            {t("download")}
          </a>
        )}
      </div>
    </section>
  );
}
