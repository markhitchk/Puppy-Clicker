import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {USERNAME_EXISTS_DEBOUNCE_MS,isCheckableUsername,
 fetchUsernameExists,createMissingUsernameGate}
 from "../src/lib/usernameExists.js";
import {USERNAME_EXISTS_RATE_LIMIT,USERNAME_EXISTS_RATE_WINDOW_MS,
 createUsernameExistsRateLimiter,escapeUsernameIlike,
 normalizeUsernameExistsInput}
 from "../supabase/functions/paw-id-auth/usernameExists.ts";

const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");

// Mark (2027-01-01): typing a username on sign-in checks existence;
// a missing username pops up "No Paw ID account with that username"
// with Create account (tab switch, username prefilled) and Keep
// typing. Backend is paw-id-auth action "username-exists"
// {username}->{exists:boolean}, shared with Kitty Tap. All checks
// here are mocked — no auth test sign-ins, no fake registrations,
// nothing posts anywhere (and the action itself never posts to
// #auth-log or writes activity; asserted below).

test("only valid-length usernames are checked",()=>{
 assert.equal(USERNAME_EXISTS_DEBOUNCE_MS,600);
 assert.equal(isCheckableUsername(""),false);
 assert.equal(isCheckableUsername("ab"),false);
 assert.equal(isCheckableUsername("  ab  "),false);
 assert.equal(isCheckableUsername("abc"),true);
 assert.equal(isCheckableUsername("a".repeat(20)),true);
 assert.equal(isCheckableUsername("a".repeat(21)),false);
 // Values that cannot be a Paw ID username are never checked, so they
 // can never trigger the create-account pop-up.
 assert.equal(isCheckableUsername("has space"),false);
 assert.equal(isCheckableUsername("dot.name"),false);
 assert.equal(isCheckableUsername("under_score-1"),true);
});

test("mocked exists / not-exists use the paw-id-auth username-exists contract",async()=>{
 const calls=[];
 const request=async(action,payload)=>{
  calls.push([action,payload]);
  return {exists:payload.username==="harleytg"};
 };
 assert.equal(await fetchUsernameExists("harleytg",request),true);
 assert.equal(await fetchUsernameExists("  no_such_user  ",request),false);
 assert.deepEqual(calls,[
  ["username-exists",{username:"harleytg"}],
  ["username-exists",{username:"no_such_user"}]
 ]);
 // Too short: no request at all.
 assert.equal(await fetchUsernameExists("ab",request),null);
 assert.equal(calls.length,2);
});

test("check failures are silent (null), never a pop-up",async()=>{
 assert.equal(await fetchUsernameExists("someone",async()=>{
  throw new Error("PUP_ACTION_INVALID");
 }),null);
 assert.equal(await fetchUsernameExists("someone",async()=>({})),null);
 assert.equal(await fetchUsernameExists("someone",async()=>({exists:"no"})),null);
 assert.equal(await fetchUsernameExists("someone",null),null);
 const gate=createMissingUsernameGate();
 assert.equal(gate.consider("someone",null),false);
 assert.equal(gate.consider("someone",true),false);
});

test("pop-up once per distinct username; dismissal remembered until it changes",()=>{
 const gate=createMissingUsernameGate();
 // Missing username pops up once…
 assert.equal(gate.consider("newplayer",false),true);
 gate.dismiss("newplayer");
 assert.equal(gate.isDismissed("newplayer"),true);
 // …not again for the same username, even re-cased or re-checked.
 assert.equal(gate.consider("newplayer",false),false);
 assert.equal(gate.consider("NewPlayer",false),false);
 // Typing a different username clears the dismissal…
 gate.noteUsername("othername");
 assert.equal(gate.isDismissed("newplayer"),false);
 // …the different missing username can pop up…
 assert.equal(gate.consider("othername",false),true);
 gate.dismiss("othername");
 // …but the first one still never pops up twice.
 gate.noteUsername("newplayer");
 assert.equal(gate.consider("newplayer",false),false);
 assert.equal(gate.hasShown("newplayer"),true);
 // An existing username never pops up.
 assert.equal(gate.consider("harleytg",true),false);
});

