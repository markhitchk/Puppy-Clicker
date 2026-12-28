import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  isValidTimeZone, zonedTimeToUtc, newYearWindows, newYearPhase,
  claimOpen, huntOpen, decorOn, countdownParts,
} from "../supabase/functions/_shared/new-year.js";
import {
  shouldBlockVpn, parseProxycheckDetections, signGateCookie, verifyGateCookie,
} from "../src/lib/vpnGate.js";
import { vpnBlockedHtml } from "../src/lib/vpnBlockedPage.js";
import { timezoneCountryMismatch } from "../../api/_lib/newYearClaim.js";

test("rolling midnight: first zone UTC+14, last UTC-12", () => {
  assert.equal(
    new Date(newYearWindows("Pacific/Kiritimati").midnight).toISOString(),
    "2026-12-31T10:00:00.000Z");
  assert.equal(
    new Date(newYearWindows("Etc/GMT+12").midnight).toISOString(),
    "2027-01-01T12:00:00.000Z");
  assert.equal(
    new Date(newYearWindows("America/Los_Angeles").midnight).toISOString(),
    "2027-01-01T08:00:00.000Z");
});

test("half-hour and quarter-hour zones land on exact local midnight", () => {
  assert.equal(
    new Date(zonedTimeToUtc({ year: 2027, month: 1, day: 1 }, "Asia/Kolkata")).toISOString(),
    "2026-12-31T18:30:00.000Z");
  assert.equal(
    new Date(zonedTimeToUtc({ year: 2027, month: 1, day: 1 }, "Asia/Kathmandu")).toISOString(),
    "2026-12-31T18:15:00.000Z");
});

test("windows: claim Jan 1-2 local, hunt Dec 31-Jan 1 local, decor Dec 31-Jan 2", () => {
  const tz = "America/Los_Angeles";
  const at = (iso) => Date.parse(iso);
  assert.equal(newYearPhase(at("2026-12-30T12:00:00-08:00"), tz), "upcoming");
  assert.equal(newYearPhase(at("2026-12-31T12:00:00-08:00"), tz), "eve");
  assert.equal(newYearPhase(at("2027-01-01T00:00:01-08:00"), tz), "open");
  assert.equal(newYearPhase(at("2027-01-03T00:00:01-08:00"), tz), "ended");
  assert.equal(claimOpen(at("2026-12-31T23:59:59-08:00"), tz), false);
  assert.equal(claimOpen(at("2027-01-02T23:59:59-08:00"), tz), true);
  assert.equal(claimOpen(at("2027-01-03T00:00:00-08:00"), tz), false);
  assert.equal(huntOpen(at("2026-12-31T00:00:00-08:00"), tz), true);
  assert.equal(huntOpen(at("2027-01-01T23:59:59-08:00"), tz), true);
  assert.equal(huntOpen(at("2027-01-02T00:00:00-08:00"), tz), false);
  assert.equal(decorOn(at("2026-12-31T00:00:00-08:00"), tz), true);
  assert.equal(decorOn(at("2027-01-02T23:59:59-08:00"), tz), true);
  assert.equal(decorOn(at("2027-01-03T00:00:00-08:00"), tz), false);
});

test("countdown targets the viewer's midnight; timezone validation", () => {
  const parts = countdownParts(Date.parse("2026-12-31T00:00:00-08:00"), "America/Los_Angeles");
  assert.deepEqual(
    { days: parts.days, hours: parts.hours, minutes: parts.minutes, seconds: parts.seconds },
    { days: 1, hours: 0, minutes: 0, seconds: 0 });
  assert.equal(isValidTimeZone("America/Los_Angeles"), true);
  assert.equal(isValidTimeZone("Not/AZone"), false);
  assert.equal(isValidTimeZone(""), false);
  assert.equal(isValidTimeZone(null), false);
});

test("VPN rule: block only confirmed vpn/proxy/tor, fail-open otherwise", () => {
  assert.equal(shouldBlockVpn({ vpn: true }), true);
  assert.equal(shouldBlockVpn({ proxy: true }), true);
  assert.equal(shouldBlockVpn({ tor: true }), true);
  assert.equal(shouldBlockVpn({ hosting: true, anonymous: true }), false);
  assert.equal(shouldBlockVpn({ vpn: false, proxy: false, tor: false }), false);
  assert.equal(shouldBlockVpn(null), false);
  assert.equal(parseProxycheckDetections({ status: "error" }, "1.2.3.4"), null);
  assert.deepEqual(
    parseProxycheckDetections(
      { status: "ok", "1.2.3.4": { detections: { vpn: true, hosting: true } } }, "1.2.3.4"),
    { vpn: true, proxy: null, tor: null, hosting: true, anonymous: null });
});

test("gate cookies: signed, IP-bound, expiry enforced, forgery rejected", async () => {
  const secret = "test-secret";
  const value = await signGateCookie(secret, "net-ok", "203.0.113.9", Date.now() + 60000);
  assert.equal(await verifyGateCookie(secret, "net-ok", "203.0.113.9", value), true);
  assert.equal(await verifyGateCookie(secret, "net-ok", "198.51.100.2", value), false);
  assert.equal(await verifyGateCookie(secret, "staff", "staff", value), false);
  assert.equal(await verifyGateCookie("wrong", "net-ok", "203.0.113.9", value), false);
  const expired = await signGateCookie(secret, "net-ok", "203.0.113.9", Date.now() - 1000);
  assert.equal(await verifyGateCookie(secret, "net-ok", "203.0.113.9", expired), false);
  assert.equal(await signGateCookie(null, "net-ok", "203.0.113.9", Date.now() + 60000), null);
});

