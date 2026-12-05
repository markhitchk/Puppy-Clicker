/**
 * Parental Settings: server-side sanitizer and helpers.
 *
 * Stored on puppy_accounts.pup_accounts.parental_settings (jsonb) and read
 * from the account row that currentSession()/crossPlay() already load, so
 * gameplay reads them with zero extra queries. The matching client mirror
 * lives in src/native/src/engine/parentalSettings.js and must apply the
 * same allowlist and clamps.
 *
 * easyMode is a stored marker that the "Easy Mode for Kids" preset was
 * applied; the individual fields are what the economy actually reads.
 * pinPromptSeen records that the one-time post-login Parental PIN popup
 * was shown and dismissed; it is server state, never a device-local flag.
 */
export type ParentalSettings = {
 easyMode: boolean;
 hideDonationMessages: boolean;
 earningsMultiplier: number;
 priceDiscountPercent: number;
 noWaiting: boolean;
 lockCasino: boolean;
 lockGacha: boolean;
 pinPromptSeen: boolean;
};
export const DEFAULT_PARENTAL_SETTINGS: ParentalSettings = Object.freeze({
 easyMode: false,
 hideDonationMessages: false,
 earningsMultiplier: 1,
 priceDiscountPercent: 0,
 noWaiting: false,
 lockCasino: false,
 lockGacha: false,
 pinPromptSeen: false,
});
/** The "Easy Mode for Kids" preset: Casino locked, Gacha left open. */
export const PARENTAL_EASY_PRESET: ParentalSettings = Object.freeze({
 easyMode: true,
 hideDonationMessages: true,
 earningsMultiplier: 10,
 priceDiscountPercent: 90,
 noWaiting: true,
 lockCasino: true,
 lockGacha: false,
 pinPromptSeen: false,
});
const clampInt = (value: unknown, min: number, max: number, fallback: number): number =>
 typeof value === "number" && Number.isSafeInteger(value)
  ? Math.min(max, Math.max(min, value))
  : fallback;
export function normalizeParentalSettings(value: unknown): ParentalSettings {
 if (!value || typeof value !== "object" || Array.isArray(value)) {
  return { ...DEFAULT_PARENTAL_SETTINGS };
 }
 const v = value as Record<string, unknown>;
 return {
  easyMode: v.easyMode === true,
  hideDonationMessages: v.hideDonationMessages === true,
  earningsMultiplier: clampInt(v.earningsMultiplier, 1, 20, 1),
  priceDiscountPercent: clampInt(v.priceDiscountPercent, 0, 95, 0),
  noWaiting: v.noWaiting === true,
  lockCasino: v.lockCasino === true,
  lockGacha: v.lockGacha === true,
  pinPromptSeen: v.pinPromptSeen === true,
 };
}
/** True when the stored jsonb carries any non-default parental setting. */
export function parentalSettingsActive(settings: ParentalSettings): boolean {
 return settings.easyMode || settings.hideDonationMessages ||
  settings.earningsMultiplier !== 1 || settings.priceDiscountPercent !== 0 ||
  settings.noWaiting || settings.lockCasino || settings.lockGacha;
}
/** Whole-treat price after the parental discount, floored at 1 treat. */
export function parentalDiscountedPrice(base: number, settings: ParentalSettings): number {
 if (!Number.isSafeInteger(base) || base <= 0) return base;
 if (settings.priceDiscountPercent <= 0) return base;
 return Math.max(1, Math.floor(base * (100 - settings.priceDiscountPercent) / 100));
}

// --- Parental PIN ---------------------------------------------------------
// Stored in puppy_accounts.pup_accounts.parental_pin as "salt:sha256hex".
// The salt is a per-account random value; the PIN itself is never stored,
// never logged and never returned to the client (only parentalPinSet is).
const PIN_PATTERN = /^\d{4}$/;
export const isParentalPinFormat = (pin: unknown): pin is string =>
 typeof pin === "string" && PIN_PATTERN.test(pin);
function toHex(bytes: Uint8Array): string {
 return [...bytes].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(text: string): Promise<string> {
 const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
 return toHex(new Uint8Array(digest));
}
export async function hashParentalPin(pin: string): Promise<string> {
 const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
 return salt + ":" + (await sha256Hex(salt + ":" + pin));
}
export async function verifyParentalPin(pin: string, stored: unknown): Promise<boolean> {
 if (typeof stored !== "string") return false;
 const split = stored.indexOf(":");
 if (split <= 0) return false;
 const salt = stored.slice(0, split), expected = stored.slice(split + 1);
 if (!salt || !/^[0-9a-f]{64}$/.test(expected)) return false;
 return (await sha256Hex(salt + ":" + pin)) === expected;
}
