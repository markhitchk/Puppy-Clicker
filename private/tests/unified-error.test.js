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

test("every error variant shares the loader glass + full red offset pulse",()=>{
 for(const variant of ["403","404","crash","offline","banned","auth","http","503"])
  assert.match(webError,new RegExp('"'+variant+'"'),variant);
 // One shared system: WebError renders the loader panel/error classes, so
 // card .9s + page 1.5s/.45s pulse timings are identical everywhere.
 assert.match(webError,/web-loading web-loading-error web-error-page/);
 assert.match(webError,/web-loading-panel web-error-panel/);
 assert.match(layout,/\.web-loading-error::before\{[^}]*animation:web-loading-page-flash 1\.5s ease-in-out \.45s infinite/);
 assert.match(layout,/\.web-loading-error \.web-loading-panel\{[^}]*web-loading-card-flash \.9s ease-in-out infinite/);
 assert.match(layout,/backdrop-filter:blur\(22px\) saturate\(1\.55\)/);
 // Static/inline mirrors carry the identical timings.
 assert.match(restricted,/web-loading-card-flash \.9s ease-in-out infinite/);
 assert.match(restricted,/web-loading-page-flash 1\.5s ease-in-out \.45s infinite/);
 assert.match(wall,/pup-error-card-flash \.9s ease-in-out infinite/);
 assert.match(wall,/pup-error-page-flash 1\.5s ease-in-out \.45s infinite/);
 // Reduced motion: static red edge, no pulse.
 assert.match(layout,/\.web-loading-error::before,\.web-loading-ready::before\{animation:none;opacity:\.7\}/);
 assert.match(restricted,/prefers-reduced-motion: reduce/);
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
