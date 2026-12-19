// Restricted-area gate for the deployed site.
//
// The repo layout is public/ (served as-is), assets/ (source art copied into
// public/assets at build) and private/ (src, scripts, tests, e2e, supabase,
// mobile, docs). None of the private tree, repo config, env files or code
// catalogs may be viewable by visitors. They already 404 through the SPA
// fallback, but a plain 404 shell is ambiguous — this gate answers those
// paths with a real 403 and a proper error page, and keeps answering 403
// even if a future build accidentally copies a restricted file into public/.

const RESTRICTED_DIRS = [
  "private",
  "src",
  "supabase",
  "scripts",
  "tests",
  "e2e",
  "docs",
  "mobile",
  "node_modules",
  ".git",
  ".github",
  ".vite",
  ".vercel",
];

const RESTRICTED_ROOT_FILES = new Set([
  "package.json",
  "package-lock.json",
  "vercel.json",
  "vite.config.js",
  "middleware.js",
  "playwright.config.js",
  "playwright.safari.config.js",
  ".gitignore",
  "readme.md",
  "redeem-codes.json",
]);

// Old legal markdown URLs redirect to the live legal pages (vercel.json);
// keep those two working instead of gating them.
const LEGAL_REDIRECTS = new Set([
  "/assets/legal/privacy-policy.md",
  "/assets/legal/terms-of-use.md",
]);

export function isRestrictedPath(pathname) {
  let path = String(pathname || "/");
  try {
    path = decodeURIComponent(path);
  } catch {
    // Keep the raw path; the checks below still apply.
  }
  path = path.toLowerCase();
  if (LEGAL_REDIRECTS.has(path)) return false;

  const segments = path.split("/").filter(Boolean);
  if (!segments.length) return false;

  // Whole restricted trees: /private/..., /src/..., /.git/..., etc.
  if (RESTRICTED_DIRS.includes(segments[0])) return true;

  // Env files at any depth: /.env, /.env.local, /anything/.env.production
  if (segments.some((segment) => segment === ".env" || segment.startsWith(".env."))) return true;

  // Repo config / catalog files at the root.
  if (segments.length === 1 && RESTRICTED_ROOT_FILES.has(segments[0])) return true;

  // API source files: /api/gifts.js must not be viewable (the extensionless
  // /api/gifts function route stays live), and neither may /api/_lib/*.
  if (segments[0] === "api" && (path.endsWith(".js") || segments[1] === "_lib")) return true;

  // Source maps anywhere.
  if (path.endsWith(".map")) return true;

  // Restricted files inside the public asset tree: the redeem code catalog
  // and build side-files (readmes, asset id lists) that gen-roster no longer
  // copies into public/assets. Roster manifests and monthly reward JSON stay
  // public — the game fetches those at runtime.
  if (segments[0] === "assets") {
    const base = segments[segments.length - 1];
    if (base === "redeem-codes.json" || base === "asset_ids.txt") return true;
    if (base.endsWith(".md") || base.endsWith(".readme") || base.endsWith(".txt")) return true;
  }

  return false;
}

// Vercel middleware matcher entries for every restricted tree/file above.
// The handler re-checks with isRestrictedPath, so a matcher hit on a public
// path (e.g. the legal redirects) still falls through to normal handling.
export const RESTRICTED_MATCHER = [
  ...RESTRICTED_DIRS.flatMap((dir) => [`/${dir}`, `/${dir}/:path*`]),
  "/.env",
  "/.env.local",
  "/.env.example",
  "/.env.production",
  ...[...RESTRICTED_ROOT_FILES].map((file) => `/${file}`),
  "/README.md",
  "/api/gifts.js",
  "/api/admin.js",
  "/api/chat.js",
  "/api/creator.js",
  "/api/_lib/:path*",
  "/assets/redeem-codes.json",
  "/assets/v1/asset_ids.txt",
  "/assets/v2/asset_ids.txt",
  "/assets/discord_rewards/asset_ids.txt",
  "/assets/cursors/README.md",
  "/assets/rewards/README.md",
  "/assets/logos/logos.readme",
];

