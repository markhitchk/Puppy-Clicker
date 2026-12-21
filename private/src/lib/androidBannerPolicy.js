export const ANDROID_BANNER_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;
export const ANDROID_BANNER_LAST_SEEN = "puppy_android_install_last_seen_v1";
export const ANDROID_BANNER_PERMANENTLY_DISMISSED = "puppy_android_install_no_thanks_v1";

// UA is presentation-only. Never use this heuristic as an authorization check.
export function isAndroidPhone(userAgent = "", mobileHint = false) {
  return /Android/i.test(userAgent) && (/Mobile/i.test(userAgent) || mobileHint === true);
}

export function shouldShowAndroidBanner(storage, now = Date.now()) {
  try {
    // Player Cache v2 migration JSON-parses the legacy "1" into the
    // number 1; accept every shape the dismissal has ever had.
    const dismissed = storage.getItem(ANDROID_BANNER_PERMANENTLY_DISMISSED);
    if (dismissed === "1" || dismissed === 1 || dismissed === true) return false;
    const previous = Number(storage.getItem(ANDROID_BANNER_LAST_SEEN));
    return !Number.isFinite(previous) || previous <= 0 || now - previous >= ANDROID_BANNER_COOLDOWN_MS;
  } catch {
    return true; // Private mode / unavailable storage should not crash the site.
  }
}

export function getConfiguredAndroidUrl(raw) {
  try {
    const url = new URL(String(raw || ""));
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}
