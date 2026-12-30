// Pure shaping / redaction / planning logic for Puppy Clicker privacy
// summary, data export, and staff-run erasure. No database access here:
// api/admin.js fetches rows scoped to the verified account and hands them
// to these functions, which is what makes the redaction unit-testable.
//
// Hard rules enforced by construction (allowlist mapping, never spread):
// - never parental_pin, realtime_topic, tokens, password/secret hashes
// - never IP addresses
// - never another player's identifiers (trade counterparties are redacted)

export const PRIVACY_POLICY_VERSION = 3;
export const EXPORT_LIST_CAP = 1000;
export const EXPORT_RATE_LIMIT = 3;
export const EXPORT_WINDOW_MS = 24 * 60 * 60 * 1000;

// pup_web_activity_events.event_code has a CHECK constraint (see
// 20261029191901_admin_standing_activity.sql) that does not include a
// privacy/export code, and this slice ships no migration. Export audit +
// rate limiting therefore use a server-sourced marker row that satisfies
// every existing constraint: event_code 'page_view' is allowed, source
// 'server' satisfies the trusted-success constraint, and the dedicated
// path distinguishes exports from real page views. If a migration later
// adds 'privacy_export' to the CHECK, switch this marker and the count
// query in api/admin.js together.
export const EXPORT_ACTIVITY_MARKER = Object.freeze({
  event_code: 'page_view',
  source: 'server',
  outcome: 'success',
  path: '/privacy/export',
});

export function exportRateLimitAllowed(count) {
  return Number.isInteger(count) && count >= 0 && count < EXPORT_RATE_LIMIT;
}

export function exportFilename(date = new Date()) {
  const day = date instanceof Date && Number.isFinite(date.getTime())
    ? date.toISOString().slice(0, 10)
    : String(date).slice(0, 10);
  return `puppy-clicker-data-export-${day}.json`;
}

const str = (value) => (typeof value === 'string' ? value : null);
const num = (value) => (Number.isFinite(value) ? value : null);
const bool = (value) => (typeof value === 'boolean' ? value : null);

// ---------------------------------------------------------------- summary

export const SUMMARY_CATEGORIES = Object.freeze([
  'gameSave', 'chatMessages', 'trades', 'gifts', 'sessions',
  'activity', 'devices', 'privacyRequests', 'notifications',
  'creatorSubmissions', 'kofiOrders',
]);

export function summarizeCategories(rows) {
  const byKey = new Map((rows || []).map((row) => [row?.key, row]));
  return SUMMARY_CATEGORIES.map((key) => {
    const row = byKey.get(key) || {};
    const count = Number.isInteger(row.count) && row.count > 0 ? row.count : 0;
    return { key, count, latestAt: count > 0 ? str(row.latestAt) : null };
  });
}

export function buildSummaryDocument({ generatedAt, account, leaderboard, categories } = {}) {
  return {
    generatedAt: str(generatedAt),
    account: {
      username: str(account?.username),
      displayName: str(account?.display_name),
      createdAt: str(account?.created_at),
      status: str(account?.status),
    },
    leaderboard: leaderboard ? {
      optedIn: bool(leaderboard.opted_in) ?? false,
      joinedAt: str(leaderboard.joined_at),
      updatedAt: str(leaderboard.updated_at),
    } : null,
    categories: summarizeCategories(categories),
  };
}

// ----------------------------------------------------------------- export

function capList(rows, mapRow) {
  const list = Array.isArray(rows) ? rows : [];
  return {
    items: list.slice(0, EXPORT_LIST_CAP).map(mapRow),
    truncated: list.length > EXPORT_LIST_CAP,
  };
}

