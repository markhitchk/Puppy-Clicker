import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

// Phase 9 replaced the game tree's web-<i>-vs-Android-emoji icon
// branches with the shared GameIcon component, which resolves names
// through the GAME_ICONS registry in GameIcon.jsx. If a screen ever
// asks for an icon the registry lacks, GameIcon silently falls back to
// fa-paw — these tests make that a loud failure instead: every fa-*
// name used by the migrated surfaces must be registered, and every
// registered name must be a real icon in
// @fortawesome/free-solid-svg-icons 6.5.2 (the version the website's
// CDN stylesheet serves, so web and app draw identical glyphs).
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const gameIcon=read("src/game/src/components/GameIcon.jsx");
const registryKeys=new Set([...gameIcon.matchAll(/"(fa-[a-z0-9-]+)":fa[A-Z]/g)].map(m=>m[1]));

test("GameIcon registry covers every icon the migrated surfaces use",()=>{
 assert.ok(registryKeys.size>=100,"registry should hold the full migrated set");
 // Every shared-tree surface plus the emoji-to-FA map: any fa-* name
 // they reference must resolve in the registry, or GameIcon would
 // silently draw fa-paw on Android.
 for(const path of [
  "src/game/App.jsx",
  "src/game/src/components/NotificationInbox.jsx",
  "src/game/src/components/SettingsScreen.jsx",
  "src/game/src/components/GameInventoryScreen.jsx",
  "src/game/src/components/PuppyDetailsDialog.jsx",
  "src/game/src/components/PuppyExchangeScreen.jsx",
  "src/game/src/components/AccountDetailsScreen.jsx",
  "src/game/src/components/DangerHoldDialog.jsx",
  "src/game/src/components/LuckyWheelV6.jsx",
  "src/game/src/components/PlinkoV6.jsx",
  "src/game/src/components/RouletteV6.jsx",
  "src/game/src/components/ScratchersV6.jsx",
  "src/game/src/components/SlotsV6.jsx",
  "src/game/src/production/AccountOnboarding.jsx",
  "src/game/src/production/BetaAccountEntry.jsx",
  "src/game/src/production/ProductionEntry.jsx",
  "src/game/src/production/PuppyQueueRoom.jsx",
  "src/game/web/AccountGate.jsx",
  "src/game/web/WebsiteDesign.jsx",
  "src/game/web/PuppyArtwork.jsx",
  "src/components/emojiFaIcons.js",
 ]){
  const source=read(path);
  const used=new Set([...source.matchAll(/["'(]fa-([a-z0-9-]+)["')]/g)].map(m=>"fa-"+m[1]));
  // Desktop-only chrome and the web-only CelebrationBurst read their
  // names from these same maps, so App.jsx's full set must resolve.
  for(const name of used)assert.ok(registryKeys.has(name),path+" uses "+name+" but GameIcon has no registry entry for it");
 }
});

test("every registered icon exists in @fortawesome/free-solid-svg-icons with a glyph",async()=>{
 for(const name of registryKeys){
  const camel="fa"+name.slice(3).replace(/(^|-)([a-z0-9])/g,(_,__,ch)=>ch.toUpperCase());
  const mod=await import("@fortawesome/free-solid-svg-icons/"+camel).catch(()=>null);
  const definition=mod?.[camel]||mod?.default;
  assert.ok(definition,"missing package icon for "+name+" ("+camel+")");
  assert.equal(definition.iconName,name.slice(3));
  assert.match(definition.icon[3],/^[0-9a-f]+$/i,"no unicode glyph for "+name);
 }
});

test("GameIcon renders the FA font glyph on native and the same <i> as before on web",()=>{
 assert.match(gameIcon,/Platform\.OS==="web"\)return <i className=\{\(regular\?"fa-regular ":"fas "\)\+/);
 assert.match(gameIcon,/fontFamily:regular\?FA_REGULAR_FONT_FAMILY:FA_FONT_FAMILY/);
 assert.match(gameIcon,/export const FA_FONT_FAMILY="FontAwesome6Free-Solid"/);
 assert.match(gameIcon,/export const FA_REGULAR_FONT_FAMILY="FontAwesome6Free-Regular"/);
 // The Expo entry loads the matching font files before mounting the game.
 const entry=read("mobile/App.jsx");
 assert.match(entry,/useFonts/);
 assert.match(entry,/FontAwesome6Free-Solid/);
 assert.match(entry,/@fortawesome\/fontawesome-free\/webfonts\/fa-solid-900\.ttf/);
 assert.match(entry,/FontAwesome6Free-Regular/);
 assert.match(entry,/@fortawesome\/fontawesome-free\/webfonts\/fa-regular-400\.ttf/);
 assert.match(entry,/<NativeApp \/>/);
});

test("GameEmojiIcon imports faIconForEmoji (Shop/Rewards PUPPY-CRASH-902 regression)",()=>{
 // GameEmojiIcon called faIconForEmoji without importing it, so every
 // signed-in screen rendering catalog emoji icons (Shop, Rewards)
 // threw ReferenceError into the 902 boundary. The name must be
 // imported, not merely mentioned in a comment.
 assert.match(gameIcon,/import \{faIconForEmoji\} from "\.\.\/\.\.\/\.\.\/components\/emojiFaIcons\.js";/);
 assert.match(gameIcon,/faIconForEmoji\(emoji,fallback\)/);
});
