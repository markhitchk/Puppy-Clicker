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
 assert.match(layout,/\.web-error-page\{[^}]*overflow:visible/);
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

test("no Try Again on 403 or banned; retry only where it helps",()=>{
 assert.match(webError,/NO_RETRY=new Set\(\["403","banned"\]\)/);
 assert.doesNotMatch(restricted,/> Try Again</);
 assert.match(banned,/variant="banned"/);
 assert.match(banned,/Check ban status/);
 assert.doesNotMatch(banned,/onRetry/);
 assert.match(errorPage,/retryable=\[408,429,500,502,503,504\]/);
});

test("catalog shape: plain language, code chip vs giant code, support ref",()=>{
 assert.match(webError,/safeCode==="403"\|\|safeCode==="404"/);
 assert.match(webError,/web-loading-error-code/);
 assert.match(webError,/Support ref:/);
 assert.match(webError,/Copy diagnostics/);
 // Only catalog-shaped codes display — never raw exceptions.
 assert.match(webError,/\^\[A-Za-z0-9_-\]\{1,64\}\$/);
 assert.match(errorPage,/WEB_ERROR_CATALOG/);
 assert.match(gate,/variant="auth"/);
 assert.match(gate,/puppyAuthMessage/);
});

test("web only: native startup screen untouched by error restyle",()=>{
 const boundary=read("private/src/game/src/production/PuppyErrorBoundary.jsx");
 assert.match(boundary,/PuppyStartupScreen/);
 assert.doesNotMatch(webError,/react-native/);
});

test("error screens never show the site footer; normal pages keep it",()=>{
 // Error route: footer not rendered at all.
 assert.match(app,/page!=="play"&&page!=="error"&&<BrandFooter\/>/);
 // Modal/banned error surfaces on other routes hide it via :has().
 assert.match(layout,/body:has\(\.web-error-page,\.web-error-modal,\.pup-banned-wrap\) \.site-footer\{display:none!important\}/);
 // Footer still exists for normal pages.
 assert.match(app,/import BrandFooter/);
 assert.match(layout,/\.site-footer\{display:flex/);
});