// Mirrors WebError (private/src/components/WebError.jsx) + .web-loading-*/
// .web-error-* in private/src/styles/shared/layout.css: same calm
// background, transparent glass panel and full red offset pulse (card
// 0.9s, page edge 1.5s phase-shifted .45s) as every other error screen.
// Static self-contained CSS copy — edge middleware cannot import React/CSS.
// The puppy gets a lock/ban badge instead of the map. No Try Again.
const RESTRICTED_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Restricted area — Puppy Clicker</title>
<style>
  * { box-sizing: border-box; }
  html, body { height: 100%; overflow: hidden; }
  body {
    margin: 0; color: #effbff;
    font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  .web-error-page {
    position: relative; display: flex; justify-content: center; align-items: center;
    height: 100vh; height: 100dvh; padding: 12px; overflow: hidden; box-sizing: border-box;
    background:
      radial-gradient(640px 420px at 50% -8%, rgba(0,229,255,.18), transparent 62%),
      radial-gradient(720px 480px at 50% 112%, rgba(124,108,255,.14), transparent 64%),
      linear-gradient(170deg, #0b1226, #070b1d 58%, #0a0d24);
  }
  .web-error-page::before {
    content: ""; position: fixed; inset: 0; z-index: 99998; pointer-events: none;
    box-shadow: inset 0 0 0 3px rgba(255,70,90,.95), inset 0 0 80px rgba(255,40,70,.6);
    animation: web-loading-page-flash 1.5s ease-in-out .45s infinite !important;
  }
  @keyframes web-loading-page-flash { 0%,100% { opacity: .25; } 50% { opacity: 1; } }
  .web-error-panel {
    position: relative; max-width: 610px; width: 100%; max-height: calc(100dvh - 24px); overflow-y: auto; padding: 20px 22px 18px; box-sizing: border-box;
    border: 1px solid rgba(255,92,122,.85); border-radius: 24px;
    background: linear-gradient(160deg, rgba(0,229,255,.16), rgba(25,28,43,.42) 44%, rgba(16,19,31,.48));
    -webkit-backdrop-filter: blur(22px) saturate(1.55); backdrop-filter: blur(22px) saturate(1.55);
    text-align: center; text-shadow: 0 1px 12px rgba(0,0,0,.45);
    animation: web-loading-card-flash .9s ease-in-out infinite !important;
  }
  @keyframes web-loading-card-flash {
    0%,100% { border-color: rgba(255,92,122,.55); box-shadow: inset 0 1px 0 rgba(255,255,255,.18), 0 24px 70px rgba(0,0,0,.55), 0 0 18px rgba(255,60,90,.3), 0 0 0 1px rgba(255,70,90,.35); }
    50% { border-color: rgba(255,92,122,1); box-shadow: inset 0 1px 0 rgba(255,255,255,.25), 0 24px 70px rgba(0,0,0,.55), 0 0 52px rgba(255,40,70,.85), 0 0 0 3px rgba(255,70,90,.9); }
  }
  .web-error-panel > img { filter: grayscale(.35) drop-shadow(0 10px 16px rgba(0,0,0,.45)); }
  @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
    .web-error-panel { background: linear-gradient(160deg, #1a2b3d, #10131f); }
  }
  .web-error-panel > img { max-width: 100%; object-fit: contain; }
  .eyebrow {
    font-size: 12px; letter-spacing: .13em; font-weight: 900;
    color: #ffb4c0; margin: 10px 0 6px;
  }
  .eyebrow svg { width: 13px; height: 13px; vertical-align: -1px; fill: currentColor; }
  .web-error-code {
    font-size: clamp(54px, 13vw, 92px); line-height: 1; font-weight: 1000;
    letter-spacing: -.09em; margin: 2px 0 8px;
    background: linear-gradient(125deg, #ff8fa3, #7bdffc 60%, #b9f1ff);
    background-clip: text; -webkit-background-clip: text; color: transparent;
  }
  .guard-puppy { position: relative; width: min(104px, 100%); margin: 0 auto 10px; }
  .guard-puppy img { display: block; width: 100%; height: auto; }
  .lock-badge {
    position: absolute; right: -10px; bottom: -4px; width: 48px; height: 48px;
    transform: rotate(-8deg); filter: drop-shadow(0 8px 18px rgba(255, 45, 85, .45));
  }
  .web-error-panel h1 { font-size: clamp(22px, 4vw, 32px); margin: 0 0 8px; }
  .web-error-subtitle { color: #d2edf7; font-size: 15px; font-weight: 700; line-height: 1.45; margin: 0 0 7px; }
  .web-error-help { font-size: 13.5px; line-height: 1.55; color: #c0d4de; margin: 0; }
  .web-error-actions { display: flex; justify-content: center; margin: 14px 0 10px; }
  .cta {
    min-height: 46px; min-width: 145px; padding: 14px 22px; border-radius: 999px;
    display: inline-flex; justify-content: center; align-items: center; gap: 8px;
    text-align: center; font-size: 14px; font-weight: 900; text-decoration: none;
    border: 1px solid transparent; transition: transform .15s, background .15s;
  }
  .cta:hover { transform: translateY(-2px); }
  .cta svg { width: 14px; height: 14px; fill: currentColor; }
  .cta-primary { color: #07141b; background: linear-gradient(135deg, #51efff, #00c4e0); box-shadow: 0 4px 24px #00e5ff25; }
  .cta-secondary { border-color: #3a677b; background: #17303e; color: #e4f6ff; }
  .web-error-footnote { color: #86aebe; font-size: 11px; margin: 0; }
  @media (max-width: 560px) {
    .web-error-panel { padding: 18px 16px; }
    .web-error-actions .cta { width: 100%; }
    .lock-badge { right: -4px; width: 42px; height: 42px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .cta { transition: none; } .cta:hover { transform: none; }
  }
</style>
</head>
<body>
  <div class="web-error-page">
    <section class="web-error-panel" role="alert">
      <img src="/assets/logos/puppy_clicker.png" alt="" width="56" height="56">
      <p class="eyebrow"><svg viewBox="0 0 512 512" aria-hidden="true"><path d="M256 224c-72 0-144 72-144 144 0 48 32 80 80 80 24 0 40-8 64-8s40 8 64 8c48 0 80-32 80-80 0-72-72-144-144-144zM96 112C61 112 32 145 32 192c0 47 29 80 64 80s64-33 64-80-29-80-64-80zm320 0c-35 0-64 33-64 80s29 80 64 80 64-33 64-80-29-80-64-80zM184 48c-35 0-56 37-56 80s21 80 56 80 56-37 56-80-21-80-56-80zm144 0c-35 0-56 37-56 80s21 80 56 80 56-37 56-80-21-80-56-80z"/></svg> PUPPY CLICKER · ERROR</p>
      <p class="web-error-code" aria-label="Error 403">403</p>
      <div class="guard-puppy">
        <img src="/assets/errors/lost-puppy.webp?v=2" alt="A puppy guarding a restricted area" width="104" height="104">
        <svg class="lock-badge" viewBox="0 0 100 100" role="img" aria-label="Locked — no entry">
          <circle cx="50" cy="50" r="44" fill="#122d3c" stroke="#ff2d55" stroke-width="9"/>
          <g fill="none" stroke="#b9f1ff" stroke-width="7" stroke-linecap="round">
            <path d="M36 46v-8a14 14 0 0 1 28 0v8"/>
          </g>
          <rect x="30" y="44" width="40" height="32" rx="7" fill="#51efff"/>
          <circle cx="50" cy="57" r="5.5" fill="#07141b"/>
          <rect x="47.4" y="57" width="5.2" height="10" rx="2.6" fill="#07141b"/>
          <line x1="20" y1="80" x2="80" y2="20" stroke="#ff2d55" stroke-width="10" stroke-linecap="round"/>
        </svg>
      </div>
      <h1>Access unavailable</h1>
      <p class="web-error-subtitle">This puppy is guarding a restricted area.</p>
      <p class="web-error-help">That part of Puppy Clicker isn&rsquo;t public. Head back home to continue.</p>
      <div class="web-error-actions">
        <a href="/" class="cta cta-primary"><svg viewBox="0 0 576 512" aria-hidden="true"><path d="M575.8 255.5c0 18-15 32.1-32 32.1h-32l.7 218.7c0 2.7-.2 5.4-.5 8.1V512H384V320c0-17.7-14.3-32-32-32H224c-17.7 0-32 14.3-32 32v192H64v-85.3c-.4-2.6-.5-5.5-.5-8.1L64.2 288H32c-18 0-32-14-32-32.1 0-9 3-17 10-24L266.4 8c7-7 15-8 22-8s15 2 21.9 8L565.7 231.5c7 7 10 15 10 24z"/></svg> Back to Home</a>
      </div>
      <p class="web-error-footnote">Error 403 · No private account data is displayed</p>
    </section>
  </div>
</body>
</html>
`;

export function restrictedResponse(method) {
  return new Response(method === "HEAD" ? null : RESTRICTED_HTML, {
    status: 403,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
