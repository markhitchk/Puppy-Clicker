import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ERASURE_STEPS,EXPORT_ACTIVITY_MARKER,EXPORT_LIST_CAP,RETAINED_CATEGORIES,
  buildExportDocument,buildSummaryDocument,erasurePreviewCategories,
  exportFilename,exportRateLimitAllowed,validateErasureConfirmation
} from '../../api/_lib/privacyData.js';

const OWN_ACCOUNT = '11111111-1111-4111-8111-111111111111';
const OTHER_ACCOUNT = '22222222-2222-4222-8222-222222222222';

function rawExport(overrides = {}) {
  return {
    exportedAt: '2026-12-28T18:00:00.000Z',
    account: {
      id: OWN_ACCOUNT, player_uuid: 'player-uuid', username: 'pupfan',
      display_name: 'Pup Fan', contact_email: 'fan@example.com',
      status: 'active', origin_platform: 'web',
      profile_avatar_url: 'https://example.com/a.png',
      created_at: '2026-01-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
      discord_user_id: '123456789012345678',
      terms_version: 3, privacy_version: 3,
      terms_accepted_at: '2026-01-01T00:00:00Z',
      privacy_accepted_at: '2026-01-01T00:00:00Z',
      // Must never survive shaping, even if a caller selects them.
      parental_pin: '9876', parental_settings: { lockCasino: true },
      realtime_topic: 'secret-topic', avatar_hash: 'hash-value'
    },
    player: {
      friend_code: 'PUP-AAAA-BBBB', discord_user_id: '123456789012345678',
      discord_username: 'pupfan_discord', discord_global_name: 'Pup Fan',
      discord_email: 'discord@example.com'
    },
    gameSave: {
      revision: 42, generation: 7, save_schema: 2, origin_platform: 'web',
      updated_at: '2026-12-27T00:00:00Z', save_data: { treats: 100 },
      payload_hash_sha256: 'deadbeef'
    },
    preferences: { preferences: { theme: 'dark' }, updated_at: '2026-12-20T00:00:00Z' },
    leaderboard: { opted_in: true, excluded: false, joined_at: '2026-02-01T00:00:00Z', updated_at: '2026-02-02T00:00:00Z' },
    chatMessages: [{ body: 'hello pups', state: 'published', created_at: '2026-12-01T00:00:00Z', channel_id: 'chan-1', account_uuid: OWN_ACCOUNT }],
    trades: [
      { sender: OWN_ACCOUNT, recipient: OTHER_ACCOUNT, kind: 'trade', offered: ['pup_a'], requested: [], state: 'completed', created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-02T00:00:00Z', expires_at: null, completed_at: '2026-12-02T00:00:00Z' },
      { sender: OTHER_ACCOUNT, recipient: OWN_ACCOUNT, kind: 'gift', offered: [], requested: ['pup_b'], state: 'pending', created_at: '2026-12-03T00:00:00Z', updated_at: '2026-12-03T00:00:00Z', expires_at: null, completed_at: null }
    ],
    giftRequests: [{ puppy_id: 'pup_a', note: 'please', status: 'approved', created_at: '2026-12-01T00:00:00Z', reviewed_at: '2026-12-02T00:00:00Z', review_note: 'ok', reviewed_by_player_uuid: OTHER_ACCOUNT }],
    privacyRequests: [{ type: 'export', state: 'received', request_note: '', submitted_at: '2026-12-28T00:00:00Z', updated_at: '2026-12-28T00:00:00Z', deadline_at: '2027-01-28T00:00:00Z', closed_at: null, review_note: null, account_uuid: OWN_ACCOUNT, auth_user_id: 'auth-uuid' }],
    sessions: [{ started_at: '2026-12-27T00:00:00Z', last_seen_at: '2026-12-27T01:00:00Z', ended_at: null, user_agent: 'TestBrowser', path: '/play', ip_address: '203.0.113.9', browser_session_id: 'session-uuid' }],
    activity: [{ event_code: 'login_success', outcome: 'success', path: '/play', created_at: '2026-12-27T00:00:00Z', ip_address: '203.0.113.9', login_hint: 'pupfan' }],
    devices: [{ linked_at: '2026-01-02T00:00:00Z', last_seen_at: '2026-12-27T00:00:00Z', installation_uuid: 'install-uuid' }],
    notifications: [{ kind: 'gift', title: 'Gift', body: 'You got a gift', created_at: '2026-12-01T00:00:00Z', read_at: null, dismissed_at: null, detail: { sender: OTHER_ACCOUNT } }],
    creatorSubmissions: [{ name: 'My Pup', description: 'cute', generation: 'v2', status: 'pending', created_at: '2026-12-01T00:00:00Z', reviewed_at: null, review_note: null, published_puppy_id: null, content_hash: 'abc123', discord_message_id: '999' }],
    ...overrides
  };
}

test('export redacts pin, topic, hashes, IPs, and other players', () => {
  const document = buildExportDocument(rawExport());
  const serialized = JSON.stringify(document);
  for (const forbidden of [
    '9876', 'secret-topic', 'hash-value', 'deadbeef', '203.0.113.9',
    OTHER_ACCOUNT, 'install-uuid', 'session-uuid', 'auth-uuid',
    'discord@example.com', 'abc123', 'parental', 'realtime', 'ip_address'
  ]) {
    assert.ok(!serialized.includes(forbidden), `export leaked ${forbidden}`);
  }
  assert.equal(document.policyVersion, 3);
  assert.equal(document.account.username, 'pupfan');
  assert.equal(document.player.friendCode, 'PUP-AAAA-BBBB');
  assert.equal(document.gameSave.saveData.treats, 100);
  assert.deepEqual(document.trades.map((t) => [t.direction, t.counterparty]), [
    ['sent', 'another player'], ['received', 'another player']
  ]);
  assert.equal(document.consents.termsVersion, 3);
  assert.equal(document.consents.leaderboardJoinedAt, '2026-02-01T00:00:00Z');
  assert.equal(document.truncation.cap, EXPORT_LIST_CAP);
  assert.equal(document.truncation.chatMessages, false);
});

test('export caps lists and flags truncation', () => {
  const many = Array.from({ length: EXPORT_LIST_CAP + 5 }, (_, i) => ({
    body: `msg ${i}`, state: 'published',
    created_at: '2026-12-01T00:00:00Z', channel_id: 'chan-1'
  }));
  const document = buildExportDocument(rawExport({ chatMessages: many }));
  assert.equal(document.chatMessages.length, EXPORT_LIST_CAP);
  assert.equal(document.truncation.chatMessages, true);
  assert.equal(document.truncation.trades, false);
});

test('export handles missing optional sections', () => {
  const document = buildExportDocument({ account: { username: 'solo' } });
  assert.equal(document.player, null);
  assert.equal(document.gameSave, null);
  assert.equal(document.preferences, null);
  assert.equal(document.leaderboard, null);
  assert.deepEqual(document.chatMessages, []);
  assert.equal(document.consents.leaderboardJoinedAt, null);
});

test('summary shaping orders categories and nulls empty latestAt', () => {
  const summary = buildSummaryDocument({
    generatedAt: '2026-12-28T18:00:00.000Z',
    account: { username: 'pupfan', display_name: 'Pup Fan', created_at: '2026-01-01T00:00:00Z', status: 'active', parental_pin: '9876' },
    leaderboard: null,
    categories: [
      { key: 'trades', count: 3, latestAt: '2026-12-02T00:00:00Z' },
      { key: 'gameSave', count: 1, latestAt: '2026-12-27T00:00:00Z' },
      { key: 'sessions', count: 0, latestAt: '2026-12-27T00:00:00Z' },
      { key: 'bogus', count: 99, latestAt: '2026-12-27T00:00:00Z' }
    ]
  });
  assert.equal(summary.leaderboard, null);
  assert.deepEqual(summary.categories.map((c) => c.key), [
    'gameSave', 'chatMessages', 'trades', 'gifts', 'sessions',
    'activity', 'devices', 'privacyRequests', 'notifications',
    'creatorSubmissions', 'kofiOrders'
  ]);
  assert.deepEqual(summary.categories[0], { key: 'gameSave', count: 1, latestAt: '2026-12-27T00:00:00Z' });
  assert.deepEqual(summary.categories[4], { key: 'sessions', count: 0, latestAt: null });
  assert.ok(!JSON.stringify(summary).includes('9876'));
});

test('export rate limit allows three per window', () => {
  assert.equal(exportRateLimitAllowed(0), true);
  assert.equal(exportRateLimitAllowed(2), true);
  assert.equal(exportRateLimitAllowed(3), false);
  assert.equal(exportRateLimitAllowed(-1), false);
  assert.equal(exportRateLimitAllowed(null), false);
  // Marker must satisfy the live event_code CHECK constraint.
  assert.ok(['page_view', 'session_end', 'logout', 'client_error', 'auth_error',
    'login_success', 'login_failed', 'register_success', 'register_failed',
    'discord_authorized', 'discord_registration_required', 'service_error']
    .includes(EXPORT_ACTIVITY_MARKER.event_code));
  assert.equal(exportFilename(new Date('2026-12-28T18:00:00Z')),
    'puppy-clicker-data-export-2026-12-28.json');
});

test('erasure confirmation must exactly equal the username', () => {
  assert.deepEqual(
    validateErasureConfirmation({ confirmation: 'pupfan', reason: '  GDPR erase request  ' }, 'pupfan'),
    { confirmation: 'pupfan', reason: 'GDPR erase request' });
  assert.throws(
    () => validateErasureConfirmation({ confirmation: 'Pupfan', reason: 'valid reason' }, 'pupfan'),
    /PRIVACY_ERASURE_CONFIRMATION_MISMATCH/);
  assert.throws(
    () => validateErasureConfirmation({ confirmation: ' pupfan', reason: 'valid reason' }, 'pupfan'),
    /PRIVACY_ERASURE_CONFIRMATION_MISMATCH/);
  assert.throws(
    () => validateErasureConfirmation({ confirmation: 'pupfan', reason: 'no' }, 'pupfan'),
    /PRIVACY_ERASURE_REASON_REQUIRED/);
  assert.throws(
    () => validateErasureConfirmation({ confirmation: 'pupfan', reason: 'x'.repeat(501) }, 'pupfan'),
    /PRIVACY_ERASURE_REASON_REQUIRED/);
  assert.throws(
    () => validateErasureConfirmation({ confirmation: '', reason: 'valid reason' }, null),
    /PRIVACY_ERASURE_CONFIRMATION_MISMATCH/);
});

test('erasure plan order is FK-safe with auth user last', () => {
  const keys = ERASURE_STEPS.map((step) => step.key);
  const at = (key) => keys.indexOf(key);
  assert.equal(keys[0], 'chatMessages');
  assert.ok(at('chatMessages') < at('socialReports'));
  assert.ok(at('exchangeOffers') < at('account'));
  assert.ok(at('accountSaves') < at('account'));
  assert.ok(at('credentialLinks') < at('account'));
  assert.ok(at('pupeyeInstallations') < at('player'));
  assert.ok(at('account') < at('player'));
  assert.ok(at('player') < at('authUser'));
  assert.equal(keys[keys.length - 1], 'authUser');
  assert.equal(new Set(keys).size, keys.length);
});

test('preview categories include retained records with reasons', () => {
  const categories = erasurePreviewCategories({
    chatMessages: 12, account: 1, banAndSafetyRecords: 2, adminAuditActions: 5
  });
  const byKey = new Map(categories.map((c) => [c.key, c]));
  assert.equal(byKey.get('chatMessages').count, 12);
  assert.equal(byKey.get('chatMessages').action, 'delete');
  assert.equal(byKey.get('chatModerationScrub').action, 'scrub');
  for (const retained of RETAINED_CATEGORIES) {
    const row = byKey.get(retained.key);
    assert.ok(row, `missing retained category ${retained.key}`);
    assert.equal(row.action, 'retain');
    assert.ok(row.reason.length > 20);
  }
  assert.equal(byKey.get('banAndSafetyRecords').count, 2);
  assert.equal(byKey.get('erasureReceipt').count, null);
});
