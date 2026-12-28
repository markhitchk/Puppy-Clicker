// Sitewide VPN gate (Mark, 2026-12-28: option B, own error, never 403).
// Edge-safe: no node:* imports, so Vercel middleware and the Node API
// share this one detection rule. The Node-side recorder in
// api/_lib/networkRisk.js keeps its own parser for the audit log; the
// block decision here is the single rule both surfaces apply:
// block ONLY on a confirmed vpn/proxy/tor flag. Hosting/anonymous alone
// never blocks, and "unknown" (provider down, quota out, timeout) never
// blocks — fail-open, so an outage cannot lock every player out.

const tri = (value) => (typeof value === "boolean" ? value : null);

export function parseProxycheckDetections(response, ip) {
  if (!response || !["ok", "warning"].includes(response.status)) return null;
  const entry = response[ip];
  if (!entry || typeof entry !== "object") return null;
  const d = entry.detections || {};
  return {
    vpn: tri(d.vpn), proxy: tri(d.proxy), tor: tri(d.tor),
    hosting: tri(d.hosting), anonymous: tri(d.anonymous),
  };
}

export function shouldBlockVpn(detections) {
  if (!detections) return false;
  return detections.vpn === true || detections.proxy === true || detections.tor === true;
}

export async function detectVpn(ip, { key, fetcher = fetch, timeoutMs = 2200 } = {}) {
  if (!ip) return { status: "unknown", detections: null };
  const url = new URL("https://proxycheck.io/v3/" + encodeURIComponent(ip));
  // Free keyless quota is 100/day per server IP; a free registered key
  // (PROXYCHECK_API_KEY) raises it to 1,000/day. Quota exhaustion reads
  // as "unknown" and fails open.
  if (typeof key === "string" && key.trim()) url.searchParams.set("key", key.trim());
  url.searchParams.set("asn", "1");
  url.searchParams.set("tag", "0");
  try {
    const response = await fetcher(url.toString(), {
      method: "GET",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return { status: "unknown", detections: null };
    const detections = parseProxycheckDetections(await response.json(), ip);
    if (!detections) return { status: "unknown", detections: null };
    return { status: shouldBlockVpn(detections) ? "detected" : "not_detected", detections };
  } catch {
    return { status: "unknown", detections: null };
  }
}

// Signed cookies: a clean-IP pass (24h, bound to the IP so it cannot be
// replayed from a VPN exit) and a staff bypass (30d, issued only by the
// API after a staff-authenticated request). HMAC-SHA256 via WebCrypto,
// which runs in both edge middleware and Node. No secret configured =
// no cookie is ever trusted or issued.
const encoder = new TextEncoder();
async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const timingSafeEqual = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export const NET_OK_COOKIE = "pup_net_ok";
export const NET_UNKNOWN_COOKIE = "pup_net_unknown";
export const STAFF_BYPASS_COOKIE = "pup_vpn_staff";
// Quota saver (Mark, 2026-12-28): clean IPs recheck at most every
// 3 days; provider outages/quota exhaustion back off for 1 hour
// instead of retrying ProxyCheck on every request.
export const NET_OK_TTL_MS = 3 * 24 * 60 * 60 * 1000;
export const NET_UNKNOWN_TTL_MS = 60 * 60 * 1000;

// Clean-cookie subject: IP prefix, so phone IP hops inside the same
// carrier block do not force a fresh ProxyCheck call.
export function ipPrefix(ip) {
  if (!ip) return null;
  if (ip.includes(":")) {
    const parts = ip.toLowerCase().split(":");
    return parts.slice(0, 4).join(":") + "::/64";
  }
  const parts = ip.split(".");
  return parts.length === 4 ? parts.slice(0, 3).join(".") + ".0/24" : ip;
}
export const STAFF_BYPASS_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export async function signGateCookie(secret, kind, subject, expiresAt) {
  if (!secret) return null;
  const payload = kind + "|" + subject + "|" + expiresAt;
  return expiresAt + "." + (await hmacHex(secret, payload));
}

export async function verifyGateCookie(secret, kind, subject, value, now = Date.now()) {
  if (!secret || typeof value !== "string") return false;
  const dot = value.indexOf(".");
  if (dot < 1) return false;
  const expiresAt = Number(value.slice(0, dot));
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return false;
  const expected = await hmacHex(secret, kind + "|" + subject + "|" + expiresAt);
  return timingSafeEqual(expected, value.slice(dot + 1));
}

export function readCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of String(cookieHeader).split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) {
      try { return decodeURIComponent(part.slice(eq + 1).trim()); } catch { return null; }
    }
  }
  return null;
}
