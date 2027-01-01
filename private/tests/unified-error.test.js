import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
const webError=read("private/src/components/WebError.jsx");
const layout=read("private/src/styles/shared/layout.css");
const restricted=read("private/src/lib/restrictedArea.js");
const errorPage=read("private/src/pages/WebErrorPage.jsx");
const banned=read("private/src/account/PupAccountBanned.jsx");
const gate=read("private/src/game/web/AccountGate.jsx");
const wall=read("private/src/components/InAppBrowserWall.jsx");
const app=read("private/src/App.jsx");

test("every error variant shares the loader glass + full red offset pulse",()=>{
 for(const variant of ["403","404","crash","offline","banned","auth","http","503"])
  assert.match(webError,new RegExp('"'+variant+'"'),variant);
 // One shared system: WebError renders the loader panel/error classes, so
 // card .9s + page 1.5s/.45s pulse timings are identical everywhere.
 assert.match(webError,/web-loading web-loading-error web-error-page/);
 assert.match(webError,/web-loading-panel web-error-panel/);
 // Page edge is viewport-fixed (not clipped by header/footer/content
 // column) and both pulses are !important so global reduced-motion
 // kill-switches cannot silently stop them (Mark: "isnt pulsing red").
 assert.match(layout,/\.web-loading-error::before\{[^}]*position:fixed;inset:0;z-index:99998;[^}]*animation:web-loading-page-flash 1\.5s ease-in-out \.45s infinite!important/);
 assert.match(layout,/\.web-loading-error \.web-loading-panel\{[^}]*web-loading-card-flash \.9s ease-in-out infinite!important/);
 assert.match(layout,/\.web-error-page\{position:relative;z-index:1;height:calc\(100vh - var\(--site-header-height,68px\)\);height:calc\(100dvh - var\(--site-header-height,68px\)\);[^}]*overflow:hidden\}/);
 assert.match(layout,/@keyframes web-loading-card-flash\{0%,100%\{border-color:/);
 assert.match(layout,/backdrop-filter:blur\(22px\) saturate\(1\.55\)/);
 // Static/inline mirrors carry the identical timings.
 assert.match(restricted,/position: fixed; inset: 0; z-index: 99998/);
 assert.match(restricted,/web-loading-card-flash \.9s ease-in-out infinite !important/);
 assert.match(restricted,/web-loading-page-flash 1\.5s ease-in-out \.45s infinite !important/);
 assert.match(wall,/\.pup-inapp-page-flash\{position:fixed;inset:0;z-index:99998;[^}]*pup-error-page-flash 1\.5s ease-in-out \.45s infinite!important/);
 assert.match(wall,/\.pup-inapp-card\{animation:pup-error-card-flash \.9s ease-in-out infinite!important\}/);
 assert.match(wall,/className="pup-inapp-card"/);
 // Error pulse is exempt from reduced-motion animation:none rules.
 assert.doesNotMatch(layout,/\.web-loading-error::before,\.web-loading-ready::before\{animation:none/);
 assert.doesNotMatch(restricted,/\.web-error-panel \{ animation: none; \}/);
});

test("exactly one button on every error screen: site Home (Mark)",()=>{
 // Shared component renders the single Home button; no retry/actions/copy.
 assert.equal((webError.match(/\/> Back to Home<\/a>/g)||[]).length,1);
 // VPN screen exception (Mark, 2026-12-28): its single button is Check again.
 assert.equal((webError.match(/\/> Check again<\/button>/g)||[]).length,1);
 assert.match(webError,/variant==="vpn"/);
 assert.match(webError,/href="\/" className="cta cta-primary web-error-home"/);
 assert.doesNotMatch(webError,/onRetry|web-loading-copy|Copy diagnostics|\{actions\}/);
 // Callers pass no extra actions/buttons/links.
 for(const src of [errorPage,banned])
  assert.doesNotMatch(src,/actions=\{|onRetry=|Check ban status|Account recovery|Return to sign-in/);
 // Auth modals in AccountGate pass no actions/retry either (recovery links
 // elsewhere in the gate are sign-in page chrome, not error screens).
 assert.doesNotMatch(gate,/actions=\{|onRetry=|Return to sign-in|Close and retry/);
 assert.doesNotMatch(errorPage,/notFoundSuggestions|Search the site/);
 assert.doesNotMatch(banned,/ConfirmSignOut|Sign out/);
 // Static 403 + in-app wall mirrors: one anchor, no buttons.
 assert.equal((restricted.match(/<a href=/g)||[]).length,1);
 assert.match(restricted,/href="\/" class="cta cta-primary"/);
 assert.doesNotMatch(restricted,/Paw ID|Try Again</);
 // The in-app browser wall's single action is Copy link (40ebd7c): the
 // visitor has to reopen the link in Chrome or Safari, so Home is no use.
 assert.equal((wall.match(/<button/g)||[]).length,1);
 assert.match(wall,/onClick=\{copyLink\}/);
 assert.doesNotMatch(wall,/<a |Copy the game link/);
});

test("error screens fit below the header: no page scroll, header visible",()=>{
 // Header bar stays (Mark: "U removed site header bar"): App renders it on
 // error routes and the error layer sits below it, never covering it.
 assert.match(app,/const showHeader=page!=="play"\|\|mobileShell;/);
 assert.match(app,/\{showHeader&&<Header /);
 assert.doesNotMatch(layout,/\.web-error-page\{position:fixed/);
 assert.match(layout,/\.site-frame\{--site-header-height:68px\}/);
 assert.match(layout,/@media\(max-width:1279px\)\{\.site-frame\{--site-header-height:66px\}\}/);
 assert.match(layout,/@media\(max-width:760px\)\{\.site-frame\{--site-header-height:62px\}\}/);
 assert.match(layout,/\.web-error-page\{position:relative;z-index:1;height:calc\(100vh - var\(--site-header-height,68px\)\);height:calc\(100dvh - var\(--site-header-height,68px\)\);min-height:0;padding:12px;box-sizing:border-box;overflow:hidden\}/);
 // Auth modal also starts below the header.
 assert.match(layout,/\.web-error-modal\{position:fixed;top:var\(--site-header-height,68px\);right:0;bottom:0;left:0;/);
 assert.match(layout,/body:has\(\.web-error-page,\.web-error-modal,\.pup-banned-wrap\)\{overflow:hidden\}/);
 assert.match(layout,/\.web-error-panel\{[^}]*max-height:calc\(100dvh - var\(--site-header-height,68px\) - 24px\);overflow-y:auto/);
 assert.match(layout,/\.web-error-modal\{[^}]*overflow:hidden\}/);
 assert.match(webError,/document\.documentElement/);
 assert.match(webError,/html\.style\.overflow="hidden";body\.style\.overflow="hidden"/);
 // Static/inline mirrors lock scroll the same way.
 assert.match(restricted,/html, body \{ height: 100%; overflow: hidden; \}/);
 assert.match(restricted,/height: 100vh; height: 100dvh; padding: 12px; overflow: hidden/);
 assert.match(wall,/height:'100vh',maxHeight:'100dvh',overflow:'hidden'/);
});

test("catalog shape: plain language, code chip vs giant code, support ref",()=>{
 assert.match(webError,/safeCode==="403"\|\|safeCode==="404"/);
 assert.match(webError,/web-loading-error-code/);
 assert.match(webError,/Support ref:/);
 // Only catalog-shaped codes display — never raw exceptions.
 assert.match(webError,/\^\[A-Za-z0-9_-\]\{1,64\}\$/);
 assert.match(errorPage,/WEB_ERROR_CATALOG/);
 assert.match(gate,/<AuthErrorPopup /);
 assert.match(gate,/puppyAuthMessage/);
});

test("web only: native startup screen untouched by error restyle",()=>{
 const boundary=read("private/src/game/src/production/PuppyErrorBoundary.jsx");
 assert.match(boundary,/PuppyStartupScreen/);
 assert.doesNotMatch(webError,/react-native/);
});

test("error screens never show the site footer; normal pages keep it",()=>{
 // Error route: footer not rendered at all.
 assert.match(app,/page!=="play"&&page!=="error"&&<BrandFooter christmasDecor=\{christmasDecorOn\} newYearDecor=\{newYearDecorOn\}\/>/);
 // Modal/banned error surfaces on other routes hide it via :has().
 assert.match(layout,/body:has\(\.web-error-page,\.web-error-modal,\.pup-banned-wrap\) \.site-footer\{display:none!important\}/);
 // Footer still exists for normal pages.
 assert.match(app,/import BrandFooter/);
 assert.match(layout,/\.site-footer\{display:flex/);
});
