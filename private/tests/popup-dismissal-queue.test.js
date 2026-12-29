import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PlayerCache,memoryKv} from "../src/storage/playerCache.js";
import {PLAYER_CACHE_BY_ID} from "../src/storage/playerCacheRegistry.js";
import {claimPopup,releasePopup,activePopupOwner,resetPopupQueueForTests} from "../src/lib/popupQueue.js";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");

// Regression (2026-12-21): Player Cache v2 migration moved dismissal
// state into IndexedDB and deleted the legacy localStorage keys
// ("a cookie that isn't there anymore"). Sync reads taken before
// hydration missed the dismissal, so Getting started + the app
// banner both resurfaced and overlapped on /account.
test("dismissed popups stay dismissed across v1->v2 migration",async()=>{
 const legacy=memoryKv({
  "puppy-clicker:qol-onboarding:v1":JSON.stringify({done:["play"],dismissed:true}),
  "puppy_android_install_no_thanks_v1":"1",
  "puppy_android_install_last_seen_v1":"1800000000000",
 });
 const cache=new PlayerCache({kv:memoryKv(),legacyStorage:legacy});
 await cache.hydrate();
 const result=await cache.migrateLegacy();
 assert.ok(result.migrated.includes("qolOnboarding"));
 assert.ok(result.migrated.includes("androidBannerDismissed"));
 // Legacy keys are gone after migration...
 assert.equal(await legacy.get("puppy-clicker:qol-onboarding:v1"),null);
 assert.equal(await legacy.get("puppy_android_install_no_thanks_v1"),null);
 // ...and the dismissal itself survives in v2.
 assert.deepEqual(cache.getSync("qolOnboarding"),{done:["play"],dismissed:true});
 assert.equal(cache.getSync("androidBannerDismissed"),1); // legacy "1" JSON-parsed by migration
 // The migrated Android dismissal stays in v2, but the Web App offer
 // has its own keys: dismissing the old Android popup must not hide it.
 const {shouldShowWebAppInstall,WEB_APP_INSTALL_PERMANENTLY_DISMISSED}=await import("../src/lib/pwaInstall.js");
 assert.equal(shouldShowWebAppInstall({getItem:k=>k===WEB_APP_INSTALL_PERMANENTLY_DISMISSED?cache.getSync("webAppInstallDismissed"):null}),true);
 // Bootstrap mirror carries dismissals for first-paint sync reads.
 const snap=cache.syncMirrorSnapshot();
 assert.deepEqual(snap.qolOnboarding.value,{done:["play"],dismissed:true});
 assert.equal(snap.androidBannerDismissed.value,1);
});

test("dismissal entries are syncCritical and consent never purges them",()=>{
 for(const id of ["qolOnboarding","qolWhatsNewSeen","qolInstallDismissed",
  "qolPerfDismissed","androidBannerDismissed","androidBannerLastSeen",
  "webAppInstallDismissed","webAppInstallLastSeen"]){
  assert.equal(PLAYER_CACHE_BY_ID[id].syncCritical,true,id);
  assert.equal(PLAYER_CACHE_BY_ID[id].consent,null,id);
 }
});

test("both popups wait for cache init before deciding to show",()=>{
 const qol=read("src/components/QolNotices.jsx");
 assert.match(qol,/initPlayerCache\(\)\.then/);
 assert.match(qol,/setOnboarding\(onboardingState\(\)\);setCacheReady\(true\)/);
 assert.match(qol,/const activeNotice=!cacheReady\|\|!cookieChoiceMade\?null:/);
 const banner=read("src/components/WebAppInstallBanner.jsx");
 assert.match(banner,/initPlayerCache\(\)\.then\(\(\) => \{ if \(alive\) decide\(\); \}\)/);
 assert.ok(banner.indexOf("initPlayerCache()")<banner.indexOf("shouldShowWebAppInstall(bannerStorage)")||banner.includes("const decide"));
});

test("only one bottom popup at a time",()=>{
 resetPopupQueueForTests();
 assert.equal(claimPopup("qol-notices"),true);
 assert.equal(claimPopup("web-app-install"),false);
 assert.equal(activePopupOwner(),"qol-notices");
 assert.equal(releasePopup("web-app-install"),false);
 assert.equal(releasePopup("qol-notices"),true);
 assert.equal(claimPopup("web-app-install"),true);
 resetPopupQueueForTests();
 const qol=read("src/components/QolNotices.jsx");
 const banner=read("src/components/WebAppInstallBanner.jsx");
 assert.match(qol,/claimPopup\("qol-notices"\)/);
 assert.match(banner,/claimPopup\("web-app-install"\)/);
});

test("popups respect safe areas and never exceed the viewport",()=>{
 const qolCss=read("src/styles/shared/qol.css");
 assert.match(qolCss,/\.qol-notices\{[^}]*env\(safe-area-inset-bottom\)[^}]*max-height:calc\(100dvh/);
 const bannerCss=read("src/styles/shared/app-banner.css");
 assert.match(bannerCss,/max-height: calc\(100dvh - 24px - env\(safe-area-inset-bottom\)\)/);
});
