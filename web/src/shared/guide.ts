// Guide logic shared by the website and the chat server. Pure TypeScript, no DOM or Node APIs.
import type { BrandId, Guide, Lang, Phone, ResolvedStep, Text } from "./types.ts";

export function tr(text: Text | undefined, lang: Lang): string {
  if (!text) return "";
  return text[lang] ?? text.en;
}

/** Steps of a guide for one phone: drops steps for other brands, applies brand then model overrides. */
export function resolveSteps(guide: Guide, phone: Phone): ResolvedStep[] {
  const out: ResolvedStep[] = [];
  for (const step of guide.steps) {
    if (step.onlyBrands && !step.onlyBrands.includes(phone.brand)) continue;
    if (step.skipBrands && step.skipBrands.includes(phone.brand)) continue;
    const brand = step.byBrand?.[phone.brand] ?? {};
    const model = (phone.model && step.byModel?.[phone.model]) || {};
    out.push({
      id: step.id,
      gesture: step.gesture,
      say: model.say ?? brand.say ?? step.say,
      check: model.check ?? brand.check ?? step.check,
      warn: model.warn ?? brand.warn ?? step.warn,
      highlight: model.highlight ?? brand.highlight ?? step.highlight,
      image: model.image ?? brand.image ?? step.image,
      destructive: !!step.destructive,
      openApp: step.openApp,
      verify: !!step.verify,
    });
  }
  return out;
}

/** True when the guide was checked on a real phone of this brand. */
export function testedOnBrand(guide: Guide, brand: BrandId): boolean {
  return guide.testedOn.some((t) => t.brand === brand);
}

function norm(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Scores how well a question matches a guide: keyword hits in any language, plus title words.
 * Chinese has no spaces, so keywords are matched as substrings.
 */
export function scoreGuide(guide: Guide, question: string): number {
  const q = norm(question);
  if (!q) return 0;
  let score = 0;
  for (const words of Object.values(guide.keywords)) {
    for (const w of words ?? []) if (w && q.includes(norm(w))) score += 1;
  }
  for (const title of Object.values(guide.title)) {
    if (title && q.includes(norm(title))) score += 3;
  }
  return score;
}

export function searchGuides(guides: Guide[], question: string, limit = 3): Guide[] {
  return guides
    .map((g) => ({ g, s: scoreGuide(g, question) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.g);
}

/**
 * Screenshot candidates for a step, best first. Convention (no JSON edit needed):
 * public/guides/img/<brand>/<guideId>/<stepId>.(webp|png|jpg), then .../default/...
 * After every real photo come the drawn pictures (.svg from scripts/guide-art.mjs), so a real
 * screenshot always wins over a drawing. `available`, when given, drops files that don't exist.
 */
export function imageCandidates(guideId: string, step: ResolvedStep, brand: BrandId, available?: Set<string>): string[] {
  const list: string[] = [];
  if (step.image) list.push(`guides/${step.image}`);
  for (const exts of [["webp", "png", "jpg"], ["svg"]]) {
    for (const folder of [brand, "default"]) {
      for (const ext of exts) list.push(`guides/img/${folder}/${guideId}/${step.id}.${ext}`);
    }
  }
  return available ? list.filter((p) => available.has(p)) : list;
}
