import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  buildBanDiscordPayload,
  notifyBanEventBestEffort,
} from "../../api/_lib/banDiscordNotify.js";
import {
  buildBanEmbed,
  sendBanEventBestEffort,
} from "../supabase/functions/_shared/discord-ban-notify.ts";

const EVENT = {
  id: 42,
  ban_uuid: "ban-uuid",
  event_code: "TEMPORARY_GLOBAL_BAN_CREATED",
  detail: {},
  created_at: "2026-12-30T09:45:00.000Z",
  discord_delivery_status: "pending",
  discord_attempt_count: 0,
  discord_last_attempt_at: null,
  discord_last_error: null,
};
const BAN = {
  public_ban_id: "PGB-TEST-0001",
  kind: "temporary",
  reason_code: "WEB_ADMIN_SUSPENSION",
  public_reason: "Testing @everyone sanitize",
  expires_at: "2027-01-06T09:45:00.000Z",
};

// Minimal Supabase-client mock: from().select().eq().maybeSingle(),
// from().select().eq() (targets list), from().update().eq(), rpc().
function mockDb({ rpcResult, rpcError = null, rpcThrows = false } = {}) {
  const updates = [];
  const rpcCalls = [];
  const rows = {
    pupeye_ban_events: EVENT,
    pupeye_global_bans: BAN,
    pupeye_players: { username: "target_pup", player_id: "PUP-TARGET" },
  };
  const db = {
    from(table) {
      return {
        select() { return this; },
        eq() {
          if (table === "pupeye_ban_targets") {
            return Promise.resolve({
              data: [{ target_type: "PLAYER", player_uuid: "player-uuid" }],
              error: null,
            });
          }
          return this;
        },
        async maybeSingle() { return { data: rows[table] ?? null, error: null }; },
        async single() { return { data: rows[table] ?? null, error: null }; },
        update(values) {
          return {
            async eq(column, value) {
              updates.push({ table, values, column, value });
              return { data: null, error: null };
            },
          };
        },
      };
    },
    async rpc(fn, args) {
      rpcCalls.push({ fn, args });
      if (rpcThrows) throw new Error("rpc exploded");
      return { data: rpcResult, error: rpcError };
    },
  };
  return { db, updates, rpcCalls };
}

test("admin embed mirrors the Edge ban embed style, no email/IP", () => {
  const payload = buildBanDiscordPayload({
    eventCode: "TEMPORARY_GLOBAL_BAN_CREATED",
    banId: "PGB-TEST-0001",
    kind: "temporary",
    reason: "Testing @everyone sanitize",
    username: "target_pup",
    playerId: "PUP-TARGET",
    createdAt: "2026-12-30T09:45:00.000Z",
    expiresAt: "2027-01-06T09:45:00.000Z",
  });
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  const embed = payload.embeds[0];
  assert.equal(embed.title, "🟠 PupEye Temporary Global Ban");
  assert.equal(embed.color, 0xF57C00);
  assert.equal(embed.footer.text, "PupEye Global Enforcement");
  const fields = Object.fromEntries(embed.fields.map((f) => [f.name, f.value]));
  assert.equal(fields["Ban ID"], "PGB-TEST-0001");
  assert.equal(fields.Status, "Temporary Global Ban");
  assert.equal(fields.Reason, "Testing @ everyone sanitize");
  assert.equal(fields.Player, "target_pup");
  assert.equal(fields["Player ID"], "PUP-TARGET");
  assert.equal(fields.Scope, "Global — Android / Desktop / Web");
  assert.equal(fields.Expires, "2027-01-06T09:45:00.000Z");
  assert.doesNotMatch(JSON.stringify(payload), /contactEmail|ip_address|@everyone/);
});

test("Edge buildBanEmbed presentation is unchanged", () => {
  const payload = buildBanEmbed({
    eventCode: "GLOBAL_BAN_CREATED",
    banId: "PGB-TEST-0002",
    kind: "permanent",
    reasonCode: "WEB_ADMIN",
    username: "target_pup",
    playerId: "PUP-TARGET",
    createdAt: "2026-12-30T09:45:00.000Z",
    expiresAt: null,
  });
  assert.equal(payload.embeds[0].title, "🔴 PupEye Global Ban");
  const fields = Object.fromEntries(payload.embeds[0].fields.map((f) => [f.name, f.value]));
  assert.equal(fields.Expires, "Never");
});

