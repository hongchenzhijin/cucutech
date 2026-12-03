import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Box, BrandId, ResolvedStep } from "../shared/types.ts";
import { imageCandidates } from "../shared/guide.ts";
import { useApp } from "../lib/app.tsx";
import { GESTURE_ICON } from "../lib/icons.tsx";
import guideImages from "../lib/guide-images.json";

/** Built site: only ask for pictures that exist. Dev: try every path, so new screenshots show at once. */
const AVAILABLE = import.meta.env.DEV ? undefined : new Set<string>(guideImages);

/**
 * The step's screenshot with the button circled. Screenshots are found by convention:
 * public/guides/img/<brand>/<guideId>/<stepId>.(webp|png|jpg), falling back to default/.
 */
export function StepScreen({ guideId, step, brand }: { guideId: string; step: ResolvedStep; brand: BrandId }) {
  const { t } = useApp();
  const candidates = imageCandidates(guideId, step, brand, AVAILABLE);
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Box | null>(null);
  useEffect(() => {
    setIndex(0);
    setDraft(null);
  }, [guideId, step.id]);

  const src = candidates[index];
  const hasImage = index < candidates.length;
  const box = draft ?? step.highlight;
  const Gesture = GESTURE_ICON[step.gesture];

  return (
    <div className="step-screen">
      {hasImage ? (
        <div className="shot">
          <img src={src} alt="" onError={() => setIndex((i) => i + 1)} draggable={false} />
          {box && (
            <div
              className={`ring ring-${step.gesture}`}
              style={{ left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${box[2] * 100}%`, height: `${box[3] * 100}%` }}
              aria-hidden
            >
              <span className="hand">
                <Gesture />
              </span>
            </div>
          )}
          {import.meta.env.DEV && editing && <HighlightEditor onBox={setDraft} />}
        </div>
      ) : (
        <div className="shot shot-empty" aria-hidden>
          <Gesture />
          <span className="muted">{t("screenshot_soon")}</span>
        </div>
      )}
      {import.meta.env.DEV && hasImage && (
        <div className="dev-tools">
          <button className="dev" onClick={() => setEditing((e) => !e)}>
            {editing ? "✓ done drawing" : "✏️ draw highlight (dev only)"}
          </button>
          {draft && (
            <code className="dev-json" onClick={() => navigator.clipboard?.writeText(`"highlight": ${JSON.stringify(draft)}`)}>
              "highlight": {JSON.stringify(draft)} (tap to copy)
            </code>
          )}
          <span className="dev-src">{src}</span>
        </div>
      )}
    </div>
  );
}

/** Localhost only: drag a box on the screenshot to get its highlight fractions for the guide JSON. */
function HighlightEditor({ onBox }: { onBox: (b: Box) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const frac = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const round = (n: number) => Math.round(n * 1000) / 1000;
  const update = (e: PointerEvent) => {
    if (!start.current) return;
    const p = frac(e);
    const s = start.current;
    onBox([round(Math.min(s.x, p.x)), round(Math.min(s.y, p.y)), round(Math.abs(p.x - s.x)), round(Math.abs(p.y - s.y))]);
  };
  return (
    <div
      ref={ref}
      className="editor"
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        start.current = frac(e);
      }}
      onPointerMove={update}
      onPointerUp={(e) => {
        update(e);
        start.current = null;
      }}
    />
  );
}
