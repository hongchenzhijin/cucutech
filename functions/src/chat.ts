// POST /api/chat handler (docs/DESIGN.md §17). Platform-agnostic: the Vite dev server calls it
// on localhost; a Cloud Function or Worker can call the same function later (PLAN.md Q9).
import type {
  BrandFacts,
  BrandId,
  ChatAction,
  ChatRequest,
  ChatResponse,
  ChatSource,
  ChatStep,
  ChatTurn,
  Gesture,
  Guide,
  Lang,
  ResolvedStep,
} from "../../web/src/shared/types.ts";
import { LANGS } from "../../web/src/shared/types.ts";
import { resolveSteps, searchGuides, testedOnBrand, tr } from "../../web/src/shared/guide.ts";
import type { LlmClient } from "./ai/LlmClient.ts";
import { MSG, fill } from "./messages.ts";
import { systemPrompt } from "./prompt.ts";
import { parseScreen, placeScreens, screenText } from "../../web/src/shared/mockScreen.ts";
import { isAcceptablePhoto, looksLikeSharedCode, mentionsMoneyApp } from "./safety.ts";

export interface ChatContext {
  guides: Guide[];
  brandFacts: (brand: BrandId) => BrandFacts | null;
  llm: LlmClient | null;
  today: string;
}

export class BadRequest extends Error {}

const BRANDS: BrandId[] = ["honor", "huawei", "samsung", "xiaomi", "oppo", "vivo", "realme", "other"];
/** Phone software per brand, so drawn screens use that brand's menu names. Brand facts files override this. */
const OS_NAME: Record<BrandId, string> = {
  honor: "MagicOS",
  huawei: "EMUI / HarmonyOS",
  samsung: "One UI",
  xiaomi: "HyperOS / MIUI",
  oppo: "ColorOS",
  vivo: "Funtouch OS / OriginOS",
  realme: "realme UI",
  other: "Android",
};
const GESTURES: Gesture[] = ["tap", "long_press", "swipe_up", "swipe_down", "swipe_left", "drag", "type", "look"];

function str(v: unknown, max: number): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;
}

/** Validates the browser's request. Unknown fields are dropped. */
export function parseRequest(body: unknown): ChatRequest {
  if (!body || typeof body !== "object") throw new BadRequest("body must be a JSON object");
  const b = body as Record<string, unknown>;
  const lang = LANGS.includes(b.lang as Lang) ? (b.lang as Lang) : "en";
  const p = (b.phone ?? {}) as Record<string, unknown>;
  const brand = BRANDS.includes(p.brand as BrandId) ? (p.brand as BrandId) : "other";
  const question = str(b.question, 500);
  if (!question) throw new BadRequest("question is required");
  const q = (b.quote ?? null) as Record<string, unknown> | null;
  const quote = q && str(q.guideId, 64) && str(q.stepId, 64) ? { guideId: str(q.guideId, 64)!, stepId: str(q.stepId, 64)! } : undefined;
  const photo = typeof b.photo === "string" && isAcceptablePhoto(b.photo) ? b.photo : undefined;
  const history: ChatTurn[] = Array.isArray(b.history)
    ? b.history
        .filter((t): t is ChatTurn => !!t && (t.role === "user" || t.role === "assistant") && typeof t.text === "string")
        .slice(-6)
        .map((t) => ({ role: t.role, text: t.text.slice(0, 600) }))
    : [];
  return {
    lang,
    phone: { brand, model: str(p.model, 60), modelCode: str(p.modelCode, 40) },
    question,
    quote,
    guideId: str(b.guideId, 64),
    photo,
    history,
  };
}

