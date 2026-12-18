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

const RESTRICTED_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Restricted area — Puppy Clicker</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100svh; display: grid; place-items: center;
    padding: 24px; color: #eafcff; text-align: center;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    background: radial-gradient(120% 120% at 50% 0%, #123a5c 0%, #07182b 55%, #030b16 100%);
  }
  .card {
    max-width: 440px; width: 100%; padding: 36px 28px 30px;
    background: rgba(10, 32, 54, 0.55); border: 1px solid rgba(0, 255, 255, 0.35);
    border-radius: 24px; box-shadow: 0 0 42px rgba(0, 255, 255, 0.14), inset 0 1px 0 rgba(255,255,255,0.12);
    backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  }
  img { width: 132px; height: auto; margin: 0 auto 8px; display: block; }
  .code {
    display: inline-block; padding: 4px 14px; border-radius: 999px;
    border: 1px solid rgba(0, 255, 255, 0.5); color: #00ffff;
    font-size: 13px; font-weight: 700; letter-spacing: 0.14em;
  }
  h1 { margin: 16px 0 10px; font-size: 30px; line-height: 1.15; }
  p { margin: 0 0 26px; color: #b9d9ea; line-height: 1.55; font-size: 16px; }
  .actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  a.btn {
    padding: 12px 22px; border-radius: 14px; font-weight: 700; font-size: 16px;
    text-decoration: none; color: #03222e;
    background: linear-gradient(180deg, #5ff7ff, #00cfe8);
    box-shadow: 0 6px 22px rgba(0, 207, 232, 0.35);
  }
  a.btn.secondary {
    color: #aef6ff; background: rgba(6, 26, 44, 0.7);
    border: 1px solid rgba(0, 255, 255, 0.45); box-shadow: none;
  }
</style>
</head>
<body>
  <main class="card">
    <img src="/assets/errors/lost-puppy.webp" alt="">
    <span class="code">403 · RESTRICTED</span>
    <h1>This area is restricted</h1>
    <p>That part of Puppy Clicker isn&rsquo;t public, so there&rsquo;s nothing to see here. The puppies, on the other hand, are very public.</p>
    <div class="actions">
      <a class="btn" href="/play">Play Puppy Clicker</a>
      <a class="btn secondary" href="/">Home</a>
    </div>
  </main>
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
