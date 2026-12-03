import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("the website renders the original Android React Native PuppyApp, not the old UniversalApp",()=>{
 const app=read("src/App.jsx"),native=read("src/native/App.jsx");
 assert.match(app,/native\/App\.jsx/);
 assert.match(native,/export function PuppyApp/);
 for(const screen of ["PlayScreen","CareScreen","RosterScreen","ShopScreen","RewardsScreen","CasinoScreen","GachaScreen","PrestigeScreen"])
  assert.match(native,new RegExp(screen));
 assert.match(native,/window\.matchMedia\('\(min-width: 960px\)'\)/);
 assert.match(native,/mq\.addEventListener\('change', update\)/);
 assert.match(native,/GameProgressHeader/);
});
test("the Android Expo entry mounts the same game root as /play, not UniversalApp",()=>{
 const entry=read("mobile/App.jsx"),index=read("mobile/index.js");
 assert.match(index,/registerRootComponent\(App\)/);
 assert.match(entry,/from "\.\.\/src\/native\/App\.jsx"/);
 assert.match(entry,/<NativeApp\s*\/>/);
 assert.doesNotMatch(entry,/UniversalApp/);
});
test("real mobile game engine source has been copied with every major subsystem",()=>{
 const paths=["game.js","progression.js","blackjack.js","slotsV6.js","plinkoV6.js",
  "rouletteV6.js","wheelV6.js","shopV6.js","gacha.js","dynamicRoster.js","monthlyRewards.js"];
 for(const path of paths)assert.ok(existsSync(new URL("../src/native/src/engine/"+path,import.meta.url)),path);
 const hook=read("src/native/src/state/useGame.js");
 assert.match(hook,/projectKotlinCloudSave/);
 assert.match(hook,/action:"cloud-save-read"/);
 assert.match(hook,/action:"gameplay"/);
 assert.doesNotMatch(hook,/\.rpc\(["\x27]puppy_web_save_commit/);
});
test("browser source never requires untrusted native device identity",()=>{
 const gate=read("src/native/web/AccountGate.jsx");
 assert.match(gate,/beginPuppyDiscord/);
 assert.match(gate,/verifyPuppySession/);
 assert.doesNotMatch(gate,/signInWithOAuth/);
 assert.doesNotMatch(gate,/PuppyBetaAccount|Keystore|guestSave/);
});
