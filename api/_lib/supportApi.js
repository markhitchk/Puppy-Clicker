// Dedicated Puppy Clicker Support API (POST /api/support).
//
// This is its own endpoint with its own authorize + action allowlist; it is
// NOT part of the admin handler. To keep the settled 4-Vercel-functions
// rule, vercel.json rewrites /api/support to /api/admin?svc=support and the
// merged dispatcher in api/admin.js routes it here — the same pattern as
// /api/privacy. /api/admin itself stays ADMIN/DEVELOPER-only.
//
// SUPPORT is a limited help-desk role: player lookup with trimmed fields,
// view-only restrictions, sign-in error lookup, and four safe actions
// (notify, note, escalate, force sign-out). Everything else fails closed.
import {createClient} from "@supabase/supabase-js";
import {
  AdminError, UUID_PATTERN, isStaff, restrictionStanding, safeSearch,
  filterRegisteredAccountDirectory, noStore
} from "./adminPolicy.js";
import {resolveRegistrationMethod} from "./registrationMethod.js";
import {publicAvatarUrl} from "./publicAvatar.js";
import {checkWebPupEye, WebPupEyeError} from "./webPupEye.js";

export const SUPPORT_ROLES = new Set(["SUPPORT", "ADMIN", "DEVELOPER"]);
export const SUPPORT_ACTIONS = new Set([
  "staff-info", "users", "bans", "signin",
  "notify", "note", "escalate", "force-signout"
]);
export function isSupportRole(role) { return SUPPORT_ROLES.has(role); }

// A support actor may force-sign-out regular players only: never staff
// (SUPPORT/ADMIN/DEVELOPER) and never themselves. Admin/Developer actors
// using the support panel follow the same rule here; stronger session
// actions belong to the admin panel, not this API.
export function canForceSignOut(actorRole, targetRole, actorId, targetId, targetProtected=false) {
  return !targetProtected && isSupportRole(actorRole) && actorId !== targetId &&
    !SUPPORT_ROLES.has(targetRole);
}

export function maskEmail(email) {
  if (typeof email !== "string") return null;
  const at = email.indexOf("@");
  if (at < 1 || at === email.length - 1) return null;
  return email[0] + "***@" + email.slice(at + 1);
}

const text = (value, min, max, code) => {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (trimmed.length < min || trimmed.length > max)
    throw new AdminError(400, code);
  return trimmed;
};
const targetId = (value) => {
  if (typeof value !== "string" || !UUID_PATTERN.test(value))
    throw new AdminError(400, "INVALID_TARGET");
  return value;
};

// Pure validation + allowlist. Unknown or admin-only actions never pass.
export function validateSupportAction(body) {
  const type = body?.action;
  if (!SUPPORT_ACTIONS.has(type))
    throw new AdminError(403, "SUPPORT_ACTION_NOT_ALLOWED");
  if (type === "staff-info" || type === "bans") return {type};
  if (type === "users") return {type, search: safeSearch(body.search)};
  if (type === "signin") return {type, targetPlayerId: targetId(body.targetPlayerId)};
  if (type === "notify")
    return {type, targetPlayerId: targetId(body.targetPlayerId),
      message: text(body.message, 3, 500, "INVALID_SUPPORT_MESSAGE")};
  if (type === "note")
    return {type, targetPlayerId: targetId(body.targetPlayerId),
      note: text(body.note, 3, 1000, "INVALID_SUPPORT_NOTE")};
  if (type === "escalate")
    return {type, targetPlayerId: targetId(body.targetPlayerId),
      reason: text(body.reason, 5, 1000, "INVALID_SUPPORT_ESCALATION")};
  // force-signout
  return {type, targetPlayerId: targetId(body.targetPlayerId),
    reason: body.reason == null ? null
      : text(body.reason, 3, 300, "INVALID_SUPPORT_REASON")};
}

