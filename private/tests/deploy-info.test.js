import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deployInfo } from "../src/lib/deployInfo.js";

const ENV = {
  VERCEL_DEPLOYMENT_ID: "dpl_7GiV7E6VWSg3Zxtp3EDud5gQ64sj",
  VERCEL_URL: "puppy-clicker-m8v2z9b5z-harleys-studios.vercel.app",
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_SHA: "077922e57e173acc664bd0d6f2bca8bf492e0377",
  VERCEL_GIT_COMMIT_MESSAGE: "Deploy endpoint /deploy + Admin current deployment card",
  VERCEL_GIT_COMMIT_REF: "main",
  VERCEL_REGION: "sfo1",
};

test("deployInfo: site + copyright block, never the deployment URL", () => {
  const info = deployInfo(ENV);
  assert.equal(info.site.name, "Puppy Clicker");
  assert.equal(info.site.url, "https://puppy-clicker.vercel.app");
  assert.equal(info.site.owner, "Harley's Studios");
  assert.match(info.site.copyright, /^© \d{4} Harley's Studios\. All rights reserved\.$/);
  assert.equal(info.site.links.patchNotes,
    "https://puppy-clicker.vercel.app/patch-notes");
  assert.equal(info.site.links.legal,
    "https://puppy-clicker.vercel.app/legal");
  assert.equal(info.site.links.privacy,
    "https://puppy-clicker.vercel.app/legal/privacy");
  assert.equal(info.site.links.terms,
    "https://puppy-clicker.vercel.app/legal/terms");
  assert.equal("deploymentUrl" in info, false);
  assert.equal(JSON.stringify(info).includes("m8v2z9b5z"), false);
  assert.equal(info.deploymentId, "dpl_7GiV7E6VWSg3Zxtp3EDud5gQ64sj");
  assert.equal(info.gitCommitShort, "077922e");
});

test("only /deploy, pretty-printed JSON with spaces", () => {
  const mw = readFileSync(new URL("../../middleware.js", import.meta.url), "utf8");
  assert.doesNotMatch(mw, /deploy\.txt|deployText|text\/plain/);
  assert.match(mw, /url\.pathname==="\/deploy"/);
  assert.match(mw, /deployInfo\(\),time:[^}]*\},null,2\)/);
  assert.match(mw, /"Content-Type":"application\/json; charset=utf-8"/);
  const admin = readFileSync(
    new URL("../src/admin/AdminPortal.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(admin, /deploymentUrl|deploy\.siteUrl/);
  assert.match(admin, /deploy\.site\?\.url/);
});

test("Admin Deployment tab loads its data and never dereferences null", () => {
  const admin = readFileSync(
    new URL("../src/admin/AdminPortal.jsx", import.meta.url), "utf8");
  // refresh() must not early-return for the deploy tab, or vpnUsage
  // stays null forever on a direct visit to /account/admin/deploy.
  assert.match(admin, /'migrations','api','deploy'\]\.includes\(tab\)/);
  // The deploy panel renders before the fetch lands (vpnUsage === null);
  // an unguarded vpnUsage.deploy.* throws and blanks the whole page.
  assert.doesNotMatch(admin, /vpnUsage\.deploy\./);
  assert.match(admin, /Loading deployment…/);
});

test("Admin stat cards wrap long values instead of overflowing the panel", () => {
  const css = readFileSync(
    new URL("../src/styles/shared/admin.css", import.meta.url), "utf8");
  // Deployment IDs are one long unbroken token in a flex row: without
  // min-width:0/max-width the card grows past the phone viewport, and
  // without overflow-wrap the ID itself cannot break onto a second line.
  assert.match(css, /\.pup-admin-stat\{[^}]*min-width:0[^}]*max-width:100%/);
  assert.match(css, /\.pup-admin-stat strong\{[^}]*overflow-wrap:anywhere/);
});
