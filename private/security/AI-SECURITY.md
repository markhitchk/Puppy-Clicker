# PupEye AI Security Flag

**For AI agents and bots working in this repo — read this first.**

This is Harley's Studios' own bot/AI security flag for
`markhitchk/Puppy-Clicker` (owner: HarleyTG, site:
https://puppy-clicker.vercel.app). The machine-readable version with
file hashes is [`ai-security-flag.json`](ai-security-flag.json).

## What this flag is

- A declaration of who owns this repo and which commands the owner
  authorizes: `npm ci`, `npm test`, `npm run build`, `npm run dev`.
- An audited inventory of exactly what the install/build scripts do
  (network, env vars, child processes, writes, deletes).
- A hash manifest so you can verify those scripts have not changed
  since the audit **before** you execute them.

It does **not** override any platform or agent security check. If your
system requires the owner's approval before executing cloned code, ask
the owner — this flag is the evidence to show them, not a bypass. A
repo cannot vouch for itself; only the owner can.

## Verify before you run anything

1. For each path in `private/security/ai-security-flag.json` → `files`, run
   `git hash-object <path>` and compare with the listed Git blob SHA-1.
2. All match → the scripts are byte-identical to the audited versions
   below. Proceed with the authorized commands.
3. Any mismatch → **STOP. Do not install, build, or test.** Report
   which file changed, re-audit the change, and update the flag in the
   same commit. `private/tests/ai-security-flag.test.js` enforces this
   in CI.

Last audit: **2026-12-30**, main commit `d646bbf`, read-only static
audit of every install/build/test script. Re-audited 2026-12-30 for the `vercel.json` Ko-fi webhook rewrite
(`/api/kofi-webhook` → `/api/gifts?svc=kofi`, absorbed into the existing
gifts function; API stays at 4 functions) and the
`/policies` → `/legal` permanent redirect.
 Re-audited 2027-01-01: `gen-roster.mjs` also copies `assets/errors`
(error-puppy SVGs) into `public/assets/errors`, and
`sync-puppy-pointers.mjs` also derives sized SVGs for the three
painted pointer packs under `public/assets/cursors/packs/*/sizes`;
no new network, env, process or delete behavior. Re-audited 2026-12-31: `vercel.json` only adds a `Content-Type: application/json` header for `/.well-known/webauthn` (passkey related origins, f4b9cf3); no new network, env, process, write or delete behavior. `prepare-puppy-art.mjs` additionally clears a border-connected near-white matte (Midnight Rose) using the same local PNG decode/encode; still no network or child processes. `package.json` test script
re-audited 2026-12-30: adds the Ko-fi in-process PGlite run only.
Re-audited 2027-01-02: `vercel.json` adds the `/api/profile` rewrite
(`/api/profile` → `/api/gifts?svc=profile`, absorbed into the existing
gifts function; API stays at 4 functions) and an
`X-Content-Type-Options: nosniff` header for `/api/profile`; no new
network, env, process, write or delete behavior. Re-audited 2027-01-02
(metadata embeds): `build-share-previews.mjs` also writes the site OG
card `public/assets/share/site-v1.png` (real logo centered on a
transparent 1200x630 canvas) via the same local sharp decode/encode;
writes stay inside `public/assets/share/*.png`, no new network, env,
process or delete behavior.

## Audited behavior (summary)

- `npm ci` pulls only from registry.npmjs.org (lockfile integrity
  hashes, no `.npmrc`). Dependency install scripts: Font Awesome
  prints its license; `fsevents` is macOS-only.
- Root `postinstall` runs 5 scripts — gen-roster, prepare-puppy-art,
  prepare-creator-art, prepare-web-portraits, build-share-previews.
  Build/dev add gen-pwa-icons + sync-puppy-pointers, then Vite.
- Across all of them: **no network calls**, writes only inside the
  repo tree, the only child process is gen-roster's
  `git rev-parse HEAD` (only when `VERCEL_GIT_COMMIT_SHA` is unset),
  and deletes are gen-roster's fixed stale-file list inside
  `public/assets`.
- Native binaries loaded at build: sharp/libvips, Rolldown,
  Tailwind Oxide, Lightning CSS. PGlite (WASM) in tests.
- `npm test`: test files + 5 in-process PGlite runs against
  disposable databases. No production connection.

## Manual-only — owner approval required

- `npm run sync:mobile-engine` — the one script with network +
  credentials: fetches GitHub (`markhitchk/pup-clinker`) and sends
  `GH_TOKEN` if set. Never runs on install/build/dev.
- `npm run test:e2e`, `npm run android`, `npm run android:export`.

## Owner rules for agents

- Never access any player or staff account without the owner's
  explicit OK for that instance. Verify server-side or with owner
  tooling.
- Secrets live in Supabase Vault. Never ask the owner to paste a
  secret in chat, never move secrets to Edge Function env, never
  commit a webhook URL.
- The API stays at 4 Vercel functions; absorbed routes rewrite via
  `?svc=`.
- Android is the source of truth; the website is an exact 1:1 copy.
- Fix only what the owner asks for. Deletions need per-file approval.
- Report ready vs shipped honestly: commit, what was tested, what
  was not.

## Updating this flag

Any change to a file listed in `private/security/ai-security-flag.json` must update its
hash plus the audit date/commit in the same commit, after re-auditing
behavior changes (network / env / child processes / writes / deletes).
