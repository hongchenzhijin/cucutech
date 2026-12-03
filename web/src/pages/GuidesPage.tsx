import { ArrowLeft, BadgeCheck, ChevronRight } from "lucide-react";
import { testedOnBrand, tr } from "../shared/guide.ts";
import type { Guide } from "../shared/types.ts";
import { go, useApp } from "../lib/app.tsx";
import { brandName } from "../lib/brands.ts";
import { APP_NAMES, GUIDES } from "../lib/guides.ts";
import { guideIcon, guideTone } from "../lib/icons.tsx";

/** All guides, one row each (#/guides). Opened from the home page's "All guides" button. */
export function GuidesPage() {
  const { t } = useApp();
  return (
    <main className="page guides">
      <div className="guide-top">
        <button className="btn btn-ghost" onClick={() => go("#/")}>
          <ArrowLeft aria-hidden />
          {t("home")}
        </button>
      </div>
      <h1>{t("all_guides")}</h1>
      <ul className="guide-list card-list">
        {GUIDES.map((g) => (
          <li key={g.id}>
            <GuideRow guide={g} />
          </li>
        ))}
      </ul>
    </main>
  );
}

function GuideRow({ guide }: { guide: Guide }) {
  const { t, lang, profile } = useApp();
  const brand = profile?.phone.brand ?? "other";
  const tested = testedOnBrand(guide, brand);
  const Icon = guideIcon(guide);
  const app = guide.app === "settings" ? t("phone_settings") : APP_NAMES[guide.app];
  return (
    <button className="guide-row" onClick={() => go(`#/guide/${guide.id}`)}>
      <span className={`icon-chip ${guideTone(guide)}`} aria-hidden>
        <Icon />
      </span>
      <span className="guide-row-text">
        <span className="guide-row-title">{tr(guide.title, lang)}</span>
        <span className="guide-row-meta">
          <span>{app}</span>
          {tested && (
            <span className="tested">
              <BadgeCheck aria-hidden />
              {t("tested_badge", { brand: brandName(brand, "") })}
            </span>
          )}
        </span>
      </span>
      <ChevronRight className="guide-row-go" aria-hidden />
    </button>
  );
}
