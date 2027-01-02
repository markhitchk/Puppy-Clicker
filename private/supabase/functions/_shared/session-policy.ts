// User-chosen web session duration policy persistence.
//
// The policy lives on its own pup_web_sessions presence row, keyed
// identity_key="pup_account:<accountId>". That row is deliberately
// separate from the activity-RPC presence rows (identity_key
// "<accountUuid>:<md5(userAgent)>" / "visitor:<ip>:<md5>"): the activity
// heartbeat sets ended_at on session_end/logout, which must not end the
// policy row and silently disable expiry enforcement.
//
// One session per SITE per Paw ID (2027-01-02): the policy row carries
// its site ('puppy' | 'kitty', migration 20270102010000) so a duration
// choice or public-computer cap on one site never applies to, or signs
// out, the other site. Legacy rows have site = null until claimed.
//
// Every write here checks the returned error. supabase-js does not throw
// on a failed insert/update, and the original inline version never looked
// at the result: the insert omitted the NOT NULL user_agent column, so
// every session choice failed to persist while sessions-duration still
// replied updated:true (found 2026-12-20, broken since the Dec 17 ship).

export const SESSION_DAY_CHOICES = new Set([1, 7, 30, 365]);
export const PUBLIC_SESSION_MS = 4 * 60 * 60 * 1000;
// After a public tab closes, the close beacon marks the row; a reload in
// the same tab clears the mark via the status call. 60s grace covers
// reloads while still revoking a truly closed public session fast.
export const PUBLIC_CLOSE_GRACE_MS = 60 * 1000;

export type SessionChoice = { public: boolean; days: number | null };

export function parseSessionChoice(value: unknown): SessionChoice | null {
  if (value === "public") return { public: true, days: null };
  const days = Number(value);
  if (SESSION_DAY_CHOICES.has(days)) return { public: false, days };
  return null;
}

export function sessionPolicyFields(choice: SessionChoice, now = Date.now()) {
  return {
    session_public: choice.public,
    session_duration_days: choice.days,
    session_expires_at: new Date(
      now + (choice.public ? PUBLIC_SESSION_MS : (choice.days as number) * 86400000),
    ).toISOString(),
    session_close_pending_at: null,
  };
}

export function sessionPolicyIdentityKey(accountId: string) {
  return "pup_account:" + accountId;
}

// --- One session per site -------------------------------------------------
// Site is derived ONLY from the exact request Origin (the same allowlist
// paw-id-auth already enforces), never from the request body.
export type PawIdSite = "puppy" | "kitty";
export const PAW_ID_SITE_ORIGINS: Record<string, PawIdSite> = {
  "https://puppy-clicker.vercel.app": "puppy",
  "https://kittytap.vercel.app": "kitty",
};
export function pawIdSiteForOrigin(origin: unknown): PawIdSite | null {
  return typeof origin === "string"
    ? PAW_ID_SITE_ORIGINS[origin] ?? null
    : null;
}

// Supabase Auth access tokens carry the auth.sessions row id as the
// session_id claim. Decoding (not verifying) is enough here: callers
// only pass tokens they just minted or already verified via getUser,
// and the claim/revoke RPCs re-check that the session belongs to the
// account's auth user before touching anything.
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function authSessionIdFromToken(token: unknown): string | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload + "=".repeat((4 - payload.length % 4) % 4);
    const json = typeof atob === "function"
      ? atob(padded)
      : Buffer.from(padded, "base64").toString("utf8");
    const claims = JSON.parse(json);
    return typeof claims?.session_id === "string" &&
        UUID_RE.test(claims.session_id)
      ? claims.session_id
      : null;
  } catch {
    return null;
  }
}

