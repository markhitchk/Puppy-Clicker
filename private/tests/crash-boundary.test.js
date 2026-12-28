import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";

const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
const boundaryPath=new URL("../../private/src/components/CrashBoundary.jsx",import.meta.url);
const boundary=existsSync(boundaryPath)?readFileSync(boundaryPath,"utf8"):"";
const main=read("private/src/main.jsx");
const app=read("private/src/App.jsx");
const admin=read("private/src/admin/AdminPortal.jsx");
const account=read("private/src/account/AccountDashboard.jsx");
const layout=read("private/src/styles/shared/layout.css");
const clientActivity=read("private/src/lib/webActivity.js");
const apiActivity=read("api/_lib/webActivity.js");
const chatApi=read("api/chat.js");
const adminApi=read("api/admin.js");
const adminActivity=read("private/src/admin/AdminActivity.jsx");

test("A: site root is wrapped so a render crash never blanks the page",()=>{
 assert.ok(boundary,"CrashBoundary component exists");
 assert.match(boundary,/getDerivedStateFromError/);
 assert.match(boundary,/componentDidCatch/);
 assert.match(boundary,/variant="crash"/);
 assert.match(boundary,/Something went wrong/);
 assert.match(main,/CrashBoundary/);
 assert.match(main,/<CrashBoundary[^>]*>\s*\{inAppBrowser/);
});

test("B: route, admin panel and account cards fail in place",()=>{
 assert.match(app,/CrashBoundary[^>]*variant="section"/);
 assert.match(admin,/CrashBoundary[^>]*variant="section"[^>]*resetKey=\{section\}/);
 assert.match(account,/CrashBoundary[^>]*variant="section"/);
 assert.match(boundary,/This panel hit a snag/);
 assert.match(boundary,/Try again/);
 assert.match(layout,/\.pup-section-error\{/);
});

test("C: one silent auto-recovery, stale chunks reload with cooldown",()=>{
 assert.match(boundary,/autoRecovered/);
 assert.match(boundary,/isStaleChunkError/);
 assert.match(boundary,/claimStaleChunkReload/);
 assert.match(main,/claimStaleChunkReload/);
});

test("C: stale-chunk detector covers the Dec 28 admin crash message",async()=>{
 const {isStaleChunkError,claimStaleChunkReload}=await import("../../private/src/lib/staleChunk.js");
 // Exact stored client_error message, /account/admin 2026-12-28 11:39 PT.
 assert.equal(isStaleChunkError("Cannot read properties of undefined (reading 'default')"),true);
 assert.equal(isStaleChunkError("Failed to fetch dynamically imported module: https://x/assets/AdminPortal-old.js"),true);
 assert.equal(isStaleChunkError("Failed to load module script: MIME type text/html"),true);
 assert.equal(isStaleChunkError("Cannot read properties of null (reading 'deploy')"),false);
 assert.equal(isStaleChunkError("boom"),false);
});

test("C: reload guard is a cooldown, not once-per-session",async()=>{
 const {claimStaleChunkReload,STALE_CHUNK_RELOAD_COOLDOWN_MS}=await import("../../private/src/lib/staleChunk.js");
 const store=new Map();
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const t0=1767000000000;
 assert.equal(claimStaleChunkReload(t0,storage),true);
 // Immediate second failure: no reload loop.
 assert.equal(claimStaleChunkReload(t0+1000,storage),false);
 // A later deploy in the same tab recovers again.
 assert.equal(claimStaleChunkReload(t0+STALE_CHUNK_RELOAD_COOLDOWN_MS+1,storage),true);
 // Legacy once-ever flag "1" must not block recovery.
 store.set("puppy-chunk-reload","1");
 assert.equal(claimStaleChunkReload(t0,storage),true);
});

test("D: diagnostics on screen, copyable, and stored with the error log",()=>{
 assert.match(boundary,/Diagnostics/);
 assert.match(boundary,/Copy diagnostics/);
 assert.match(boundary,/errorMessage/);
 assert.match(clientActivity,/errorMessage/);
 assert.match(apiActivity,/errorMessage/);
 assert.match(chatApi,/p_error_message/);
 assert.match(adminApi,/error_message/);
 assert.match(adminActivity,/error_message/);
});

test("D: activity paths name the real admin tab instead of /other",async()=>{
 const {safeActivityPath}=await import("../../api/_lib/webActivity.js");
 for(const tab of ["users","bans","audit","gifts","rarity","activity","pupeye-web","events","alt-review","migrations","api","deploy","creator","chat","privacy"])
  assert.equal(safeActivityPath("/account/admin/"+tab),"/account/admin/"+tab,tab);
 assert.equal(safeActivityPath("/account/support"),"/account/support");
 assert.equal(safeActivityPath("/account/admin/deploy?token=secret"),"/account/admin/deploy");
 assert.equal(safeActivityPath("/private/token-secret"),"/other");
});

test("D: stored error message is sanitized and capped server-side",async()=>{
 const {normalizeBrowserEvent}=await import("../../api/_lib/webActivity.js");
 const sessionId="3798f44c-1598-4ac1-aa48-1abc814cdef1";
 const value=normalizeBrowserEvent({event:"client_error",sessionId,path:"/account/admin/deploy",
  errorCode:"BROWSER_RUNTIME_ERROR",
  errorMessage:"Cannot read properties of null (reading 'deploy')\nhttps://x.test/?token=abc123 "+"x".repeat(400)});
 assert.ok(value.errorMessage.length<=300);
 assert.doesNotMatch(value.errorMessage,/abc123|\n/);
 const other=normalizeBrowserEvent({event:"page_view",sessionId,path:"/",errorMessage:"should not store"});
 assert.equal(other.errorMessage,null);
});
