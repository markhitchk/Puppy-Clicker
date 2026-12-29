// PupEye alt-account review detector (pure, no I/O).
//
// Grouping only ever creates a human-review case. A shared IP address —
// especially a school or household network — is weak evidence and is never
// treated as proof that accounts belong to one player. Nothing in this
// module bans, deletes, or messages anyone; Mark approves every notice.

export const ALT_REVIEW_STATUSES = [
  "pending_approval",
  "approved",
  "closed_separate_users",
  "closed_alt_removed",
  "dismissed",
];

const TEST_USERNAME = /^(test|puptest\d*|test[_-].*)$/i;
const STAFF_ROLES = new Set(["SUPPORT", "ADMIN", "DEVELOPER"]);

export function isAltReviewExcluded(account) {
  if (!account || !account.id) return true;
  if (account.status && account.status !== "active") return true;
  if (account.isProtected === true || account.is_protected === true) return true;
  if (STAFF_ROLES.has(String(account.role || "").toUpperCase())) return true;
  if (TEST_USERNAME.test(String(account.username || ""))) return true;
  return false;
}

const norm = (value) => {
  const text = String(value ?? "").trim().toLowerCase();
  return text || null;
};
const uniq = (values) => [...new Set((values || []).map(norm).filter(Boolean))];

// Coarse network bucket: IPv4 /24, IPv6 /64. Two different addresses in the
// same bucket on the same browser type, active at the same time, look like
// one school/household network rather than one device.
export function networkBucket(ip) {
  const text = norm(ip);
  if (!text) return null;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(text)) return text.split(".").slice(0, 3).join(".") + ".0/24";
  if (text.includes(":")) return text.split(":").slice(0, 4).join(":") + "::/64";
  return null;
}

function uaFamily(userAgent) {
  const text = String(userAgent || "");
  const os = /Macintosh|Mac OS/.test(text) ? "mac" : /Windows/.test(text) ? "windows"
    : /Android/.test(text) ? "android" : /iPhone|iPad/.test(text) ? "ios" : /Linux/.test(text) ? "linux" : "other";
  const browser = /Edg\//.test(text) ? "edge" : /OPR\//.test(text) ? "opera"
    : /Chrome\//.test(text) ? "chrome" : /Firefox\//.test(text) ? "firefox"
    : /Safari\//.test(text) ? "safari" : "other";
  return os + "/" + browser;
}

const SIGNAL_SCORES = {
  shared_contact_email: 50,
  shared_discord: 50,
  shared_browser_session: 45,
  shared_installation: 45,
  shared_registration_ip: 25,
  shared_network: 20,
  shared_ip: 15,
  close_creation: 5,
};

function prepare(account) {
  return {
    ...account,
    contactEmail: norm(account.contactEmail),
    discordUserId: norm(account.discordUserId),
    registrationIps: uniq(account.registrationIps),
    ips: uniq([...(account.ips || []), ...(account.registrationIps || [])]),
    browserSessionIds: uniq(account.browserSessionIds),
    installationIds: uniq(account.installationIds),
    userAgents: account.userAgents || [],
    createdMs: Date.parse(account.createdAt) || null,
    activeWindows: (account.activeWindows || [])
      .map((w) => [Date.parse(w?.[0]), Date.parse(w?.[1] ?? w?.[0])])
      .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)),
  };
}

function overlaps(a, b, padMs) {
  return a.activeWindows.some(([a0, a1]) =>
    b.activeWindows.some(([b0, b1]) => a0 - padMs <= b1 && b0 - padMs <= a1));
}

function pairSignals(a, b) {
  const signals = [];
  const shared = (xs, ys) => xs.filter((x) => ys.includes(x));
  if (a.contactEmail && a.contactEmail === b.contactEmail) signals.push("shared_contact_email");
  if (a.discordUserId && a.discordUserId === b.discordUserId) signals.push("shared_discord");
  if (shared(a.browserSessionIds, b.browserSessionIds).length) signals.push("shared_browser_session");
  if (shared(a.installationIds, b.installationIds).length) signals.push("shared_installation");
  if (shared(a.registrationIps, b.registrationIps).length) signals.push("shared_registration_ip");
  else if (shared(a.ips, b.ips).length) signals.push("shared_ip");
  if (!signals.includes("shared_registration_ip") && !signals.includes("shared_ip")) {
    const aBuckets = uniq(a.ips.map(networkBucket));
    const bBuckets = uniq(b.ips.map(networkBucket));
    const sameBucket = shared(aBuckets, bBuckets).length > 0;
    const sameUa = a.userAgents.some((ua) => b.userAgents.some((ub) => uaFamily(ua) === uaFamily(ub)));
    // Registration/activity overlap: one account was active around the time
    // the other registered (the school-network pattern).
    const nearRegistration =
      (a.createdMs && b.activeWindows.some(([s, e]) => a.createdMs >= s - 600000 && a.createdMs <= e + 600000)) ||
      (b.createdMs && a.activeWindows.some(([s, e]) => b.createdMs >= s - 600000 && b.createdMs <= e + 600000)) ||
      overlaps(a, b, 600000);
    if (sameBucket && sameUa && nearRegistration) signals.push("shared_network");
  }
  if (signals.length && a.createdMs && b.createdMs &&
      Math.abs(a.createdMs - b.createdMs) <= 7 * 86400000) signals.push("close_creation");
  return signals;
}