// Trimmed row builders: the only shapes /api/support ever returns for
// players. No IP, user-agent, IP location, full email, or Discord ID.
export function supportUserRow({account, player, standing, auth, lastActiveAt, avatarUrl}) {
  const restriction = standing?.restriction || null;
  return {
    id: player.id,
    username: account.username,
    displayName: account.display_name || null,
    avatarUrl: avatarUrl || null,
    friendCode: player.friend_code || null,
    role: player.guild_role || "GUEST",
    isProtected: account.is_protected === true,
    status: standing && standing.status !== "active" ? standing.status
      : account.status !== "active" ? account.status : player.status,
    restriction: restriction ? {
      reason: restriction.public_reason || null,
      expiresAt: restriction.expires_at || null,
      kind: restriction.reason_code === "WEB_ADMIN_SUSPENSION"
        ? "suspension" : "ban"
    } : null,
    registrationMethod: auth?.registrationMethod || null,
    detectedAuthMethods: auth?.detectedAuthMethods || [],
    contactEmailMasked: maskEmail(account.contact_email),
    createdAt: account.created_at || null,
    lastActiveAt: lastActiveAt || null
  };
}
export function supportBanRow(record, targetNames) {
  return {
    id: record.public_ban_id || record.id,
    targets: targetNames,
    kind: record.reason_code === "WEB_ADMIN_SUSPENSION" ? "suspension" : "ban",
    reason: record.public_reason || null,
    issuedAt: record.issued_at || null,
    expiresAt: record.expires_at || null,
    status: record.status === "active" && record.expires_at &&
      Date.parse(record.expires_at) <= Date.now() ? "expired" : record.status
  };
}
export function supportSigninRow(event) {
  return {
    id: event.id,
    eventCode: event.event_code,
    outcome: event.outcome || null,
    provider: event.provider || null,
    errorCode: event.error_code || null,
    supportRef: typeof event.browser_session_id === "string"
      ? event.browser_session_id.slice(0, 8) : null,
    createdAt: event.created_at
  };
}

const ensure = (result) => {
  if (result.error) throw new AdminError(503, "SUPPORT_DATA_UNAVAILABLE");
  return result.data;
};
function dbClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new AdminError(503, "SUPPORT_BACKEND_NOT_CONFIGURED");
  return createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false}});
}

// Same identity chain as admin authorize(), but the role gate is the
// support role set. Role is re-read from the database on every request.
export async function authorizeSupport(req, db) {
  const auth = String(req.headers.authorization || "");
  if (!/^Bearer\s+[^\s]+$/.test(auth) || auth.length > 5000)
    throw new AdminError(401, "SIGN_IN_REQUIRED");
  const token = auth.replace(/^Bearer\s+/, "");
  const userResult = await db.auth.getUser(token);
  if (userResult.error || !userResult.data?.user)
    throw new AdminError(401, "SIGN_IN_REQUIRED");
  const uid = userResult.data.user.id;
  const link = ensure(await db.from("pup_web_auth_links")
    .select("account_uuid").eq("auth_user_id", uid).maybeSingle());
  if (!link) throw new AdminError(403, "PUP_ACCOUNT_REQUIRED");
  const account = ensure(await db.from("pup_accounts")
    .select("id,player_uuid,discord_user_id,status").eq("id", link.account_uuid).maybeSingle());
  if (!account || account.status !== "active")
    throw new AdminError(403, "ACCOUNT_NOT_ACTIVE");
  const player = ensure(await db.from("pupeye_players")
    .select("id,guild_role,status,username").eq("id", account.player_uuid).maybeSingle());
  if (!player || player.status !== "active" || !isSupportRole(player.guild_role))
    throw new AdminError(403, "SUPPORT_ACCESS_REQUIRED");
  // Mirror the admin global-ban check: a sanctioned staff account cannot
  // use the support API to bypass a gameplay ban.
  const predicates = ["player_uuid.eq." + account.player_uuid];
  if (account.discord_user_id && /^\d{15,22}$/.test(account.discord_user_id))
    predicates.push("discord_user_id.eq." + account.discord_user_id);
  const targets = ensure(await db.from("pupeye_ban_targets")
    .select("ban_uuid").or(predicates.join(","))) || [];
  const ids = [...new Set(targets.map(t => t.ban_uuid).filter(Boolean))];
  if (ids.length) {
    const bans = ensure(await db.from("pupeye_global_bans")
      .select("id,expires_at,revoked_at").in("id", ids).eq("status", "active")) || [];
    if (bans.some(b => !b.revoked_at &&
      (!b.expires_at || Date.parse(b.expires_at) > Date.now())))
      throw new AdminError(403, "ACCOUNT_BANNED");
  }
  return {uid, account, player, role: player.guild_role};
}