// raw rows are snake_case database rows fetched for the verified account
// only. Every field below is allowlisted; anything not named here (pin,
// realtime topic, hashes, IPs, other players' ids) cannot leak through.
export function buildExportDocument(raw = {}) {
  const account = raw.account || {};
  const player = raw.player || null;
  const save = raw.gameSave || null;
  const preferences = raw.preferences || null;
  const leaderboard = raw.leaderboard || null;
  const ownAccountId = account.id ?? null;

  const chatMessages = capList(raw.chatMessages, (row) => ({
    body: str(row.body),
    state: str(row.state),
    createdAt: str(row.created_at),
    channelId: str(row.channel_id),
  }));
  const trades = capList(raw.trades, (row) => ({
    kind: str(row.kind),
    state: str(row.state),
    direction: ownAccountId && row.sender === ownAccountId ? 'sent' : 'received',
    // The counterparty is another player: never export their identifier.
    counterparty: 'another player',
    offered: Array.isArray(row.offered) ? row.offered : [],
    requested: Array.isArray(row.requested) ? row.requested : [],
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
    expiresAt: str(row.expires_at),
    completedAt: str(row.completed_at),
  }));
  const giftRequests = capList(raw.giftRequests, (row) => ({
    puppyId: str(row.puppy_id),
    note: str(row.note),
    status: str(row.status),
    createdAt: str(row.created_at),
    reviewedAt: str(row.reviewed_at),
    reviewNote: str(row.review_note),
  }));
  const privacyRequests = capList(raw.privacyRequests, (row) => ({
    type: str(row.type),
    state: str(row.state),
    requestNote: str(row.request_note),
    submittedAt: str(row.submitted_at),
    updatedAt: str(row.updated_at),
    deadlineAt: str(row.deadline_at),
    closedAt: str(row.closed_at),
    reviewNote: str(row.review_note),
  }));
  const sessions = capList(raw.sessions, (row) => ({
    startedAt: str(row.started_at),
    lastSeenAt: str(row.last_seen_at),
    endedAt: str(row.ended_at),
    userAgent: str(row.user_agent),
    path: str(row.path),
    // ip_address deliberately omitted.
  }));
  const activity = capList(raw.activity, (row) => ({
    eventCode: str(row.event_code),
    outcome: str(row.outcome),
    path: str(row.path),
    createdAt: str(row.created_at),
    // ip_address / login_hint deliberately omitted.
  }));
  const devices = capList(raw.devices, (row) => ({
    linkedAt: str(row.linked_at),
    lastSeenAt: str(row.last_seen_at),
    // installation_uuid deliberately omitted (device identifier).
  }));
  const notifications = capList(raw.notifications, (row) => ({
    kind: str(row.kind),
    title: str(row.title),
    body: str(row.body),
    createdAt: str(row.created_at),
    readAt: str(row.read_at),
    dismissedAt: str(row.dismissed_at),
    // detail jsonb omitted: it can reference other accounts/events.
  }));
  const kofiOrders = capList(raw.kofiOrders, (row) => ({
    transactionId: str(row.kofi_transaction_id),
    type: str(row.type),
    amount: row.amount == null ? null : String(row.amount),
    currency: str(row.currency),
    status: str(row.status),
    pendingReason: str(row.pending_reason),
    puppyId: str(row.puppy_id),
    productKeys: Array.isArray(row.product_keys) ? row.product_keys : [],
    grantSummary: row.grant_summary ?? null,
    createdAt: str(row.created_at),
    grantedAt: str(row.granted_at),
    revokedAt: str(row.revoked_at),
    // buyer name/email/message and the verification token deliberately omitted.
  }));
  const creatorSubmissions = capList(raw.creatorSubmissions, (row) => ({
    name: str(row.name),
    description: str(row.description),
    generation: str(row.generation),
    status: str(row.status),
    createdAt: str(row.created_at),
    reviewedAt: str(row.reviewed_at),
    reviewNote: str(row.review_note),
    publishedPuppyId: str(row.published_puppy_id),
    // content_hash / discord_message_id deliberately omitted.
  }));

  return {
    exportedAt: str(raw.exportedAt),
    policyVersion: PRIVACY_POLICY_VERSION,
    account: {
      username: str(account.username),
      displayName: str(account.display_name),
      contactEmail: str(account.contact_email),
      status: str(account.status),
      originPlatform: str(account.origin_platform),
      profileAvatarUrl: str(account.profile_avatar_url),
      createdAt: str(account.created_at),
      updatedAt: str(account.updated_at),
    },
    player: player ? {
      friendCode: str(player.friend_code),
      discordUserId: str(player.discord_user_id) ?? str(account.discord_user_id),
      discordUsername: str(player.discord_username),
      discordGlobalName: str(player.discord_global_name),
    } : null,
    gameSave: save ? {
      revision: num(save.revision),
      generation: num(save.generation),
      saveSchema: num(save.save_schema),
      originPlatform: str(save.origin_platform),
      updatedAt: str(save.updated_at),
      saveData: save.save_data ?? null,
      // payload_hash_sha256 deliberately omitted.
    } : null,
    preferences: preferences ? {
      preferences: preferences.preferences ?? {},
      updatedAt: str(preferences.updated_at),
    } : null,
    leaderboard: leaderboard ? {
      optedIn: bool(leaderboard.opted_in) ?? false,
      excluded: bool(leaderboard.excluded) ?? false,
      joinedAt: str(leaderboard.joined_at),
      updatedAt: str(leaderboard.updated_at),
    } : null,
    chatMessages: chatMessages.items,
    trades: trades.items,
    giftRequests: giftRequests.items,
    privacyRequests: privacyRequests.items,
    sessions: sessions.items,
    activity: activity.items,
    devices: devices.items,
    notifications: notifications.items,
    creatorSubmissions: creatorSubmissions.items,
    kofiOrders: kofiOrders.items,
    consents: {
      termsVersion: num(account.terms_version),
      privacyVersion: num(account.privacy_version),
      termsAcceptedAt: str(account.terms_accepted_at),
      privacyAcceptedAt: str(account.privacy_accepted_at),
      leaderboardJoinedAt: leaderboard ? str(leaderboard.joined_at) : null,
    },
    truncation: {
      cap: EXPORT_LIST_CAP,
      chatMessages: chatMessages.truncated,
      trades: trades.truncated,
      giftRequests: giftRequests.truncated,
      privacyRequests: privacyRequests.truncated,
      sessions: sessions.truncated,
      activity: activity.truncated,
      devices: devices.truncated,
      notifications: notifications.truncated,
      creatorSubmissions: creatorSubmissions.truncated,
      kofiOrders: kofiOrders.truncated,
    },
  };
}