export async function handleChat(req: ChatRequest, ctx: ChatContext): Promise<ChatResponse> {
  const { lang, phone } = req;

  // Safety stop: never send something that looks like a code to the AI.
  if (looksLikeSharedCode(req.question)) {
    return { reply: MSG.codeStop[lang], actions: [{ type: "ask_family" }], source: "safety", testedOnPhone: false, confidence: 1, mode: "offline" };
  }

  // The server resolves guides by id: the browser cannot inject a fake guide or step.
  const byId = new Map(ctx.guides.map((g) => [g.id, g]));
  const quotedGuide = req.quote ? byId.get(req.quote.guideId) : undefined;
  const quotedSteps = quotedGuide ? resolveSteps(quotedGuide, phone) : [];
  const quotedIndex = req.quote ? quotedSteps.findIndex((s) => s.id === req.quote!.stepId) : -1;
  const currentGuide = quotedGuide ?? (req.guideId ? byId.get(req.guideId) : undefined);
  const matches = searchGuides(ctx.guides, req.question).filter((g) => g.id !== currentGuide?.id);
  const facts = (ctx.brandFacts(phone.brand)?.facts ?? []).filter((f) => f.verified);

  if (!ctx.llm) return offline(req, quotedGuide, quotedSteps, quotedIndex, matches);

  const input = {
    today: ctx.today,
    lang,
    phone: { brand: phone.brand, os: ctx.brandFacts(phone.brand)?.os ?? OS_NAME[phone.brand], model: phone.model ?? "unknown" },
    question: req.question,
    history: req.history ?? [],
    quoted_step:
      quotedGuide && quotedIndex >= 0
        ? {
            guide_id: quotedGuide.id,
            guide_title: tr(quotedGuide.title, lang),
            step_number: quotedIndex + 1,
            step_id: quotedSteps[quotedIndex].id,
            say: tr(quotedSteps[quotedIndex].say, lang),
            expected_after: tr(quotedSteps[quotedIndex].check, lang) || null,
            warning: tr(quotedSteps[quotedIndex].warn, lang) || null,
            not_yet_checked_on_real_phone: quotedSteps[quotedIndex].verify,
            // The usual reason someone is stuck: the step before was not finished.
            previous_step:
              quotedIndex > 0
                ? {
                    step_number: quotedIndex,
                    step_id: quotedSteps[quotedIndex - 1].id,
                    say: tr(quotedSteps[quotedIndex - 1].say, lang),
                    expected_after: tr(quotedSteps[quotedIndex - 1].check, lang) || null,
                  }
                : null,
          }
        : null,
    current_guide: currentGuide ? guideForPrompt(currentGuide, phone.brand, lang, phone) : null,
    matching_guides: matches.map((g) => guideForPrompt(g, phone.brand, lang, phone)),
    brand_facts: facts.map((f) => ({ id: f.id, topic: tr(f.topic, lang), path: tr(f.path, lang) })),
    user_sent_photo_of_screen: !!req.photo,
  };

  let raw: string;
  try {
    raw = await ctx.llm.completeJson(systemPrompt(lang), JSON.stringify(input), req.photo);
  } catch {
    return offline(req, quotedGuide, quotedSteps, quotedIndex, matches);
  }
  return validate(raw, req, byId, facts.map((f) => f.id));
}

function guideForPrompt(g: Guide, brand: BrandId, lang: Lang, phone: ChatRequest["phone"]) {
  return {
    id: g.id,
    title: tr(g.title, lang),
    tested_on_this_brand: testedOnBrand(g, brand),
    steps: resolveSteps(g, phone).map((s, i) => ({ number: i + 1, id: s.id, say: tr(s.say, lang) })),
  };
}

