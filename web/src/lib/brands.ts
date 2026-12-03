import type { BrandId } from "../shared/types.ts";

export interface BrandInfo {
  id: BrandId;
  name: string;
  /** Tile colour; plain colours, not logos (logos are trademarks). */
  color: string;
  models: string[];
}

// Honor first: both grandparents use Honor (PLAN.md D12).
export const BRANDS: BrandInfo[] = [
  { id: "honor", name: "Honor", color: "#1f3a5f", models: ["Honor 200", "Honor X9d", "Honor X9c", "Honor 400", "Honor X7c", "Honor Magic7 Pro"] },
  { id: "samsung", name: "Samsung", color: "#1428a0", models: ["Galaxy A16", "Galaxy A26", "Galaxy A56", "Galaxy S25"] },
  { id: "xiaomi", name: "Xiaomi / Redmi", color: "#e85d04", models: ["Redmi Note 14", "Redmi 14C", "Xiaomi 15"] },
  { id: "oppo", name: "OPPO", color: "#00704a", models: ["OPPO A5", "OPPO Reno13"] },
  { id: "vivo", name: "vivo", color: "#3456c8", models: ["vivo Y29", "vivo V50", "vivo X300 FE"] },
  { id: "realme", name: "realme", color: "#b8860b", models: ["realme C75", "realme 14"] },
  { id: "huawei", name: "Huawei", color: "#b00020", models: ["nova 13", "Mate 70"] },
  { id: "other", name: "", color: "#555", models: [] },
];

export function brandInfo(id: BrandId): BrandInfo {
  return BRANDS.find((b) => b.id === id) ?? BRANDS[BRANDS.length - 1];
}

export function brandName(id: BrandId, otherLabel: string): string {
  return id === "other" ? otherLabel : brandInfo(id).name;
}

/**
 * Model codes → names, filled in as we see real phones. [verify] Record the codes shown on
 * grandma's Honor 200 and grandpa's Honor X9d (Profile page shows the detected code).
 */
const KNOWN_CODES: Record<string, { brand: BrandId; model: string }> = {};

export interface Detected {
  brand?: BrandId;
  model?: string;
  modelCode?: string;
}

/** Guess from a model code's shape. [verify] each pattern on a real phone. */
function brandFromCode(code: string): BrandId | undefined {
  const c = code.toUpperCase();
  if (/^HONOR|^HRY-|^[A-Z]{3}-N[A-Z]?\d/.test(c)) return "honor";
  if (/^HUAWEI|^[A-Z]{3}-(L|AL|TL)\d/.test(c)) return "huawei";
  if (/^SM-|^SAMSUNG/.test(c)) return "samsung";
  if (/^RMX/.test(c)) return "realme";
  if (/^CPH|^OPPO/.test(c)) return "oppo";
  if (/^V\d{4}|^VIVO/.test(c)) return "vivo";
  if (/^(M\d{4}|2\d{3}[A-Z0-9]{3,}|REDMI|XIAOMI|POCO)/.test(c)) return "xiaomi";
  return undefined;
}

type UaData = { getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string }> };

/** Reads the phone's model code from the browser (Chrome on Android), then guesses the brand. */
export async function detectPhone(): Promise<Detected> {
  let code: string | undefined;
  try {
    const ua = (navigator as Navigator & { userAgentData?: UaData }).userAgentData;
    if (ua?.getHighEntropyValues) code = (await ua.getHighEntropyValues(["model"])).model || undefined;
  } catch {
    /* not supported */
  }
  if (!code) {
    // Older browsers: "Android 14; HONOR ALI-NX1)" style user agents.
    const m = navigator.userAgent.match(/Android [\d.]+; ([^;)]+)[;)]/);
    if (m && m[1] !== "K") code = m[1].replace(/ Build.*$/, "").trim();
  }
  if (!code) return {};
  const known = KNOWN_CODES[code.toUpperCase()];
  if (known) return { brand: known.brand, model: known.model, modelCode: code };
  return { brand: brandFromCode(code), modelCode: code };
}