// ---------------------------------------------------------------- erasure

// Records kept after erasure, with the reason staff can quote. These are
// never deleted by the cascade; several are keyed by identifiers that
// survive account deletion (ban targets, audit actor/target, tombstone).
export const RETAINED_CATEGORIES = Object.freeze([
  {
    key: 'banAndSafetyRecords',
    label: 'Ban and safety records',
    reason: 'Global/web ban records and their targets are retained to enforce sanctions and prevent ban evasion.',
  },
  {
    key: 'adminAuditActions',
    label: 'Admin audit actions',
    reason: 'Staff audit history is retained for accountability; it is not deleted with the account.',
  },
  {
    key: 'erasureReceipt',
    label: 'Erasure request receipt',
    reason: 'The erase request itself is kept, anonymized (note scrubbed, account/auth links cleared), as proof the request was handled.',
  },
  {
    key: 'kofiTransactionRecords',
    label: 'Ko-fi transaction records (anonymized)',
    reason: 'Ko-fi purchase records are kept anonymized (account, buyer and message links cleared) for payment, refund and chargeback records. Paid bound items are deleted with the account and erasing does not refund them.',
  },
  {
    key: 'retiredIdentifiers',
    label: 'Retired username / friend code',
    reason: 'The retired player id and friend code tombstone is retained so the identifiers cannot be re-registered or impersonated.',
  },
]);

