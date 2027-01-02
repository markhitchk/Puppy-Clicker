import test from "node:test";
import assert from "node:assert/strict";
import middleware from "../../middleware.js";
import {
  DEPLOY_METADATA, deployMetadataHtml, isLinkPreviewCrawler,
} from "../src/lib/deployMetadata.js";

const ENV = {
  VERCEL_DEPLOYMENT_ID: "dpl_7GiV7E6VWSg3Zxtp3EDud5gQ64sj",
  VERCEL_URL: "puppy-clicker-m8v2z9b5z-harleys-studios.vercel.app",
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_SHA: "73ba2fa1c2f3f0b2ff7054d88fce00c9005d6e18",
  VERCEL_GIT_COMMIT_MESSAGE: "Web App opens homepage",
  VERCEL_GIT_COMMIT_REF: "main",
  VERCEL_REGION: "iad1",
};

async function withEnv(env, run) {
  const before = {};
  for (const [key, value] of Object.entries(env)) {
    before[key] = process.env[key];
    process.env[key] = value;
  }
  try {
    return await run();
  } finally {
    for (const key of Object.keys(env)) {
      if (before[key] === undefined) delete process.env[key];
      else process.env[key] = before[key];
    }
  }
}

const deployRequest = (headers = {}, path = "/deploy", method = "GET") =>
  new Request("https://puppy-clicker.vercel.app" + path, { headers, method });

const CHROME_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
  + "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

test("human browser still gets unchanged pure pretty-printed JSON", async () => {
  await withEnv(ENV, async () => {
    const response = await middleware(deployRequest({ "user-agent": CHROME_UA }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"),
      "application/json; charset=utf-8");
    assert.equal(response.headers.get("vary"), "User-Agent");
    const body = await response.text();
    assert.ok(body.startsWith('{\n  "ok": true,'), "2-space pretty print kept");
    const payload = JSON.parse(body);
    assert.deepEqual(Object.keys(payload), [
      "ok", "site", "deploymentId", "environment", "gitCommitSha",
      "gitCommitShort", "gitCommitMessage", "gitBranch", "region", "time",
    ]);
    assert.equal(payload.site.url, "https://puppy-clicker.vercel.app");
    assert.equal(payload.deploymentId, ENV.VERCEL_DEPLOYMENT_ID);
    assert.equal(body.includes("m8v2z9b5z"), false, "no deployment URL");
    assert.equal(body.includes("<html"), false);
  });
});

test("update-checker style fetch (no crawler UA) still gets JSON", async () => {
  await withEnv(ENV, async () => {
    for (const headers of [
      { "user-agent": CHROME_UA, accept: "application/json" },
      { accept: "*/*" },
      {},
    ]) {
      const response = await middleware(deployRequest(headers));
      assert.match(response.headers.get("content-type"), /application\/json/);
      assert.equal(JSON.parse(await response.text()).ok, true);
    }
  });
});

test("Discordbot and Twitterbot get Deployment Status metadata HTML", async () => {
  await withEnv(ENV, async () => {
    for (const ua of [
      "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
      "Twitterbot/1.0",
    ]) {
      const response = await middleware(deployRequest({ "user-agent": ua }));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"),
        "text/html; charset=utf-8");
      assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
      assert.equal(response.headers.get("vary"), "User-Agent");
      const body = await response.text();
      assert.match(body, /<title>Deployment Status \| Puppy Clicker<\/title>/);
      assert.match(body, /<meta name="description" content="See which Puppy Clicker build is live right now — production environment, branch, and current commit\." \/>/);
      assert.match(body, /<meta name="robots" content="noindex, nofollow" \/>/);
      assert.match(body, /<link rel="canonical" href="https:\/\/puppy-clicker\.vercel\.app\/deploy" \/>/);
      assert.match(body, /<meta property="og:type" content="website" \/>/);
      assert.match(body, /<meta property="og:site_name" content="Puppy Clicker" \/>/);
      assert.match(body, /<meta property="og:title" content="Deployment Status \| Puppy Clicker" \/>/);
      assert.match(body, /<meta property="og:description" content="Live build info for Puppy Clicker\. Check the current production deployment at a glance\." \/>/);
      assert.match(body, /<meta property="og:url" content="https:\/\/puppy-clicker\.vercel\.app\/deploy" \/>/);
      assert.match(body, /<meta property="og:image" content="https:\/\/puppy-clicker\.vercel\.app\/assets\/share\/site-v1\.png" \/>/);
      assert.match(body, /<meta property="og:image:secure_url" content="https:\/\/puppy-clicker\.vercel\.app\/assets\/share\/site-v1\.png" \/>/);
      assert.match(body, /<meta property="og:image:type" content="image\/png" \/>/);
      assert.match(body, /<meta property="og:image:width" content="1200" \/>/);
      assert.match(body, /<meta property="og:image:height" content="630" \/>/);
      assert.match(body, /<meta property="og:image:alt" content="Puppy Clicker logo" \/>/);
      assert.match(body, /<meta name="twitter:card" content="summary_large_image" \/>/);
      assert.match(body, /<meta name="twitter:title" content="Deployment Status \| Puppy Clicker" \/>/);
      assert.match(body, /<meta name="twitter:image" content="https:\/\/puppy-clicker\.vercel\.app\/assets\/share\/site-v1\.png" \/>/);
      assert.match(body, /<meta name="twitter:image:alt" content="Puppy Clicker logo" \/>/);
      // Same public payload as the JSON response, no deployment URL.
      assert.match(body, /&quot;deploymentId&quot;: &quot;dpl_7GiV7E6VWSg3Zxtp3EDud5gQ64sj&quot;/);
      assert.equal(body.includes("m8v2z9b5z"), false, "no deployment URL");
    }
    // Trailing slash keeps the /deploy canonical.
    const slash = await middleware(
      deployRequest({ "user-agent": "Discordbot/2.0" }, "/deploy/"));
    assert.match(await slash.text(),
      /rel="canonical" href="https:\/\/puppy-clicker\.vercel\.app\/deploy"/);
    // HEAD: headers only.
    const head = await middleware(
      deployRequest({ "user-agent": "Discordbot/2.0" }, "/deploy", "HEAD"));
    assert.match(head.headers.get("content-type"), /text\/html/);
    assert.equal(await head.text(), "");
  });
});

