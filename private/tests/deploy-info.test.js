import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deployInfo, deployText } from "../src/lib/deployInfo.js";

const ENV = {
  VERCEL_DEPLOYMENT_ID: "dpl_7GiV7E6VWSg3Zxtp3EDud5gQ64sj",
  VERCEL_URL: "puppy-clicker-m8v2z9b5z-harleys-studios.vercel.app",
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_SHA: "077922e57e173acc664bd0d6f2bca8bf492e0377",
  VERCEL_GIT_COMMIT_MESSAGE: "Deploy endpoint /deploy + Admin current deployment card",
  VERCEL_GIT_COMMIT_REF: "main",
  VERCEL_REGION: "sfo1",
};

test("deployText: terminal style, full detail with links", () => {
  const text = deployText(deployInfo(ENV), new Date("2026-12-28T10:53:12.292Z"));
  assert.equal(text, [
    "$ puppy-clicker --deploy",
    "✓ production  sfo1",
    "  deploy   dpl_7GiV7E6VWSg3Zxtp3EDud5gQ64sj",
    "  url      https://puppy-clicker-m8v2z9b5z-harleys-studios.vercel.app",
    "  live     https://puppy-clicker.vercel.app",
    "",
    "  commit   077922e (main)",
    "  message  Deploy endpoint /deploy + Admin current deployment card",
    "  sha      077922e57e173acc664bd0d6f2bca8bf492e0377",
    "  github   https://github.com/markhitchk/Puppy-Clicker/commit/077922e57e173acc664bd0d6f2bca8bf492e0377",
    "",
    "  checked  2026-12-28 10:53:12 UTC",
    "  json     https://puppy-clicker.vercel.app/deploy?format=json",
    "",
  ].join("\n"));
});

test("deployText: missing env reads unknown, no broken github link", () => {
  const text = deployText(deployInfo({}), new Date("2026-12-28T10:53:12Z"));
  assert.match(text, /✓ unknown {2}unknown/);
  assert.match(text, /deploy {3}unknown/);
  assert.doesNotMatch(text, /github\.com/);
});

test("only /deploy: browsers get pretty text, machines get JSON", () => {
  const mw = readFileSync(new URL("../../middleware.js", import.meta.url), "utf8");
  assert.doesNotMatch(mw, /deploy\.txt/);
  assert.match(mw, /accept\.includes\("text\/html"\)/);
  assert.match(mw, /"Content-Type":"text\/plain; charset=utf-8"/);
  assert.match(mw, /"Content-Type":"application\/json; charset=utf-8"/);
  const popup = readFileSync(
    new URL("../src/components/DeployUpdatePopup.jsx", import.meta.url), "utf8");
  assert.match(popup, /Accept:"application\/json"/);
});