// Ordered, fail-closed cascade plan. Order is FK-driven:
// - chat messages first (author FK is RESTRICT, reports reference messages)
// - scrub steps null out references from other players' rows before the
//   account/player rows they point at disappear
// - account before player before auth user, auth user always last
// optional steps are tables whose public view may lack a DELETE grant or
// may not be exposed via PostgREST; their rows are removed by FK cascade
// when the account/auth user is deleted, so a permission/missing-table
// error there is recorded as skipped instead of aborting the erasure.
// Any other error on any step aborts the erasure (fail-closed).
export const ERASURE_STEPS = Object.freeze([
  { key: 'chatMessages', label: 'Chat messages', action: 'delete' },
  { key: 'chatModerationScrub', label: 'Chat moderation references', action: 'scrub' },
  { key: 'socialModerationActions', label: 'Chat moderation actions', action: 'delete' },
  { key: 'socialReports', label: 'Chat reports filed', action: 'delete' },
  { key: 'socialReportResolutions', label: 'Chat report resolution references', action: 'scrub' },
  { key: 'socialBlocks', label: 'Chat blocks', action: 'delete' },
  { key: 'socialMemberships', label: 'Chat server memberships', action: 'delete' },
  { key: 'socialMutes', label: 'Chat mutes', action: 'delete' },
  { key: 'socialMutesIssued', label: 'Chat mutes issued', action: 'delete' },
  { key: 'socialRules', label: 'Chat rules acceptance', action: 'delete' },
  { key: 'exchangeOffers', label: 'Trade offers', action: 'delete' },
  { key: 'exchangeConnections', label: 'Trade connections', action: 'delete' },
  { key: 'giftRequests', label: 'Gift requests', action: 'delete' },
  { key: 'giftReviewScrub', label: 'Gift review references', action: 'scrub' },
  { key: 'notifications', label: 'Notifications', action: 'delete' },
  { key: 'notificationAuthorshipScrub', label: 'Notification authorship references', action: 'scrub' },
  { key: 'creatorSubmissions', label: 'Creator submissions', action: 'delete' },
  { key: 'kofiPurchases', label: 'Ko-fi bound items and purchase links (paid items are lost, not refunded)', action: 'scrub' },
  { key: 'registrationSources', label: 'Registration source', action: 'delete', optional: true },
  { key: 'registrationInvitesScrub', label: 'Registration invite references', action: 'scrub', optional: true },
  { key: 'altReviewCaseAccounts', label: 'Alt-review case links', action: 'delete' },
  { key: 'preferences', label: 'Synced preferences', action: 'delete' },
  { key: 'leaderboard', label: 'Leaderboard participation', action: 'delete', optional: true },
  { key: 'devices', label: 'Linked devices', action: 'delete' },
  { key: 'webSessions', label: 'Web sessions', action: 'delete' },
  { key: 'webActivity', label: 'Web activity events', action: 'delete' },
  { key: 'networkChecks', label: 'Network checks', action: 'delete', optional: true },
  { key: 'accountSaves', label: 'Cloud game save', action: 'delete' },
  { key: 'legacyWebSaves', label: 'Legacy web save', action: 'delete', optional: true },
  { key: 'accountMigrationsScrub', label: 'Account migration snapshots', action: 'scrub' },
  { key: 'credentialLinks', label: 'Credential links', action: 'delete' },
  { key: 'webAuthLinks', label: 'Web auth links', action: 'delete' },
  { key: 'betaLinks', label: 'Beta account links', action: 'delete' },
  { key: 'betaCredentialScrub', label: 'Beta credential references', action: 'scrub', optional: true },
  { key: 'pupeyeTransactions', label: 'PupEye transactions', action: 'delete' },
  { key: 'pupeyeEvents', label: 'PupEye events', action: 'delete' },
  { key: 'pupeyeSessions', label: 'PupEye sessions', action: 'delete' },
  { key: 'pupeyeIdentityLinks', label: 'PupEye identity links', action: 'delete' },
  { key: 'pupeyeDeviceMigrations', label: 'PupEye device migrations', action: 'delete' },
  { key: 'pupeyeSaveAttestations', label: 'PupEye save attestations', action: 'delete' },
  { key: 'pupeyeSaveHeads', label: 'PupEye save heads', action: 'delete', optional: true },
  { key: 'activeInstallationScrub', label: 'Active installation reference', action: 'scrub' },
  // Installations referenced by retained ban targets are kept (deleting
  // one would cascade-delete the ban target); see api/admin.js.
  { key: 'pupeyeInstallations', label: 'PupEye installations', action: 'delete' },
  { key: 'account', label: 'Pup Account', action: 'delete' },
  { key: 'player', label: 'PupEye player', action: 'delete' },
  { key: 'authUser', label: 'Sign-in (auth) user', action: 'delete' },
].map((step) => Object.freeze(step)));

export function validateErasureConfirmation(input, username) {
  const confirmation = typeof input?.confirmation === 'string' ? input.confirmation : '';
  const reason = typeof input?.reason === 'string' ? input.reason.trim() : '';
  if (!username || confirmation !== username) {
    throw Error('PRIVACY_ERASURE_CONFIRMATION_MISMATCH');
  }
  if (reason.length < 5 || reason.length > 500) {
    throw Error('PRIVACY_ERASURE_REASON_REQUIRED');
  }
  return { confirmation, reason };
}

// Preview rows for staff: every cascade step with its live count, then
// the retained categories with reasons. counts is {stepKey: number}.
export function erasurePreviewCategories(counts = {}) {
  const steps = ERASURE_STEPS.map((step) => ({
    key: step.key,
    label: step.label,
    action: step.action,
    count: Number.isInteger(counts[step.key]) && counts[step.key] > 0 ? counts[step.key] : 0,
    reason: step.action === 'scrub'
      ? 'References on other records are cleared; those records stay.'
      : 'Deleted as part of erasure.',
  }));
  const retained = RETAINED_CATEGORIES.map((category) => ({
    key: category.key,
    label: category.label,
    action: 'retain',
    count: Number.isInteger(counts[category.key]) && counts[category.key] > 0
      ? counts[category.key] : null,
    reason: category.reason,
  }));
  return [...steps, ...retained];
}