// Thrown when the policy row could not be persisted. Callers that must not
// report success (sessions-duration, close beacon) map this to the catalog
// error PUP_SESSIONS_UNAVAILABLE; sign-in paths log and continue, because
// the dedicated confirm call right after sign-in surfaces it honestly.
export class SessionPolicyUnavailableError extends Error {
  constructor() {
    super("PUP_SESSIONS_UNAVAILABLE");
    this.name = "SessionPolicyUnavailableError";
  }
}

type PolicyDb = any;

export async function persistSessionPolicy(db: PolicyDb, input: {
  browserSessionId: string;
  accountId: string;
  authUserId: string | null;
  userAgent: string;
  ipAddress: string | null;
  path: string;
  choice: SessionChoice;
  site?: PawIdSite | null;
  authSessionId?: string | null;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  const fields = sessionPolicyFields(input.choice, now);
  const seenAt = new Date(now).toISOString();
  const userAgent = String(input.userAgent || "").slice(0, 1024);
  const path = String(input.path || "/account").slice(0, 160) || "/account";
  const identityKey = sessionPolicyIdentityKey(input.accountId);

  const findExisting = async () => {
    const { data, error } = await db.from("pup_web_sessions")
      .select("id").eq("browser_session_id", input.browserSessionId)
      .eq("identity_key", identityKey)
      .order("last_seen_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw new SessionPolicyUnavailableError();
    return data || null;
  };
  const updateExisting = async (id: string) => {
    const update: Record<string, unknown> = {
      ...fields, ended_at: null, last_seen_at: seenAt, path,
    };
    if (userAgent) update.user_agent = userAgent;
    if (input.ipAddress) update.ip_address = input.ipAddress;
    if (input.authUserId) update.auth_user_id = input.authUserId;
    if (input.site) update.site = input.site;
    if (input.authSessionId) update.auth_session_id = input.authSessionId;
    const { error } = await db.from("pup_web_sessions")
      .update(update).eq("id", id);
    if (error) throw new SessionPolicyUnavailableError();
  };

  const existing = await findExisting();
  if (existing) {
    await updateExisting(existing.id);
  } else {
    const { error } = await db.from("pup_web_sessions").insert({
      browser_session_id: input.browserSessionId,
      identity_key: identityKey,
      account_uuid: input.accountId,
      auth_user_id: input.authUserId || null,
      ip_address: input.ipAddress || null,
      user_agent: userAgent,
      path,
      started_at: seenAt,
      last_seen_at: seenAt,
      site: input.site || null,
      auth_session_id: input.authSessionId || null,
      ...fields,
    });
    if (error) {
      // A concurrent first write for the same browser+account won the
      // unique(browser_session_id, identity_key) race: update its row.
      if (error.code === "23505") {
        const raced = await findExisting();
        if (raced) await updateExisting(raced.id);
        else throw new SessionPolicyUnavailableError();
      } else {
        throw new SessionPolicyUnavailableError();
      }
    }
  }
  return {
    public: input.choice.public,
    days: input.choice.days,
    expiresAt: fields.session_expires_at,
  };
}

// Public-computer tab closing: mark the policy row. currentSession()
// revokes after the reload grace unless the same tab returns first.
// Returns how many rows were marked; persistence errors throw instead of
// reporting a close that never landed.
export async function markPublicSessionClosing(db: PolicyDb, input: {
  accountId: string;
  browserSessionId: string;
  site?: PawIdSite | null;
  now?: number;
}) {
  let query = db.from("pup_web_sessions")
    .update({ session_close_pending_at: new Date(input.now ?? Date.now()).toISOString() })
    .eq("account_uuid", input.accountId)
    .eq("browser_session_id", input.browserSessionId)
    .eq("session_public", true).is("ended_at", null);
  // Site-scoped when known; legacy rows (site null) for this browser
  // still match so a pre-migration public session can close.
  if (input.site) query = query.or(`site.eq.${input.site},site.is.null`);
  const { data, error } = await query.select("id");
  if (error) throw new SessionPolicyUnavailableError();
  return Array.isArray(data) ? data.length : 0;
}
