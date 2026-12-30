// PupEye ban/suspension Discord notifications for the web Admin API.
//
// The webhook URL lives only in Supabase Vault (PUPEYE_BAN_WEBHOOK).
// This helper builds the same embed style as the Edge Functions'
// _shared/discord-ban-notify.ts, posts it through the
// pup_notify_ban_discord RPC (the only Vault reader), and records the
// delivery outcome on pupeye_ban_events. It never throws: a committed
// moderation action must not fail because Discord notification did.
// No contact email or IP ever goes in the embed.

const PRESENTATION = {
  GLOBAL_BAN_CREATED: {
    title: "🔴 PupEye Global Ban",
    description: "A permanent Puppy Clicker global enforcement action was issued.",
    color: 0xD32F2F,
  },
  TEMPORARY_GLOBAL_BAN_CREATED: {
    title: "🟠 PupEye Temporary Global Ban",
    description: "A temporary Puppy Clicker global enforcement action was issued.",
    color: 0xF57C00,
  },
  GLOBAL_BAN_REVOKED: {
    title: "✅ PupEye Ban Revoked",
    description: "An authorized Support action revoked a global ban.",
    color: 0x2E7D32,
  },
};

function sanitize(value, max = 1000) {
  return String(value)
    .replaceAll("@everyone", "@ everyone")
    .replaceAll("@here", "@ here")
    .trim()
    .slice(0, max);
}

function friendlyKind(kind) {
  if (kind === "temporary") return "Temporary Global Ban";
  if (kind === "permanent") return "Permanent Global Ban";
  return kind || null;
}

export function buildBanDiscordPayload(summary) {
  const presentation = PRESENTATION[summary.eventCode] || {
    title: "🛡️ PupEye Global Enforcement",
    description: "A Puppy Clicker enforcement event was recorded.",
    color: 0x455A64,
  };
  const fields = [];
  const push = (name, value, inline) => {
    if (typeof value !== "string" || !value.trim()) return;
    fields.push({ name, value: sanitize(value), inline });
  };
  push("Ban ID", summary.banId, true);
  push("Status", friendlyKind(summary.kind), true);
  push("Reason", summary.reason, true);
  push("Player", summary.username, true);
  push("Player ID", summary.playerId, false);
  push("Scope", summary.banId ? "Global — Android / Desktop / Web" : "PupEye moderation", false);
  push("Expires", summary.expiresAt || (summary.kind === "permanent" ? "Never" : null), false);
  const created = Date.parse(summary.createdAt || "");
  return {
    allowed_mentions: { parse: [] },
    embeds: [{
      title: presentation.title,
      description: presentation.description,
      color: presentation.color,
      fields,
      footer: { text: "PupEye Global Enforcement" },
      timestamp: Number.isFinite(created) ? new Date(created).toISOString() : new Date().toISOString(),
    }],
  };
}

async function loadSummary(db, event, overrides) {
  let ban = null;
  let targets = [];
  if (event.ban_uuid) {
    const banResult = await db.from("pupeye_global_bans")
      .select("public_ban_id,kind,reason_code,public_reason,expires_at")
      .eq("id", event.ban_uuid)
      .maybeSingle();
    if (!banResult.error) ban = banResult.data;
    const targetResult = await db.from("pupeye_ban_targets")
      .select("target_type,player_uuid")
      .eq("ban_uuid", event.ban_uuid);
    if (!targetResult.error) targets = targetResult.data || [];
  }
  const detail = event.detail && typeof event.detail === "object" ? event.detail : {};
  let player = null;
  const playerUuid = targets.find((target) => target.player_uuid)?.player_uuid || null;
  if (playerUuid && !overrides.username) {
    const result = await db.from("pupeye_players")
      .select("username,player_id")
      .eq("id", playerUuid)
      .maybeSingle();
    if (!result.error) player = result.data;
  }
  const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : null);
  return {
    eventCode: String(event.event_code || "GLOBAL_ENFORCEMENT"),
    banId: ban?.public_ban_id || text(detail.publicBanId),
    kind: ban?.kind || text(detail.kind),
    reason: text(ban?.public_reason) || text(ban?.reason_code) || text(detail.reasonCode),
    username: text(overrides.username) || text(player?.username) || text(detail.username),
    playerId: text(overrides.playerId) || text(player?.player_id) || text(detail.playerId),
    createdAt: String(event.created_at || new Date().toISOString()),
    expiresAt: ban?.expires_at || text(detail.expiresAt),
  };
}

async function markDelivery(db, event, status, errorMessage) {
  try {
    const { error } = await db.from("pupeye_ban_events")
      .update({
        discord_delivery_status: status,
        discord_attempt_count: Number(event.discord_attempt_count || 0) + 1,
        discord_last_attempt_at: new Date().toISOString(),
        discord_last_error: errorMessage,
      })
      .eq("id", event.id);
    if (error) console.error("[PupEye] DISCORD_DELIVERY_AUDIT_FAILED", error.message || error);
  } catch (error) {
    console.error("[PupEye] DISCORD_DELIVERY_AUDIT_FAILED", error?.message || error);
  }
}

// Returns "sent" | "failed" | "pending" (Vault secret not set yet; the
// event is left untouched so it can backfill after rotation) |
// "skipped" (no event). Never throws.
export async function notifyBanEventBestEffort(db, eventId, overrides = {}) {
  if (!eventId) return "skipped";
  let event = null;
  try {
    const result = await db.from("pupeye_ban_events")
      .select("*")
      .eq("id", eventId)
      .maybeSingle();
    if (result.error || !result.data) return "skipped";
    event = result.data;
    const summary = await loadSummary(db, event, overrides || {});
    const { data, error } = await db.rpc("pup_notify_ban_discord", {
      p_payload: buildBanDiscordPayload(summary),
    });
    if (error) throw new Error(error.message || "Discord notify RPC failed");
    if (data?.queued === true) {
      await markDelivery(db, event, "sent", null);
      return "sent";
    }
    if (data?.reason === "PUPEYE_BAN_WEBHOOK_NOT_SET") return "pending";
    throw new Error(`Discord notify failed: ${data?.reason || "unknown"}`);
  } catch (error) {
    if (event) {
      await markDelivery(
        db,
        event,
        "failed",
        error instanceof Error ? error.message.slice(0, 300) : "Discord delivery failed",
      );
    }
    return "failed";
  }
}
