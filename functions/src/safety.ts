// Checks that run before anything reaches the AI (docs/DESIGN.md §12 and §17).

const SECRET_WORDS =
  /(otp|tac|pin\b|password|passcode|verification code|security code|验证码|校验码|密码|口令|kod|kata laluan|kata kunci|கடவுச்சொல்|குறியீடு)/i;
const CODE_DIGITS = /(?:^|\D)\d{4,8}(?:\D|$)/;

/** A question that contains what looks like a code next to a code word: stop and warn. */
export function looksLikeSharedCode(text: string): boolean {
  return SECRET_WORDS.test(text) && CODE_DIGITS.test(text);
}

// Banking, e-wallet and payment apps (docs/DESIGN.md §12): never drawn as a screen to press on.
const MONEY_APPS =
  /(maybank|cimb|public ?bank|\brhb\b|hong ?leong|ambank|bank ?islam|\bbsn\b|affin ?bank|\buob\b|ocbc|hsbc|touch ?'?n ?go|\btng\b|boost app|grab ?pay|shopee ?pay|bigpay|duitnow|\bfpx\b|e-?wallet|网银|银行|电子钱包|\bbank)/i;

/** A drawn screen that names a money app is not drawn. */
export function mentionsMoneyApp(text: string): boolean {
  return MONEY_APPS.test(text);
}

/** Only small JPEG/PNG/WebP data URLs are accepted as screen photos (about 1.5 MB). */
export function isAcceptablePhoto(dataUrl: string): boolean {
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl) && dataUrl.length <= 2_000_000;
}

/** Very small in-memory rate limit for local dev: N requests per key per hour. */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly limit: number;
  constructor(limit: number) {
    this.limit = limit;
  }
  allow(key: string, now = Date.now()): boolean {
    const hourAgo = now - 3_600_000;
    const list = (this.hits.get(key) ?? []).filter((t) => t > hourAgo);
    if (list.length >= this.limit) {
      this.hits.set(key, list);
      return false;
    }
    list.push(now);
    this.hits.set(key, list);
    return true;
  }
}