test("dynamic values are escaped in the crawler HTML body", async () => {
  await withEnv(
    { ...ENV, VERCEL_GIT_COMMIT_MESSAGE: '<script>alert("x")</script> & <b>' },
    async () => {
      const response = await middleware(
        deployRequest({ "user-agent": "Discordbot/2.0" }));
      const body = await response.text();
      assert.equal(body.includes("<script>alert"), false);
      assert.match(body, /&lt;script&gt;alert\(\\&quot;x\\&quot;\)&lt;\/script&gt; &amp; &lt;b&gt;/);
    });
});

test("crawler detection matches preview bots only", () => {
  for (const ua of [
    "Discordbot/2.0", "Twitterbot/1.0",
    "facebookexternalhit/1.1", "Slackbot-LinkExpanding 1.0",
    "LinkedInBot/1.0", "WhatsApp/2.23.20.0", "TelegramBot (like TwitterBot)",
    "Mozilla/5.0 (compatible; Googlebot/2.1)", "bingbot/2.0",
    "Applebot/0.1", "Pinterestbot/1.0", "redditbot/1.0",
  ]) assert.equal(isLinkPreviewCrawler(ua), true, ua);
  for (const ua of [
    CHROME_UA,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1",
    "curl/8.5.0", "node", "", null, undefined,
  ]) assert.equal(isLinkPreviewCrawler(ua), false, String(ua));
  assert.equal(DEPLOY_METADATA.url, "https://puppy-clicker.vercel.app/deploy");
  assert.match(deployMetadataHtml({ ok: true }), /<pre>\{\n {2}&quot;ok&quot;: true\n\}<\/pre>/);
});
