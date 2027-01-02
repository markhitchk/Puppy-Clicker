// Dynamic roster sync — runs automatically at the start of `npm run build`
// and `npm run dev` (see package.json). Source of truth: the manifests in
// /assets (assets/v1, assets/v2, assets/test, assets/discord_rewards).
//
// To add a puppy: drop the PNG into the right assets/<group> folder and add
// one entry to that folder's manifest.json, then push. This script copies
// the art into public/assets, regenerates src/data/roster.js, refreshes
// src/data/redeem-codes.json, mobile/assets.js and
// docs/parity/asset-manifest.json, and regenerates the shared game tree's
// bundled roster (src/game/src/engine/bundledRoster.js,
// src/game/src/engine/rosterV6.js, src/game/src/assets/puppies.js)
// — no other files need hand-editing.
//
// (Replaces the old workflow of running scripts/sync-assets.mjs against a
// separate Kotlin checkout; the logic mirrors that script, sourced from
// this repo's own /assets folder.)
import { readFile, writeFile, mkdir, cp, readdir, copyFile, stat, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const srcAssets = path.join(root, "assets");
const out = path.join(root, "public/assets");
await mkdir(out, { recursive: true });

// 1. Copy artwork folders + loose files from /assets into /public/assets.
// Never let a zero-byte source file overwrite a good public copy: a
// truncated asset in /assets (e.g. logos/PupEye.png) must not break the
// deployed site on every build.
const keepCopiedFile = async (src) => {
  // Build side-files are not public: readmes and asset id lists stay in
  // assets/ and never reach public/assets. Manifests and monthly reward
  // JSON are copied on purpose — the game fetches those at runtime.
  if (/\.(md|txt|readme)$/i.test(path.basename(src))) return false;
  // Retired paw_*.svg cursor pack: replaced by puppy_pointer_*.svg.
  // Keep it out of public even while the sources await repo deletion.
  if (/^paw_(default|hover|click|text|link|drag|disabled|casino)\.svg$/i.test(path.basename(src))) return false;
  try {
    const info = await stat(src);
    return !info.isFile() || info.size > 0;
  } catch {
    return true;
  }
};
for (const folder of ["v1", "v2", "test", "discord_rewards", "logos", "cursors", "rewards", "girl", "errors"]) {
  const from = path.join(srcAssets, folder);
  if (existsSync(from)) await cp(from, path.join(out, folder), { recursive: true, filter: keepCopiedFile });
}
for (const file of ["pup_coin.png"]) {
  const from = path.join(srcAssets, file);
  if (existsSync(from) && (await keepCopiedFile(from))) await cp(from, path.join(out, file));
}
// assets/redeem-codes.json is NOT public: it holds every code hash/reward.
// Never copy it into public/assets (that served it at /assets/redeem-codes.json),
// and drop any stale copy a previous build left there.
await rm(path.join(out, "redeem-codes.json"), { force: true });
// Same for stale side-file copies from before the filter above existed.
for (const stale of [
  "v1/asset_ids.txt",
  "v2/asset_ids.txt",
  "discord_rewards/asset_ids.txt",
  "cursors/README.md",
  // Retired paw_*.svg cursor pack + its sized variants.
  ...["paw_default","paw_hover","paw_click","paw_text","paw_link","paw_drag","paw_disabled","paw_casino"].flatMap(
    (name) => [`cursors/${name}.svg`, ...[24,32,40,48,56,64,72,80,88,96].map((px) => `cursors/sizes/${name}_${px}.svg`)],
  ),
  "rewards/README.md",
  "logos/logos.readme",
]) {
  await rm(path.join(out, stale), { force: true });
}

// 2. Regenerate src/data/roster.js from the group manifests.
// Girl versions are variants of an existing puppy, never roster entries of
// their own: assets/girl/manifest.json maps a base asset_id to a girl PNG in
// assets/girl, and the matching roster entry gains a girlImage field.
const girlByBase = new Map();
const girlManifestPath = path.join(srcAssets, "girl", "manifest.json");
if (existsSync(girlManifestPath)) {
  const girlManifest = JSON.parse(await readFile(girlManifestPath, "utf8"));
  for (const g of Array.isArray(girlManifest) ? girlManifest : girlManifest.puppies || []) {
    if (g && g.base_asset_id && (g.file || g.filename)) girlByBase.set(g.base_asset_id, g.file || g.filename);
  }
}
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
      girlImage: girlByBase.has(item.asset_id) ? `/assets/girl/${girlByBase.get(item.asset_id)}` : null,
      personality: item.personality || null,
      funFact: item.fun_fact || null,
      favorite: item.favorite_thing || null,
      emoji: item.emoji || null,
      description: item.description || null,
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
        `  {\n    id: ${q(p.id)},\n    name: ${q(p.name)},\n    number: ${p.number},\n    group: ${q(p.group)},\n    redeemOnly: ${p.redeemOnly},\n    image: ${q(p.image)},\n${p.girlImage ? `    girlImage: ${q(p.girlImage)},\n` : ""}${p.personality ? `    personality: ${q(p.personality)},\n    funFact: ${q(p.funFact)},\n    favorite: ${q(p.favorite)},\n` : ""}  },`,
    )
    .join("\n") +
  "\n];\n";