test("admin notify queued marks sent with one attempt", async () => {
  const { db, updates, rpcCalls } = mockDb({ rpcResult: { queued: true, request_id: 7 } });
  const status = await notifyBanEventBestEffort(db, 42, { username: "target_pup" });
  assert.equal(status, "sent");
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].fn, "pup_notify_ban_discord");
  assert.equal(rpcCalls[0].args.p_payload.embeds[0].fields
    .find((f) => f.name === "Ban ID").value, "PGB-TEST-0001");
  assert.equal(updates.length, 1);
  assert.equal(updates[0].values.discord_delivery_status, "sent");
  assert.equal(updates[0].values.discord_attempt_count, 1);
  assert.ok(updates[0].values.discord_last_attempt_at);
  assert.equal(updates[0].values.discord_last_error, null);
});

test("admin notify NOT_SET leaves the event pending, no attempt", async () => {
  const { db, updates } = mockDb({
    rpcResult: { queued: false, reason: "PUPEYE_BAN_WEBHOOK_NOT_SET" },
  });
  const status = await notifyBanEventBestEffort(db, 42);
  assert.equal(status, "pending");
  assert.equal(updates.length, 0);
});

test("admin notify failure marks failed and never throws", async () => {
  const rpcFail = mockDb({ rpcResult: { queued: false, reason: "NOTIFY_FAILED" } });
  assert.equal(await notifyBanEventBestEffort(rpcFail.db, 42), "failed");
  assert.equal(rpcFail.updates[0].values.discord_delivery_status, "failed");
  assert.match(rpcFail.updates[0].values.discord_last_error, /NOTIFY_FAILED/);

  const rpcThrow = mockDb({ rpcThrows: true });
  assert.equal(await notifyBanEventBestEffort(rpcThrow.db, 42), "failed");
  assert.equal(rpcThrow.updates[0].values.discord_delivery_status, "failed");

  // No event id (unchanged unban) is a no-op, moderation still succeeds.
  assert.equal(await notifyBanEventBestEffort(rpcThrow.db, null), "skipped");
  assert.equal(await notifyBanEventBestEffort(rpcThrow.db, undefined), "skipped");
});

test("Edge notify posts via the Vault RPC with the same semantics", async () => {
  const sent = mockDb({ rpcResult: { queued: true, request_id: 9 } });
  await sendBanEventBestEffort(sent.db, 42);
  assert.equal(sent.rpcCalls[0].fn, "pup_notify_ban_discord");
  assert.equal(sent.updates[0].values.discord_delivery_status, "sent");
  assert.equal(sent.updates[0].values.discord_attempt_count, 1);

  const notSet = mockDb({
    rpcResult: { queued: false, reason: "PUPEYE_BAN_WEBHOOK_NOT_SET" },
  });
  await sendBanEventBestEffort(notSet.db, 42);
  assert.equal(notSet.updates.length, 0);

  const failed = mockDb({ rpcError: { message: "rpc unavailable" } });
  await sendBanEventBestEffort(failed.db, 42);
  assert.equal(failed.updates[0].values.discord_delivery_status, "failed");
  assert.match(failed.updates[0].values.discord_last_error, /rpc unavailable/);
});

test("no embedded webhook material remains; Vault name is the only source", async () => {
  const [edge, helper, admin, migration] = await Promise.all([
    readFile(new URL("../supabase/functions/_shared/discord-ban-notify.ts", import.meta.url), "utf8"),
    readFile(new URL("../../api/_lib/banDiscordNotify.js", import.meta.url), "utf8"),
    readFile(new URL("../../api/admin.js", import.meta.url), "utf8"),
    readFile(new URL(
      "../supabase/migrations/20261230094500_pupeye_ban_webhook_vault.sql",
      import.meta.url,
    ), "utf8"),
  ]);
  for (const source of [edge, helper, admin]) {
    assert.doesNotMatch(source, /EMBEDDED_WEBHOOK|decryptEmbeddedDiscordWebhook/);
    assert.doesNotMatch(source, /PUPPY_GLOBAL_BAN_DISCORD_WEBHOOK/);
    assert.doesNotMatch(source, /discord\.com\/api\/webhooks\/\d/);
  }
  assert.match(edge, /pup_notify_ban_discord/);
  assert.match(helper, /pup_notify_ban_discord/);
  assert.match(migration, /name = 'PUPEYE_BAN_WEBHOOK'/);
  assert.match(migration, /PUPEYE_BAN_WEBHOOK_NOT_SET/);
  assert.match(migration, /'eventId',v_created\.event_id/);
  assert.match(migration, /'eventId',v_revoked\.event_id/);
  assert.match(migration, /'eventId',revoked\.event_id/);
  // Admin ban/suspend, unban, and strict-lift all notify best-effort.
  assert.equal((admin.match(/notifyBanEventBestEffort\(db,/g) || []).length, 3);
});