async function auditSupport(db, actor, target, action, detail = {}) {
  ensure(await db.from("pup_admin_actions").insert({
    actor_player_uuid: actor.player.id, target_player_uuid: target,
    action_code: action, detail: {source: "web_support", ...detail}
  }));
}

async function supportUsers(db, query) {
  const accounts = ensure(await db.from("pup_accounts")
    .select("id,player_uuid,discord_user_id,username,display_name,status,contact_email,created_at,profile_avatar_url,profile_avatar_path,is_protected")
    .order("updated_at", {ascending: false}).limit(200)) || [];
  const ids = accounts.map(a => a.player_uuid).filter(Boolean);
  if (!ids.length) return [];
  const players = ensure(await db.from("pupeye_players")
    .select("id,username,player_id,friend_code,guild_role,status")
    .in("id", ids)) || [];
  const byPlayer = new Map(players.map(p => [p.id, p]));
  const filtered = filterRegisteredAccountDirectory(accounts, players, query, 100);
  const accountIds = filtered.map(a => a.id);

  let joined = accountIds.length ? await db.from("pup_registration_sources")
    .select("account_uuid,registration_method").in("account_uuid", accountIds)
    : {data: []};
  if (joined.error && accountIds.length)
    joined = await db.from("pup_registration_sources")
      .select("account_uuid").in("account_uuid", accountIds);
  const sources = new Map((joined.error ? [] : joined.data || [])
    .map(r => [r.account_uuid, r]));
  const credentials = accountIds.length ? await db.from("pup_credential_links")
    .select("account_uuid").in("account_uuid", accountIds) : {data: []};
  const passwordAccounts = new Set((credentials.error ? [] : credentials.data || [])
    .map(row => row.account_uuid));

  // Standing: restriction reason + expiry only, no ban internals.
  const targets = ensure(await db.from("pupeye_ban_targets")
    .select("ban_uuid,player_uuid,discord_user_id").in("player_uuid", ids)) || [];
  const discordIds = filtered.map(a => a.discord_user_id)
    .filter(id => /^\d{15,22}$/.test(id || ""));
  if (discordIds.length) targets.push(...ensure(await db.from("pupeye_ban_targets")
    .select("ban_uuid,player_uuid,discord_user_id").in("discord_user_id", discordIds)) || []);
  const banIds = [...new Set(targets.map(t => t.ban_uuid))];
  const restrictions = banIds.length ? ensure(await db.from("pupeye_global_bans")
    .select("id,status,reason_code,public_reason,expires_at,revoked_at")
    .in("id", banIds).eq("status", "active")) || [] : [];

  // Last active: timestamps only — never IP, user-agent, or page path.
  const sessions = accountIds.length ? await db.from("pup_web_sessions")
    .select("account_uuid,last_seen_at").in("account_uuid", accountIds)
    .order("last_seen_at", {ascending: false}).limit(500) : {data: []};
  const lastActive = new Map();
  for (const s of sessions.data || [])
    if (!lastActive.has(s.account_uuid)) lastActive.set(s.account_uuid, s.last_seen_at);

  return filtered.map(a => {
    const p = byPlayer.get(a.player_uuid);
    const ownBanIds = new Set(targets.filter(t => t.player_uuid === p.id ||
      (a.discord_user_id && t.discord_user_id === a.discord_user_id))
      .map(t => t.ban_uuid));
    return supportUserRow({
      account: a, player: p,
      standing: restrictionStanding(restrictions.filter(b => ownBanIds.has(b.id))),
      auth: resolveRegistrationMethod({
        storedMethod: sources.get(a.id)?.registration_method,
        hasPassword: passwordAccounts.has(a.id),
        discordUserId: a.discord_user_id
      }),
      lastActiveAt: lastActive.get(a.id) || null,
      avatarUrl: publicAvatarUrl(db, a)
    });
  });
}