test("VPN blocked page: giant VPN, one Check again button, no 403 anywhere", () => {
  const html = vpnBlockedHtml("demo1234");
  assert.match(html, />VPN</);
  assert.match(html, /VPN_BLOCKED/);
  assert.match(html, /Check again/);
  assert.match(html, /not a ban/);
  assert.equal(html.includes("403"), false);
  assert.equal((html.match(/<button/g) || []).length, 1);
});

test("WebError vpn variant + plain logo: no New Year decor on the logo", () => {
  const webError = readFileSync(new URL("../src/components/WebError.jsx", import.meta.url), "utf8");
  assert.match(webError, /"vpn"/);
  assert.match(webError, /Check again/);
  const header = readFileSync(new URL("../src/components/SiteHeader.jsx", import.meta.url), "utf8");
  assert.match(header, /newYearDecor\?<NewYearGarland\/>/);
  // Wreath stays Christmas-only; nothing decorates the logo for New Year.
  assert.equal(/newYearDecor&&<ChristmasWreath/.test(header), false);
  assert.match(header, /christmasDecor&&<ChristmasWreath\/>/);
});

test("timezone/country mismatch flag is coarse and never blocks alone", () => {
  assert.equal(timezoneCountryMismatch("America/Los_Angeles", "United States"), false);
  assert.equal(timezoneCountryMismatch("Asia/Tokyo", "United States"), true);
  assert.equal(timezoneCountryMismatch("Europe/London", "United Kingdom"), false);
  assert.equal(timezoneCountryMismatch("America/New_York", null), false);
  assert.equal(timezoneCountryMismatch("Asia/Tokyo", "Atlantis"), false);
});

test("quota saver: prefix subjects, TTLs, API never triggers ProxyCheck", async () => {
  const { ipPrefix, NET_OK_TTL_MS, NET_UNKNOWN_TTL_MS } = await import("../src/lib/vpnGate.js");
  assert.equal(ipPrefix("203.0.113.9"), "203.0.113.0/24");
  assert.equal(ipPrefix("203.0.113.200"), "203.0.113.0/24");
  assert.equal(ipPrefix("2001:db8:1:2:3:4:5:6"), "2001:db8:1:2::/64");
  assert.equal(NET_OK_TTL_MS, 3 * 24 * 60 * 60 * 1000);
  assert.equal(NET_UNKNOWN_TTL_MS, 60 * 60 * 1000);
  const mw = readFileSync(new URL("../../middleware.js", import.meta.url), "utf8");
  assert.match(mw, /if\(isApi\)return \{blocked:false\};\s*\n const result=await detectVpn/);
  assert.match(mw, /pup_vpn_cache_get/);
  assert.match(mw, /net-unknown/);
});

test("deploy endpoint + admin deploy card", async () => {
  const { deployInfo } = await import("../src/lib/deployInfo.js");
  const info = deployInfo({ VERCEL_DEPLOYMENT_ID: "dpl_123", VERCEL_URL: "x.vercel.app",
    VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: "abcdef1234567",
    VERCEL_GIT_COMMIT_REF: "main", VERCEL_REGION: "sfo1" });
  assert.equal(info.deploymentId, "dpl_123");
  assert.equal(info.gitCommitShort, "abcdef1");
  assert.equal("deploymentUrl" in info, false);
  const mw = readFileSync(new URL("../../middleware.js", import.meta.url), "utf8");
  assert.match(mw, /url\.pathname==="\/deploy"/);
  const portal = readFileSync(new URL("../src/admin/AdminPortal.jsx", import.meta.url), "utf8");
  assert.match(portal, /Current deployment/);
});

test("Countdown joins the Paw Drop: migration queues puppy row + backfill, page copy matches", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261228180000_pup_new_year_countdown.sql", import.meta.url), "utf8");
  // Both rows queued in the same claim, idempotent for the already path.
  assert.match(sql, /'midnight_paw_drop_2027','treats',2027/);
  assert.match(sql, /'midnight_countdown_2027','puppy',1,\s*\n?\s*'v2_countdown','Puppy: Countdown · New Year 2027'/);
  assert.equal((sql.match(/on conflict\(account_uuid,source,source_key\) do nothing/g) || []).length, 2);
  assert.match(sql, /'status','already','puppy','v2_countdown'/);
  assert.match(sql, /when 'new_year' then '🎆 New Year 2027 gift'/);
  // Applied migration stays untouched: no puppy row in the original.
  const original = readFileSync(new URL("../supabase/migrations/20261228120000_pup_new_year_2027.sql", import.meta.url), "utf8");
  assert.equal(original.includes("midnight_countdown_2027"), false);
  const page = readFileSync(new URL("../src/pages/NewYear2027.jsx", import.meta.url), "utf8");
  assert.match(page, /id="v2_countdown" name="Countdown"/);
  assert.match(page, /\/pupdex\?pup=v2_countdown/);
  assert.match(page, /Already own Countdown\? You receive 1,000 Treats instead/);
  const manifest = readFileSync(new URL("../../assets/v2/manifest.json", import.meta.url), "utf8");
  assert.match(manifest, /Midnight-navy, star-speckled, and first to the party/);
  assert.equal(manifest.includes("pocket watch is always almost midnight"), false);
});
