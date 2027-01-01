import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("shared puppy GIF assets cover all 101 puppies", () => {
  const ids = JSON.parse(read("src/lib/puppyGifManifest.json"));
  const manifest = JSON.parse(read("../public/assets/puppies-gif/manifest.json"));
  const files = readdirSync(new URL("../../public/assets/puppies-gif", import.meta.url))
    .filter((name) => name.endsWith(".gif"))
    .map((name) => name.replace(/\.gif$/, ""))
    .sort();
  assert.equal(ids.length, 101);
  assert.equal(manifest.count, 101);
  assert.deepEqual(files, [...ids].sort());
  for (const id of ids) {
    const bytes = readFileSync(
      new URL("../../public/assets/puppies-gif/" + id + ".gif", import.meta.url),
    );
    assert.equal(bytes.subarray(0, 6).toString("ascii"), "GIF89a", id);
    assert.ok(bytes.length > 10000, id);
  }
});

test("roster, PupDex and inventory cards use the shared GIF assets", () => {
  // One collection card serves the game roster, the public PupDex and the
  // web inventory; the in-game inventory uses the same helper on web.
  const card = read("src/components/PuppyCollectionCard.jsx");
  // Animated GIFs were removed from collection cards (62cd890); cards now
  // render the shared responsive PuppyArtwork portraits.
  assert.match(card, /<PuppyArtwork /);
  assert.doesNotMatch(card, /puppyGifUri/);
  const inventory = read("src/game/src/components/GameInventoryScreen.jsx");
  assert.match(inventory, /<PuppyArtwork puppy=/);
  assert.doesNotMatch(inventory, /puppyGifUri/);
  const helper = read("src/lib/puppyGif.js");
  assert.match(helper, /\/assets\/puppies-gif\//);
  // Girl variants keep their static artwork instead of a missing GIF.
  assert.match(helper, /\/assets\/girl\//);
});
