import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  isRestrictedPath,
  restrictedResponse,
  RESTRICTED_MATCHER,
} from "../src/lib/restrictedArea.js";

test("restricted trees, config, env and catalogs are gated", () => {
  for (const path of [
    "/assets/redeem-codes.json",
    "/redeem-codes.json",
    "/private",
    "/private/src/App.jsx",
    "/private/supabase/migrations/20261202190000_pup_redeem_codes.sql",
    "/src/App.jsx",
    "/supabase/functions/pup-web-auth/index.ts",
    "/scripts/gen-roster.mjs",
    "/tests/redeem.test.js",
    "/docs/parity/asset-manifest.json",
    "/mobile/assets.js",
    "/e2e/play.spec.js",
    "/.env",
    "/.env.local",
    "/.env.example",
    "/.git/config",
    "/.github/workflows/ci.yml",
    "/package.json",
    "/package-lock.json",
    "/vercel.json",
    "/vite.config.js",
    "/middleware.js",
    "/README.md",
    "/api/gifts.js",
    "/api/_lib/webPupEye.js",
    "/assets/main-abc123.js.map",
    "/assets/v2/asset_ids.txt",
    "/assets/cursors/README.md",
    "/assets/logos/logos.readme",
    "/assets/rewards/README.md",
  ]) {
    assert.equal(isRestrictedPath(path), true, path);
  }
});

test("public game, art and runtime data stay public", () => {
  for (const path of [
    "/",
    "/play",
    "/pupdex",
    "/redeem",
    "/rewards",
    "/api/gifts",
    "/api/chat",
    "/robots.txt",
    "/sitemap.xml",
    "/manifest.webmanifest",
    "/sw.js",
    "/assets/cursors/paw_default.svg",
    "/assets/v2/manifest.json",
    "/assets/v1/manifest.json",
    "/assets/test/manifest.json",
    "/assets/rewards/2026-12.json",
    "/assets/v2/v2_frost.png",
    "/assets/errors/lost-puppy.webp",
    // Old legal markdown URLs keep redirecting to the live legal pages.
    "/assets/legal/privacy-policy.md",
    "/assets/legal/terms-of-use.md",
  ]) {
    assert.equal(isRestrictedPath(path), false, path);
  }
});

test("restricted response is a real 403 error page", async () => {
  const response = restrictedResponse("GET");
  assert.equal(response.status, 403);
  assert.match(response.headers.get("content-type"), /text\/html/);
  assert.match(response.headers.get("x-robots-tag"), /noindex/);
  const body = await response.text();
  assert.match(body, /403/);
  assert.match(body, /restricted/i);
  // Matches WebErrorPage: same panel/eyebrow/code/buttons/footnote, with a
  // lock/ban badge on the puppy instead of the 404 map.
  assert.match(body, /web-error-panel/);
  assert.match(body, /PUPPY CLICKER · ERROR/);
  assert.match(body, /Access unavailable/);
  assert.match(body, /lock-badge/);
  assert.match(body, /Back to Home/);
  assert.match(body, /No private account data is displayed/);
  assert.equal(await restrictedResponse("HEAD").text(), "");
});

test("middleware wires the gate and gen-roster keeps catalogs private", () => {
  const middleware = readFileSync(new URL("../../middleware.js", import.meta.url), "utf8");
  assert.match(middleware, /isRestrictedPath\(url\.pathname\)/);
  // Vercel statically parses config.matcher and rejects spread elements
  // ([BUILD_FAILED] Unhandled type: "SpreadElement"), so every restricted
  // entry must be inlined as a literal in middleware.js.
  assert.doesNotMatch(middleware, /matcher:\[\.\.\./);
  // Sitewide VPN gate (2026-12-28): one catch-all matcher covers every
  // page/API/restricted path except static assets, so only the
  // restricted files under /assets/ stay listed literally.
  assert.ok(middleware.includes("((?!assets/"), "catch-all matcher");
  for (const entry of RESTRICTED_MATCHER.filter(e => e.startsWith("/assets/")))
    assert.ok(middleware.includes(JSON.stringify(entry)), entry);

  const genRoster = readFileSync(
    new URL("../scripts/gen-roster.mjs", import.meta.url),
    "utf8",
  );
  // The redeem catalog is synced into private/src/data only, never public.
  assert.doesNotMatch(genRoster, /\["pup_coin\.png", "redeem-codes\.json"\]/);
  assert.match(genRoster, /path\.join\(srcAssets, "redeem-codes\.json"\)/);
  assert.match(genRoster, /rm\(path\.join\(out, "redeem-codes\.json"\)/);
  // Readmes / asset id lists are filtered out of the public copy.
  assert.match(genRoster, /\\\.\(md\|txt\|readme\)\$/);
});
