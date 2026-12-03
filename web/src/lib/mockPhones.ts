// Templates for drawn phone screens (docs/DESIGN.md §17.1): which brand style and which phone
// frame to draw for the user's phone. The styles themselves are CSS: .mock[data-skin=…] in styles.css.
import type { BrandId, Phone } from "../shared/types.ts";

/** One look per phone software family. A new brand style = a new CSS block + an entry here. */
export type Skin = "magicos" | "oneui" | "hyperos" | "generic";

// Honor first (CLAUDE.md rule 6). [verify] every style against a real phone of that brand.
const SKIN_BY_BRAND: Record<BrandId, Skin> = {
  honor: "magicos",
  huawei: "magicos", // EMUI and MagicOS share their roots; close enough for a drawing [verify]
  samsung: "oneui",
  xiaomi: "hyperos",
  oppo: "generic",
  vivo: "generic",
  realme: "generic",
  other: "generic",
};

export interface Frame {
  /** Front camera cut into the screen. */
  cutout: "hole" | "drop" | "pill";
  /** Bottom of the screen: a gesture line, or Back/Home/Recent buttons. */
  nav: "gesture" | "buttons";
}

const DEFAULT_FRAME: Frame = { cutout: "hole", nav: "gesture" };

/** Model name patterns → frame. First match wins; unknown models use their brand's default. */
const FRAMES_BY_MODEL: [RegExp, Partial<Frame>][] = [
  [/honor\s*x9d/i, { cutout: "hole" }], // grandpa's phone [verify] nav mode on his phone
  [/honor\s*200/i, { cutout: "hole" }], // grandma's phone [verify] cutout and nav mode
  [/magic\s*\d+\s*pro/i, { cutout: "pill" }], // [verify]
  [/galaxy\s*a(0|1)\d/i, { cutout: "drop" }], // budget Galaxy A phones have a teardrop notch [verify]
  [/redmi\s*\d+c|redmi\s*a\d/i, { cutout: "drop" }], // [verify]
];

const FRAMES_BY_BRAND: Partial<Record<BrandId, Partial<Frame>>> = {};

export function skinFor(brand: BrandId): Skin {
  return SKIN_BY_BRAND[brand] ?? "generic";
}

export function frameFor(phone: Phone): Frame {
  const byModel = phone.model ? FRAMES_BY_MODEL.find(([re]) => re.test(phone.model!))?.[1] : undefined;
  return { ...DEFAULT_FRAME, ...FRAMES_BY_BRAND[phone.brand], ...byModel };
}