async function supportBans(db) {
  const records = ensure(await db.from("pupeye_global_bans")
    .select("id,public_ban_id,status,reason_code,public_reason,expires_at,issued_at")
    .order("issued_at", {ascending: false}).limit(100)) || [];
  const banIds = records.map(b => b.id);
  if (!banIds.length) return [];
  const targets = ensure(await db.from("pupeye_ban_targets")
    .select("ban_uuid,player_uuid").in("ban_uuid", banIds)) || [];
  const playerIds = [...new Set(targets.map(t => t.player_uuid).filter(Boolean))];
  const rows = playerIds.length ? ensure(await db.from("pup_accounts")
    .select("player_uuid,username").in("player_uuid", playerIds)) || [] : [];
  const names = new Map(rows.map(a => [a.player_uuid, "@" + a.username]));
  return records.map(b => supportBanRow(b,
    targets.filter(t => t.ban_uuid === b.id)
      .map(t => names.get(t.player_uuid) || "Former account")));
}

async function requireTarget(db, playerId) {
  const account = ensure(await db.from("pup_accounts")
    .select("id,player_uuid,username,display_name,status,is_protected")
    .eq("player_uuid", playerId).maybeSingle());
  if (!account) throw new AdminError(404, "TARGET_NOT_FOUND");
  const player = ensure(await db.from("pupeye_players")
    .select("id,guild_role,status,username").eq("id", playerId).maybeSingle());
  if (!player) throw new AdminError(404, "TARGET_NOT_FOUND");
  return {account, player};
}

const AUTH_EVENT_CODES = ["login_success", "login_failed", "register_success",
  "register_failed", "discord_authorized", "discord_registration_required",
  "auth_error"];

async function supportSignin(db, targetPlayerId) {
  const {account} = await requireTarget(db, targetPlayerId);
  // Failed attempts may carry only the attempted username (login_hint), so
  // include those for this exact username. Usernames are restricted to
  // [A-Za-z0-9_-] at registration; guard anyway before building the filter.
  let query = db.from("pup_web_activity_events")
    .select("id,event_code,outcome,provider,error_code,browser_session_id,created_at")
    .in("event_code", AUTH_EVENT_CODES)
    .order("created_at", {ascending: false}).limit(50);
  query = /^[A-Za-z0-9_-]{3,20}$/.test(account.username || "")
    ? query.or("account_uuid.eq." + account.id +
        ",login_hint.eq." + account.username.toLowerCase())
    : query.eq("account_uuid", account.id);
  const events = ensure(await query) || [];
  return {username: account.username, events: events.map(supportSigninRow)};
}