await mkdir(path.join(root, "private/src/data"), { recursive: true });
await writeFile(path.join(root, "private/src/data/roster.js"), rosterJs);

// 3. Keep src/data/redeem-codes.json in step with assets/redeem-codes.json.
//    Read straight from assets/ — the public copy no longer exists (see above).
const redeemSrc = path.join(srcAssets, "redeem-codes.json");
if (existsSync(redeemSrc)) await copyFile(redeemSrc, path.join(root, "private/src/data/redeem-codes.json"));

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
await mkdir(path.join(root, "private/mobile"), { recursive: true });
await writeFile(
  path.join(root, "private/mobile/assets.js"),
  "// Original Kotlin artwork, statically bundled by Metro.\nexport const assets={\n" +
    files
      .map(
        (file) =>
          JSON.stringify("/assets/" + path.relative(out, file)) +
          ":require(" +
          JSON.stringify("../../" + path.relative(root, file)) +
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
      const prev = JSON.parse(await readFile(path.join(root, "private/docs/parity/asset-manifest.json"), "utf8"));
      sourceCommit = prev.sourceCommit || "unknown";
    } catch {
      sourceCommit = "unknown";
    }
  }
}
await mkdir(path.join(root, "private/docs/parity"), { recursive: true });
await writeFile(
  path.join(root, "private/docs/parity/asset-manifest.json"),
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
// 5. Regenerate the shared game tree's bundled roster from the same data, so
//    a first-run or offline app ships the full roster instead of only the
//    legacy subset. Fallbacks mirror dynamicRoster.js's remote-manifest
//    parser (same emoji defaults, same description shape) so bundled and
//    downloaded entries agree; the remote merge still layers over this base.
const GROUP_META = {
  v1: { title: "V1 Puppies", order: 1 },
  v2: { title: "V2 Puppies", order: 2 },
  discord_rewards: { title: "Discord Rewards", order: 3 },
  test: { title: "Test Puppies", order: 2147483647 },
};
const groupMeta = (group) =>
  GROUP_META[group] || { title: group.toUpperCase() + " Puppies", order: Number(group.slice(1)) || 99 };
const emojiOf = (p) => p.emoji || (p.group === "test" ? "🧪" : p.group === "discord_rewards" ? "💬" : "🐾");
const descriptionOf = (p) =>
  p.description || p.personality || groupMeta(p.group).title.replace(/ Puppies$/, "") + " roster puppy.";
const storyFields = (p) =>
  p.personality ? { personality: p.personality, funFact: p.funFact, favorite: p.favorite } : {};

// 5a. Bundled merge base for the native engine (dynamicRoster.mergeRoster
//     layers the downloaded manifests over this). The two test puppies are
//     NOT emitted here: game.js appends its KOTLIN_FREE_TEST_PUPPIES
//     constants, whose exact fields the guest gacha preview eligibility
//     was ported against.
const bundled = puppies
  .filter((p) => p.group !== "test")
  .map((p) => ({
    id: p.id,
    name: p.name,
    number: p.number,
    image: p.image,
    ...(p.girlImage ? { girlImage: p.girlImage } : {}),
    groupId: p.group,
    groupTitle: groupMeta(p.group).title,
    groupOrder: groupMeta(p.group).order,
    free: !p.redeemOnly,
    redeemOnly: p.redeemOnly,
    emoji: emojiOf(p),
    description: descriptionOf(p),
    ...storyFields(p),
  }));
await mkdir(path.join(root, "private/src/game/src/engine"), { recursive: true });
await writeFile(
  path.join(root, "private/src/game/src/engine/bundledRoster.js"),
  "// Generated from the asset manifests in /assets by scripts/gen-roster.mjs. Do not edit by hand.\n" +
    "// Bundled base roster for the shared game tree: every puppy ships with the\n" +
    "// app/website bundle so the full roster is available on first run and\n" +
    "// offline. dynamicRoster.mergeRoster layers downloaded manifest updates\n" +
    "// over these entries by id. Test puppies are appended by game.js from its\n" +
    "// KOTLIN_FREE_TEST_PUPPIES constants instead of being emitted here.\n" +
    "export const BUNDLED_ROSTER=[\n" +
    bundled.map((p) => " " + JSON.stringify(p) + ",").join("\n") +
    "\n];\n",
);

// 5b. Legacy metadata overlay (names/emoji/descriptions) for the website
//     collection screens and share previews, covering every puppy. The
//     display name drops any \" / Variant\" suffix, matching the convention
//     game.js applies when a puppy is equipped.
const legacy = puppies.map((p) => ({
  id: p.id,
  name: p.name.split(" / ")[0],
  emoji: emojiOf(p),
  description: descriptionOf(p),
  redeemOnly: p.redeemOnly,
  group: p.group,
  ...storyFields(p),
}));
const legacyTail = `export const LEGACY_V6_IDS=new Set(LEGACY_V6_PUPPIES.map(p=>p.id));
export function legacyRosterSections(registry=[]){
 const images=new Map(registry.map(p=>[p.id,p]));
 const mapped=LEGACY_V6_PUPPIES.map(p=>({...images.get(p.id),...p,image:images.get(p.id)?.image}));
 return [
  {id:'v1',title:'V1 Puppies',items:mapped.filter(p=>p.group==='v1')},
  {id:'v2',title:'V2 Puppies',items:mapped.filter(p=>p.group==='v2'||p.group==='discord_rewards')}
 ];
}
export const unlockedLegacyCount=owned=>LEGACY_V6_PUPPIES.filter(p=>owned.includes(p.id)).length;
export function canEquipLegacyPuppy(owned,id){return LEGACY_V6_IDS.has(id)&&owned.includes(id);}
`;
await writeFile(
  path.join(root, "private/src/game/src/engine/rosterV6.js"),
  "// Generated from the asset manifests in /assets by scripts/gen-roster.mjs. Do not edit by hand.\n" +
    "// Puppy identity metadata (display name, emoji, description) for every\n" +
    "// puppy in the roster, used by the collection screens and share previews.\n" +
    "// Curated emoji/description copy lives in the manifests themselves.\n" +
    "export const LEGACY_V6_PUPPIES=Object.freeze([\n" +
    legacy
      .map((p) => JSON.stringify(p, null, 2).split("\n").map((line) => "  " + line).join("\n") + ",")
      .join("\n") +
    "\n]);\n" +
    legacyTail,
);

// 5c. Native artwork map: one local /assets entry per puppy, in roster
//     order. On the web these resolve from public/assets; the Expo app
//     resolves the same paths through mobile/assets.js (generated above).
await mkdir(path.join(root, "private/src/game/src/assets"), { recursive: true });
await writeFile(
  path.join(root, "private/src/game/src/assets/puppies.js"),
  "// Generated from the asset manifests in /assets by scripts/gen-roster.mjs. Do not edit by hand.\n" +
    "/* Original artwork, with Kotlin legacy-matte cleanup applied during asset preparation. */\n" +
    "export const PUPPY_IMAGES={\n" +
    puppies.map((p) => `  ${p.id}:({uri:${q(p.image)}})`).join(",\n") +
    "\n};\n",
);

console.log(`[gen-roster] Synced ${puppies.length} puppies and ${files.length} image assets.`);
