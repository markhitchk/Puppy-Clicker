import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
const webLoading=read("private/src/components/WebLoading.jsx");
const app=read("private/src/App.jsx");
const gate=read("private/src/game/web/AccountGate.jsx");
const portal=read("private/src/admin/AdminPortal.jsx");
const shell=read("private/src/admin/StaffShell.jsx");

test("admin loading stage exists with staff console copy",()=>{
 assert.match(webLoading,/admin:\s+\{ eyebrow: "PUPPY CLICKER · STAFF CONSOLE", title: "Loading Administration", detail: "Verifying staff permissions/);
});

test("admin routes show only the admin loading screen through every layer",()=>{
 // Suspense fallback for lazy admin chunks
 assert.match(app,/Suspense fallback=\{<WebLoading key=\{loadingScreenFor\(page\)\} screen=\{loadingScreenFor\(page\)\}\/>\}/);
 assert.match(app,/page\.startsWith\("admin"\)\|\|page==="support-panel"\?"admin"/);
 // Account gate on admin routes
 assert.match(app,/function AdminPage\(\)\{return <WebAccountGate loadingStage="admin">/);
 // 4 admin routes + the support panel share the staff loading stage
 assert.equal((app.match(/loadingStage="admin"/g)||[]).length,5);
 assert.match(gate,/loadingStage\|\|"account"/);
 assert.match(gate,/<WebLoading key=\{screen\} compact=\{compact\} screen=\{screen\}/);
 // Portal staff verification uses the same screen, no own verifying header
 assert.match(portal,/if\(!ready\)return <WebLoading key="admin" screen="admin"\/>;/);
 assert.doesNotMatch(portal,/Verifying staff permissions…/);
});

test("admin stats show loading skeleton, not zero placeholders, until first data",()=>{
 assert.match(portal,/loading=\{!statsLoaded\.users\}/);
 assert.match(portal,/loading=\{!statsLoaded\.bans\}/);
 assert.equal((portal.match(/loading=\{!statsLoaded\.activity\}/g)||[]).length,3);
 assert.match(shell,/const shown=loading\?"…":value/);
 assert.match(shell,/aria-busy=\{loading\|\|undefined\}/);
 assert.match(portal,/setStatsLoaded\(old=>old\[tab\]\?old:/);
});