/** Never trust AI output blindly (CLAUDE.md rule 5): every field is checked before display. */
function validate(raw: string, req: ChatRequest, byId: Map<string, Guide>, factIds: string[]): ChatResponse {
  const { lang, phone } = req;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return { reply: MSG.unsure[lang], actions: [{ type: "ask_family" }], source: "general", testedOnPhone: false, confidence: 0, mode: "ai" };
  }

  const reply = str(o.reply, 700) ?? MSG.unsure[lang];
  const rawSteps = (Array.isArray(o.steps) ? o.steps : [])
    .map((s) => s as Record<string, unknown>)
    .filter((s) => typeof s?.say === "string" && s.say.trim())
    .slice(0, 7); // a Grab booking needs 7
  const steps: ChatStep[] = rawSteps.map((s) => ({
    say: String(s.say).slice(0, 200),
    gesture: GESTURES.includes(s.gesture as Gesture) ? (s.gesture as Gesture) : undefined,
  }));
  // Only presses get a drawn screen: a swipe or drag has no button to circle.
  const pressable = steps.map((st) => !st.gesture || ["tap", "long_press", "type", "look"].includes(st.gesture));
  const screens = rawSteps.map((s, i) => {
    const screen = pressable[i] ? parseScreen(s.screen) : undefined;
    // A step that loses its picture is hard to debug from the site; say which screen was refused.
    if (pressable[i] && s.screen && !screen) console.warn("[chat] drawn screen refused:", JSON.stringify(s.screen));
    return screen && !mentionsMoneyApp(screenText(screen)) ? screen : undefined;
  });
  const placed = placeScreens(steps.map((st, i) => (pressable[i] ? st.say : null)), screens);
  placed.forEach((screen, i) => {
    if (screen) steps[i].screen = screen;
    if (screens[i] && screen !== screens[i]) console.warn(`[chat] step ${i + 1} picture did not fit its words:`, steps[i].say, JSON.stringify(screens[i]));
  });

  const actions: ChatAction[] = [];
  for (const a of Array.isArray(o.actions) ? o.actions : []) {
    const act = a as Record<string, unknown>;
    if (act.type === "go_to_step") {
      const g = byId.get(String(act.guide_id));
      if (g && resolveSteps(g, phone).some((s) => s.id === act.step_id)) actions.push({ type: "go_to_step", guideId: g.id, stepId: String(act.step_id) });
    } else if (act.type === "open_guide") {
      if (byId.has(String(act.guide_id))) actions.push({ type: "open_guide", guideId: String(act.guide_id) });
    } else if (act.type === "ask_family" || act.type === "send_photo") {
      actions.push({ type: act.type });
    }
  }

  let source: ChatSource = o.source === "guide" || o.source === "brand_facts" ? o.source : "general";
  let sourceId = str(o.source_id, 64);
  if (source === "guide" && !(sourceId && byId.has(sourceId))) {
    // A guide answer must name a real guide; fall back to the quoted guide, else general.
    sourceId = req.quote?.guideId && byId.has(req.quote.guideId) ? req.quote.guideId : undefined;
    if (!sourceId) source = "general";
  }
  if (source === "brand_facts" && !(sourceId && factIds.includes(sourceId))) {
    source = "general";
    sourceId = undefined;
  }
  const testedOnPhone = source === "guide" && !!sourceId && testedOnBrand(byId.get(sourceId)!, phone.brand);

  // Stuck on a quoted step and not sent back to an earlier one: a photo of their screen is the next best help.
  if (req.quote && !req.photo && !actions.some((a) => a.type === "go_to_step" || a.type === "send_photo")) actions.push({ type: "send_photo" });

  const confidence = typeof o.confidence === "number" ? Math.max(0, Math.min(1, o.confidence)) : 0.5;
  if (confidence < 0.6 && !actions.some((a) => a.type === "ask_family")) actions.push({ type: "ask_family" });
  // A drawn screen looks certain; when the AI is not, show words only.
  if (confidence < 0.6) for (const s of steps) delete s.screen;

  return { reply, steps: steps.length ? steps : undefined, actions, source, sourceId, testedOnPhone, confidence, mode: "ai" };
}

/** No key or AI unreachable: answer from the guides only. */
function offline(req: ChatRequest, quotedGuide: Guide | undefined, steps: ResolvedStep[], index: number, matches: Guide[]): ChatResponse {
  const { lang, phone } = req;
  if (quotedGuide && index >= 0) {
    const step = steps[index];
    const parts = [fill(MSG.stepAgain[lang], { say: tr(step.say, lang) })];
    if (step.check) parts.push(fill(MSG.stepCheck[lang], { check: tr(step.check, lang) }));
    parts.push(MSG.stepNotMatch[lang]);
    const actions: ChatAction[] = [];
    if (index > 0) actions.push({ type: "go_to_step", guideId: quotedGuide.id, stepId: steps[index - 1].id });
    actions.push({ type: "ask_family" });
    return { reply: parts.join(" "), actions, source: "guide", sourceId: quotedGuide.id, testedOnPhone: testedOnBrand(quotedGuide, phone.brand), confidence: 0.5, mode: "offline" };
  }
  if (matches.length) {
    const g = matches[0];
    return {
      reply: fill(MSG.foundGuide[lang], { title: tr(g.title, lang) }),
      actions: matches.map((m) => ({ type: "open_guide" as const, guideId: m.id })),
      source: "guide",
      sourceId: g.id,
      testedOnPhone: testedOnBrand(g, phone.brand),
      confidence: 0.6,
      mode: "offline",
    };
  }
  return { reply: MSG.noAi[lang], actions: [{ type: "ask_family" }], source: "general", testedOnPhone: false, confidence: 0, mode: "offline" };
}