// accounts: normalized rows (see prepare). existingCases: [{status,accountIds}]
// Whitelisted (closed_separate_users) groups are never re-flagged while the
// detected group is a subset of the whitelisted one.
export function detectAltReviewCases(accounts, existingCases = []) {
  const eligible = (accounts || []).filter((a) => !isAltReviewExcluded(a)).map(prepare);
  const parent = new Map(eligible.map((a) => [a.id, a.id]));
  const find = (id) => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root);
    while (parent.get(id) !== root) { const next = parent.get(id); parent.set(id, root); id = next; }
    return root;
  };
  const edges = [];
  for (let i = 0; i < eligible.length; i++) {
    for (let j = i + 1; j < eligible.length; j++) {
      const signals = pairSignals(eligible[i], eligible[j]);
      const score = signals.reduce((sum, s) => sum + SIGNAL_SCORES[s], 0);
      if (!signals.length || score < 15) continue;
      edges.push({ a: eligible[i].id, b: eligible[j].id, signals, score });
      parent.set(find(eligible[i].id), find(eligible[j].id));
    }
  }
  const groups = new Map();
  for (const account of eligible) {
    const root = find(account.id);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(account);
  }
  const whitelisted = (existingCases || [])
    .filter((c) => c.status === "closed_separate_users")
    .map((c) => new Set(c.accountIds || []));
  const cases = [];
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const ids = members.map((m) => m.id).sort();
    if (whitelisted.some((set) => ids.every((id) => set.has(id)))) continue;
    const memberEdges = edges.filter((e) => ids.includes(e.a) && ids.includes(e.b));
    const signalCounts = {};
    for (const edge of memberEdges) for (const s of edge.signals) signalCounts[s] = (signalCounts[s] || 0) + 1;
    const score = memberEdges.reduce((sum, e) => sum + e.score, 0);
    const registrationIpCount = new Set(members.flatMap((m) => m.registrationIps)).size;
    const ipCount = new Set(members.flatMap((m) => m.ips)).size;
    cases.push({
      accountIds: ids,
      accounts: members
        .slice()
        .sort((x, y) => (x.createdMs || 0) - (y.createdMs || 0))
        .map((m) => ({
          id: m.id, playerUuid: m.playerUuid || null, username: m.username,
          displayName: m.displayName || m.username, createdAt: m.createdAt || null,
          hasContactEmail: Boolean(m.contactEmail),
        })),
      score,
      severity: score >= 70 ? "high" : score >= 35 ? "medium" : "low",
      // Player-safe evidence: signal types/counts only, never raw IPs,
      // emails, Discord ids, session ids, or installation ids.
      evidence: {
        signals: Object.entries(signalCounts).map(([type, pairs]) => ({ type, pairs })),
        accountCount: members.length,
        registrationIpCount,
        ipCount,
        sharedNetwork: Boolean(signalCounts.shared_network || signalCounts.shared_registration_ip || signalCounts.shared_ip),
        sharedDeviceEvidence: Boolean(signalCounts.shared_browser_session || signalCounts.shared_installation),
      },
      dedupeKey: ids.join("|"),
    });
  }
  return cases.sort((a, b) => b.score - a.score);
}

export const ALT_SIGNAL_LABELS = {
  shared_contact_email: "Same contact email",
  shared_discord: "Same Discord account",
  shared_browser_session: "Same browser session",
  shared_installation: "Same device/installation",
  shared_registration_ip: "Same registration IP address",
  shared_network: "Same school/household-style network, active at the same time",
  shared_ip: "Same IP address",
  close_creation: "Created close together",
};