export async function supportAction(db, actor, body) {
  const input = validateSupportAction(body);
  if (!isSupportRole(actor.role))
    throw new AdminError(403, "SUPPORT_ACCESS_REQUIRED");
  switch (input.type) {
    case "staff-info":
      return {role: actor.role, username: actor.player.username,
        playerUuid: actor.player.id};
    case "users":
      return {users: await supportUsers(db, input.search)};
    case "bans":
      return {bans: await supportBans(db)};
    case "signin":
      return await supportSignin(db, input.targetPlayerId);
    case "notify": {
      if (input.targetPlayerId === actor.player.id)
        throw new AdminError(400, "CANNOT_NOTIFY_SELF");
      const {account} = await requireTarget(db, input.targetPlayerId);
      if (account.is_protected === true)
        throw new AdminError(403, "SYSTEM_ACCOUNT_PROTECTED");
      ensure(await db.from("pup_system_notifications").insert({
        player_uuid: input.targetPlayerId,
        created_by_player_uuid: actor.player.id,
        kind: "developer",
        title: "Puppy Clicker Support",
        body: input.message,
        detail: {source: "web_support"}
      }));
      await auditSupport(db, actor, input.targetPlayerId,
        "WEB_SUPPORT_NOTIFICATION_SENT", {message: input.message});
      return {notified: true, username: account.username};
    }
    case "note": {
      const {account} = await requireTarget(db, input.targetPlayerId);
      await auditSupport(db, actor, input.targetPlayerId,
        "WEB_SUPPORT_NOTE", {note: input.note});
      return {noted: true, username: account.username};
    }
    case "escalate": {
      const {account} = await requireTarget(db, input.targetPlayerId);
      await auditSupport(db, actor, input.targetPlayerId,
        "WEB_SUPPORT_ESCALATION", {reason: input.reason});
      return {escalated: true, username: account.username};
    }
    case "force-signout": {
      const {account, player} = await requireTarget(db, input.targetPlayerId);
      if (account.is_protected === true)
        throw new AdminError(403, "SYSTEM_ACCOUNT_PROTECTED");
      if (!canForceSignOut(actor.role, player.guild_role,
          actor.player.id, input.targetPlayerId, account.is_protected === true))
        throw new AdminError(403, "CANNOT_FORCE_SIGN_OUT_STAFF");
      // The RPC deletes the target's Supabase Auth sessions, ends web
      // presence rows, revokes PupEye sessions, and re-checks the staff
      // rules in SQL. See migration 20261220143000_support_force_signout.
      const rpc = await db.rpc("pup_support_force_signout", {
        p_actor_player_uuid: actor.player.id,
        p_target_player_uuid: input.targetPlayerId
      });
      if (rpc.error) {
        const known = {SUPPORT_ACCESS_REQUIRED: 403, SYSTEM_ACCOUNT_PROTECTED: 403,
          CANNOT_FORCE_SIGN_OUT_STAFF: 403, TARGET_NOT_FOUND: 404};
        const code = Object.keys(known)
          .find(c => String(rpc.error.message || "").includes(c));
        throw new AdminError(code ? known[code] : 503,
          code || "SUPPORT_DATA_UNAVAILABLE");
      }
      const result = rpc.data;
      await auditSupport(db, actor, input.targetPlayerId,
        "WEB_SUPPORT_FORCE_SIGNOUT",
        {reason: input.reason, sessionsRevoked: result?.sessionsRevoked ?? null});
      return {signedOut: true, username: account.username,
        sessionsRevoked: result?.sessionsRevoked ?? null};
    }
    default:
      throw new AdminError(403, "SUPPORT_ACTION_NOT_ALLOWED");
  }
}

export async function supportHandler(req, res) {
  noStore(res);
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({error: "METHOD_NOT_ALLOWED"});
  }
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host ||
          new URL(origin).protocol !== "https:" && process.env.VERCEL === "1")
        throw new AdminError(403, "ORIGIN_NOT_ALLOWED");
    } catch { return res.status(403).json({error: "ORIGIN_NOT_ALLOWED"}); }
  }
  const length = Number(req.headers["content-length"] || 0);
  if (length > 8192) return res.status(413).json({error: "REQUEST_TOO_LARGE"});
  try {
    const db = dbClient();
    const actor = await authorizeSupport(req, db);
    await checkWebPupEye(db, actor.account.id, "admin", req.headers,
      {vercel: process.env.VERCEL === "1"});
    const result = await supportAction(db, actor, req.body || {});
    return res.status(200).json({ok: true, ...result});
  } catch (e) {
    const known = e instanceof AdminError || e instanceof WebPupEyeError;
    const status = known ? e.status : 503;
    if (!known) console.error("Web support request error; details withheld");
    return res.status(status).json({error: known ? e.code : "SUPPORT_UNAVAILABLE"});
  }
}

// Re-exported for tests / callers that need the admin gate distinction.
export {isStaff};
