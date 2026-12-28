import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
const webLoading=read("private/src/components/WebLoading.jsx");
const layout=read("private/src/styles/shared/layout.css");
const animations=read("private/src/styles/shared/animations.css");
const preferences=read("private/src/game/web/preferences.js");
const browserSettings=read("private/src/pages/BrowserSettings.jsx");
const app=read("private/src/App.jsx");

test("verbose loading is off by default and toggleable in Browser Settings",()=>{
 assert.match(preferences,/verboseLoading:false/);
 assert.match(preferences,/'verboseLoading'\]/);
 assert.match(preferences,/name==='verboseLoading'\)return typeof value==='boolean'/);
 assert.match(browserSettings,/Verbose loading/);
 assert.match(browserSettings,/checked=\{prefs\.verboseLoading\}/);
 assert.match(browserSettings,/verbose loading steps percent/);
 assert.match(webLoading,/loadWebPreferences\(\)\.verboseLoading/);
});

test("per-screen registry covers the site screens",()=>{
 for(const screen of ["home","account","callback","admin","play","progress","puppies","pupdex","shop","rewards","care","gacha","casino","trade","chat","settings","redeem","donate","christmas","saving","page"])
  assert.match(webLoading,new RegExp("^  "+screen+":","m"),screen);
 assert.match(webLoading,/PUP_LOADING_SCREENS\.startup = PUP_LOADING_SCREENS\.play/);
 assert.match(app,/function loadingScreenFor\(page\)/);
});

test("bar never bounces back and forth",()=>{
 assert.doesNotMatch(layout,/pup-loading-slide/);
 assert.doesNotMatch(animations,/pup-loading-slide/);
 assert.doesNotMatch(layout,/infinite alternate/);
 assert.match(layout,/web-loading-sweep 1\.3s linear infinite/);
});

test("glass panel, logo animation, failed/ready edge pulses",()=>{
 assert.match(layout,/backdrop-filter:blur\(22px\) saturate\(1\.55\)/);
 assert.match(layout,/web-loading-logo-bob/);
 assert.match(layout,/web-loading-sheen/);
 assert.match(layout,/\.web-loading-error::before\{[^}]*animation:web-loading-page-flash 1\.5s ease-in-out \.45s infinite/);
 assert.match(layout,/\.web-loading-error \.web-loading-panel\{[^}]*web-loading-card-flash \.9s ease-in-out infinite/);
 assert.match(layout,/\.web-loading-ready::before/);
 assert.match(layout,/prefers-reduced-motion:reduce/);
 assert.match(layout,/data-puppy-performance="battery_saver"/);
});

test("verbose diagnostics and error surface exist, simple stays default",()=>{
 assert.match(webLoading,/Copy diagnostics/);
 assert.match(webLoading,/web-loading-log/);
 assert.match(webLoading,/error\.supportRef/);
 assert.match(webLoading,/onRetry/);
});

test("crash recovery: stale chunks reload with cooldown, loader cannot crash on storage",()=>{
 const main=read("private/src/main.jsx");
 const boundary=read("private/src/game/src/production/PuppyErrorBoundary.jsx");
 const game=read("private/src/game/App.jsx");
 assert.match(main,/vite:preloadError/);
 assert.match(main,/claimStaleChunkReload/);
 assert.match(boundary,/isStaleChunkError/);
 assert.match(boundary,/claimStaleChunkReload/);
 assert.match(boundary,/retryIndex>=1/);
 assert.match(webLoading,/const readVerbose/);
 assert.match(game,/Array\.isArray\(g\.unlockedPuppies\)/);
 assert.match(game,/Array\.isArray\(g\.favoritePuppies\)/);
});
