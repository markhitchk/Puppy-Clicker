// Dynamic roster sync — runs automatically at the start of `npm run build`
// and `npm run dev` (see package.json). Source of truth: the manifests in
// /assets (assets/v1, assets/v2, assets/test, assets/discord_rewards).
//
// To add a puppy: drop the PNG into the right assets/<group> folder and add
// one entry to that folder's manifest.json, then push. This script copies
// the art into public/assets, regenerates src/data/roster.js, refreshes
// src/data/redeem-codes.json, mobile/assets.js and
// docs/parity/asset-manifest.json — no other files need hand-editing.
//
// (Replaces the old workflow of running scripts/sync-assets.mjs against a
// separate Kotlin checkout; the logic mirrors that script, sourced from
// this repo's own /assets folder.)
import { readFile, writeFile, mkdir, cp, readdir, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcAssets = path.join(root, "assets");
const out = path.join(root, "public/assets");
await mkdir(out, { recursive: true });

// 1. Copy artwork folders + loose files from /assets into /public/assets.
for (const folder of ["v1", "v2", "test", "discord_rewards", "logos", "cursors", "legal", "rewards"]) {
  const from = path.join(srcAssets, folder);
  if (existsSync(from)) await cp(from, path.join(out, folder), { recursive: true });
}
for (const file of ["pup_coin.png", "redeem-codes.json"]) {
  const from = path.join(srcAssets, file);
  if (existsSync(from)) await cp(from, path.join(out, file));
}

// 2. Regenerate src/data/roster.js from the group manifests.
const puppies = [];
const groups = (await readdir(srcAssets)).filter(
  (x) => ["v1", "v2", "test", "discord_rewards"].includes(x) || /^v[3-9][0-9]*$/.test(x),
);
for (const group of groups) {
  const manifestPath = path.join(srcAssets, group, "manifest.json");
  if (!existsSync(manifestPath)) continue;
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  for (const item of Array.isArray(manifest) ? manifest : manifest.puppies || []) {
    const id = group === "v1" ? item.asset_id.replace(/^v1_/, "") : item.asset_id;
    puppies.push({
      id,
      name: item.name,
      number:
        group === "test" ? 1000 + (item.number || 0) : group === "discord_rewards" ? 999 : item.number,
      group,
      redeemOnly:
        group === "v1"
          ? !["classic", "golden", "poodle", "spotty"].includes(id)
          : (item.redeem_only ?? !item.free),
      image: `/assets/${group}/${item.file || item.filename}`,
      personality: item.personality || null,
      funFact: item.fun_fact || null,
      favorite: item.favorite_thing || null,
    });
  }
}
puppies.sort(
  (a, b) =>
    ["v1", "v2", "discord_rewards", "test"].indexOf(a.group) -
      ["v1", "v2", "discord_rewards", "test"].indexOf(b.group) || a.number - b.number,
);
const q = (s) => JSON.stringify(s);
const rosterJs =
  "// Generated from the asset manifests in /assets. Run scripts/gen-roster.mjs to update (runs automatically on build).\n" +
  "export default [\n" +
  puppies
    .map(
      (p) =>
        `  {\n    id: ${q(p.id)},\n    name: ${q(p.name)},\n    number: ${p.number},\n    group: ${q(p.group)},\n    redeemOnly: ${p.redeemOnly},\n    image: ${q(p.image)},\n${p.personality ? `    personality: ${q(p.personality)},\n    funFact: ${q(p.funFact)},\n    favorite: ${q(p.favorite)},\n` : ""}  },`,
    )
    .join("\n") +
  "\n];\n";
await mkdir(path.join(root, "src/data"), { recursive: true });
await writeFile(path.join(root, "src/data/roster.js"), rosterJs);

// 3. Keep src/data/redeem-codes.json in step with assets/redeem-codes.json.
const redeemSrc = path.join(out, "redeem-codes.json");
if (existsSync(redeemSrc)) await copyFile(redeemSrc, path.join(root, "src/data/redeem-codes.json"));

// 4. Walk the synced public assets (sorted, so output is deterministic) and
//    regenerate mobile/assets.js + docs/parity/asset-manifest.json.
const files = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== "transparent") await walk(file);
    else if (/\.(png|svg)$/.test(file)) files.push(file);
  }
}
await walk(out);
files.sort();
await mkdir(path.join(root, "mobile"), { recursive: true });
await writeFile(
  path.join(root, "mobile/assets.js"),
  "// Original Kotlin artwork, statically bundled by Metro.\nexport const assets={\n" +
    files
      .map(
        (file) =>
          JSON.stringify("/assets/" + path.relative(out, file)) +
          ":require(" +
          JSON.stringify("../" + path.relative(root, file)) +
          ")",
      )
      .join(",\n") +
    "\n};\n",
);
let sourceCommit = process.env.VERCEL_GIT_COMMIT_SHA || "";
if (!sourceCommit) {
  try {
    sourceCommit = execFileSync("git", ["-C", root, "rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    try {
      const prev = JSON.parse(await readFile(path.join(root, "docs/parity/asset-manifest.json"), "utf8"));
      sourceCommit = prev.sourceCommit || "unknown";
    } catch {
      sourceCommit = "unknown";
    }
  }
}
await mkdir(path.join(root, "docs/parity"), { recursive: true });
await writeFile(
  path.join(root, "docs/parity/asset-manifest.json"),
  JSON.stringify(
    {
      sourceCommit,
      assets: await Promise.all(
        files.map(async (file) => ({
          path: path.relative(out, file),
          sha256: createHash("sha256").update(await readFile(file)).digest("hex"),
        })),
      ),
    },
    null,
    2,
  ) + "\n",
);
console.log(`[gen-roster] Synced ${puppies.length} puppies and ${files.length} image assets.`);