test("sign-in gate wires debounce + blur, modal, tab switch with prefill",()=>{
 const gate=read("../src/game/web/AccountGate.jsx");
 assert.match(gate,/fetchUsernameExists\(username,requestPuppyAuth\)/);
 assert.match(gate,/USERNAME_EXISTS_DEBOUNCE_MS/);
 assert.match(gate,/onBlur=\{event=>\{void checkUsernameExists\(event\.currentTarget\.value,true\);\}\}/);
 // Typing only caches the answer; the pop-up waits for blur so pausing
 // mid-username never asks an existing player to create an account.
 assert.match(gate,/const checkUsernameExists=async \(value,show=false\)=>/);
 assert.match(gate,/if\(show&&missingGateRef\.current\.consider/);
 assert.match(gate,/<MissingUsernameModal username=\{missingUsername\}/);
 assert.match(gate,/onCreateAccount=\{\(\)=>createAccountForUsername\(missingUsername\)\}/);
 assert.match(gate,/onDismiss=\{dismissMissingUsername\}/);
 // Create account switches to the Create Account tab prefilled.
 assert.match(gate,/setRegisterPrefill\(username\);/);
 assert.match(gate,/chooseMode\("register"\);/);
 assert.match(gate,/<WebRegister initialUsername=\{registerPrefill\}/);
 const register=read("../src/account/WebRegister.jsx");
 assert.match(register,/initialUsername=""/);
 assert.match(register,/useState\(\(\)=>String\(initialUsername\|\|""\)\.trim\(\)\)/);
 // Stale replies never pop up for text that has since changed.
 assert.match(gate,/usernameCheckKey\(loginRef\.current\)!==key/);
 // Recovery mode and signed-in/busy states never check.
 assert.match(gate,/if\(recovery\|\|mode!=="signin"\|\|busy\|\|user\|\|pupAccount\|\|missingUsername\|\|errorPopup\)return;/);
});

test("modal is an accessible dialog with Create account + Keep typing",()=>{
 const flow=read("../src/account/AuthFlow.jsx");
 assert.match(flow,/export function MissingUsernameModal/);
 assert.match(flow,/No Paw ID account with that username/);
 assert.match(flow,/role="dialog" aria-modal="true"/);
 assert.match(flow,/aria-labelledby="pup-missing-username-title"/);
 assert.match(flow,/aria-describedby="pup-missing-username-body"/);
 assert.match(flow,/>Create account<\/button>/);
 assert.match(flow,/>Keep typing<\/button>/);
 assert.match(flow,/event\.key==="Escape"/);
 assert.match(flow,/event\.key!=="Tab"/);
});

test("create-account help always under failed sign-in error; recovery offers create",()=>{
 const gate=read("../src/game/web/AccountGate.jsx");
 // Shown for every sign-in error (not gated on an error code/help).
 assert.match(gate,/\{!!error&&!recovery&&<p className="pup-auth-small">No Paw ID account yet\?/);
 assert.match(gate,/onClick=\{\(\)=>createAccountForUsername\(login\)\}>Create account<\/button>/);
 const recovery=read("../src/account/RecoveryPage.jsx");
 assert.match(recovery,/href="\/account\?mode=register">No account yet\? Create one<\/a>/);
});

test("backend normalizes like sign-in and escapes ilike wildcards",()=>{
 assert.equal(normalizeUsernameExistsInput("  HarleyTG "),"HarleyTG");
 assert.equal(normalizeUsernameExistsInput("a_b-c9"),"a_b-c9");
 // Cannot be a Paw ID username -> no account can exist.
 for(const bad of ["","ab","a".repeat(21),"has space","dot.name",
   "perc%ent",null,undefined,42,{}])
  assert.equal(normalizeUsernameExistsInput(bad),null);
 // _ is a username character but an ilike wildcard: escape it so a
 // one-character-off account never matches.
 assert.equal(escapeUsernameIlike("harleyt_"),"harleyt\\_");
 assert.equal(escapeUsernameIlike("a%b\\c"),"a\\%b\\\\c");
 assert.equal(escapeUsernameIlike("plain-name"),"plain-name");
});

test("backend rate limiter: per-IP sliding window, then recovers",()=>{
 const limiter=createUsernameExistsRateLimiter({limit:3,windowMs:1000});
 const t0=1_000_000;
 assert.equal(limiter.allow("203.0.113.7",t0),true);
 assert.equal(limiter.allow("203.0.113.7",t0+100),true);
 assert.equal(limiter.allow("203.0.113.7",t0+200),true);
 assert.equal(limiter.allow("203.0.113.7",t0+300),false);
 // A different IP has its own window; unknown IP shares one bucket.
 assert.equal(limiter.allow("203.0.113.8",t0+300),true);
 assert.equal(limiter.allow(null,t0+300),true);
 // Window slides: after it passes, checks are allowed again.
 assert.equal(limiter.allow("203.0.113.7",t0+1001),true);
 // Shipped defaults: passkey-auth-sized brake, DM window.
 assert.equal(USERNAME_EXISTS_RATE_LIMIT,30);
 assert.equal(USERNAME_EXISTS_RATE_WINDOW_MS,10*60*1000);
});

test("backend action: {exists} only, origin-gated, no auth-log/activity",()=>{
 const web=read("../supabase/functions/paw-id-auth/web.ts");
 const index=read("../supabase/functions/paw-id-auth/index.ts");
 assert.match(web,/body\.action==="username-exists"/);
 assert.match(web,/async function usernameExists\(req,body,origin\)/);
 // Rate-limited before any lookup, reusing the clientIp derivation.
 assert.match(web,/usernameExistsLimiter\.allow\(clientIp\(req\)\)/);
 assert.match(web,/429,"USERNAME_EXISTS_RATE_LIMITED"/);
 // Lookup is the sign-in account table, case-insensitive, escaped,
 // id-only select; reserved names count as existing (uncreatable).
 assert.match(web,/admin\.from\("pup_accounts"\)\.select\("id"\)\s*\n\s*\.ilike\("username",escapeUsernameIlike\(username\)\)/);
 assert.match(web,/isReservedName\(username\)\)return json\(200,\{exists:true\},origin\)/);
 assert.match(web,/return json\(200,\{exists:!!data\},origin\)/);
 assert.match(web,/return json\(200,\{exists:false\},origin\)/);
 // Existing origin check covers both production sites.
 assert.match(web,/SAFE_ORIGINS = new Set\(\["https:\/\/puppy-clicker\.vercel\.app",\s*\n\s*"https:\/\/kittytap\.vercel\.app"\]\)/);
 assert.match(web,/if\(!SAFE_ORIGINS\.has\(origin\)\)return json\(403,\{error:"ORIGIN_NOT_ALLOWED"\},origin\)/);
 // No #auth-log post, no activity row: index skips notify/audit
 // for this action entirely, success or failure.
 assert.match(index,/if\(action==="username-exists"\)return response;/);
 assert.ok(index.indexOf('action==="username-exists"')
  <index.indexOf("notifyAuthResponse(notifyRequest"));
 assert.ok(index.indexOf('action==="username-exists"')
  <index.indexOf("auditAuthResponse(auditRequest"));
});
