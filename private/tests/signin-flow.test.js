import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {markPendingSessionChoice,pendingSessionChoice,clearPendingSessionChoice,
 isPublicSessionMode,setPublicSessionMode} from "../src/lib/sessionDuration.js";
import {applySessionChoice} from "../src/game/web/puppyOAuth.js";

const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
function fakeStorage(){
 const map=new Map();
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),
  removeItem:k=>map.delete(k),key:i=>[...map.keys()][i]??null,
  get length(){return map.size;}};
}

test("pending session-choice marker lives with the tab session",()=>{
 const previous=globalThis.sessionStorage;
 globalThis.sessionStorage=fakeStorage();
 try{
  assert.equal(pendingSessionChoice(),null);
  markPendingSessionChoice("signin");
  assert.equal(pendingSessionChoice().context,"signin");
  setPublicSessionMode(true);
  assert.equal(isPublicSessionMode(),true);
  clearPendingSessionChoice();
  assert.equal(pendingSessionChoice(),null);
 }finally{
  if(previous===undefined)delete globalThis.sessionStorage;
  else globalThis.sessionStorage=previous;
 }
});

test("stepped flow: Sign in -> Verify -> Session, Verify routed in gate",()=>{
 const gate=read("../src/game/web/AccountGate.jsx");
 const flow=read("../src/account/AuthFlow.jsx");
 assert.match(gate,/AuthStepBar step=\{!recovery&&\(dmVerify\.phase==="waiting"/);
 assert.match(flow,/1 · Sign in/);
 assert.match(flow,/2 · Verify/);
 assert.match(flow,/3 · Session/);
 // Regression (2027-01-01, Mark: "2 · Verify was skipped"): the
 // Verify step must be routed in the gate between credentials and
 // the Session screen, not just drawn in the step bar.
 assert.match(flow,/export function VerifyStep/);
 assert.match(flow,/<AuthStepBar step=\{2\}\/>/);
 assert.match(gate,/showVerifyStep/);
 assert.match(gate,/<VerifyStep/);
 assert.match(gate,/DiscordDmVerify/);
 assert.doesNotMatch(gate,/VerifyComingSoon/);
 assert.doesNotMatch(flow,/VerifyComingSoon/);
 assert.doesNotMatch(gate,/DiscordDmSignIn/);
 assert.doesNotMatch(flow,/DiscordDmSignIn/);
 // Verify precedes Stay in the post-auth block, and passing it is
 // keyed to the pending marker so re-verification cannot bounce
 // the user back to Verify.
 assert.ok(gate.indexOf("<VerifyStep")<gate.indexOf("<StaySignedInScreen"),
  "Verify screen renders before the Session screen");
 assert.match(gate,/verifyPassedKey!==pendingKey/);
 assert.match(gate,/setVerifyPassedKey\(pendingKey\)/);
 // Discord DM never blocks, but a verified email is required
 // (option C): Continue and Skip-Discord are disabled while the
 // email gate is up, and Skip skips Discord DM only.
 assert.match(flow,/Skip Discord DM for now/);
 assert.match(flow,/>Continue<\/button>/);
 assert.match(flow,/disabled=\{emailRequired\}/);
 assert.match(flow,/Discord DM never blocks sign-in/);
 assert.match(flow,/REQUIRED for every Paw ID/);
 assert.match(flow,/verification only — it never signs you in/);
 // Already DM-verified (Mark 2027-01-01: verify regardless of
 // account-settings verification, skip allowed): badge AND the
 // full DM panel every time — children/Skip never gated on
 // !verified.
 assert.match(flow,/Verified via Discord DM/);
 assert.match(flow,/Verify again with a Discord DM/);
 assert.doesNotMatch(flow,/\{!verified\?<button[^>]*>Skip/);
 assert.match(flow,/<button type="button" className="pup-auth-popup-secondary" disabled=\{emailRequired\} onClick=\{onContinue\}>Skip Discord DM for now<\/button>/);
 const verifyStep=flow.slice(flow.indexOf("export function VerifyStep"),
  flow.indexOf("const SESSION_CONSEQUENCES"));
 assert.ok(verifyStep.includes("{children}"),
  "DM panel renders for verified users too");
 assert.doesNotMatch(verifyStep,/verified\?<>/,
  "no badge-only branch hiding the panel");
 assert.match(gate,/verifiedAt=\{pupAccount\.discordDmVerifiedAt/);
 assert.match(gate,/linked=\{!!pupAccount\.discordUserId\}/);
 // Recovery keeps its existing flow (no Verify step).
 assert.match(gate,/pendingChoice\.context!=="recovery"/);
 // Form copy no longer claims Verify is skipped.
 assert.doesNotMatch(gate,/verification is coming soon and is skipped/);
 for(const file of ["../src/account/WebRegister.jsx",
  "../src/account/DiscordSignupForm.jsx"]){
  const source=read(file);
  assert.doesNotMatch(source,/goes straight to/,file);
  assert.match(source,/verified email required; Discord DM optional/,file);
 }
 assert.match(flow,/<AuthStepBar step=\{3\}\/>/);
 // Dedicated screen blocks the app while the marker is armed.
 assert.match(gate,/pendingChoice\|\|doneInfo/);
 assert.match(gate,/StaySignedInScreen/);
 assert.match(gate,/SignedInDone/);
 assert.match(flow,/Continue · /);
 assert.match(flow,/Public mode is on/);
 assert.match(flow,/[Oo]ne session per site/);
});

test("fresh auth starts provisional-public; confirm applies the choice",()=>{
 const oauth=read("../src/game/web/puppyOAuth.js");
 assert.match(oauth,/markPendingSessionChoice\("signin"\)/);
 assert.match(oauth,/markPendingSessionChoice\("discord"\)/);
 assert.match(oauth,/applySessionChoice/);
 assert.match(oauth,/sessions-duration/);
 assert.match(oauth,/refreshSession\(\{refresh_token:refreshToken\}\)/);
 assert.doesNotMatch(oauth,/auth\.refreshSession\(\)/);
 // No pre-auth choice is sent or remembered anymore.
 assert.doesNotMatch(oauth,/rememberSessionChoice\(choice\);\n localStorage\.setItem\(PENDING_KEY/);
 const register=read("../src/account/WebRegister.jsx");
 assert.match(register,/markPendingSessionChoice\("register"\)/);
 assert.doesNotMatch(register,/sessionChoice,/);
 const discordSignup=read("../src/account/DiscordSignupForm.jsx");
 assert.match(discordSignup,/markPendingSessionChoice\("register-discord"\)/);
 const recovery=read("../src/game/web/recoveryCallback.js");
 assert.match(recovery,/markPendingSessionChoice\('recovery'\)/);
});

test("shared error pop-up on sign-in, create account and Discord paths",()=>{
 const flow=read("../src/account/AuthFlow.jsx");
 assert.match(flow,/role="alertdialog"/);
 assert.match(flow,/Support ref:/);
 for(const file of ["../src/game/web/AccountGate.jsx",
  "../src/account/WebRegister.jsx","../src/account/DiscordSignupForm.jsx"]){
  const source=read(file);
  assert.match(source,/AuthErrorPopup/,file);
  assert.match(source,/Server error — please try again shortly/,file);
 }
 const gate=read("../src/game/web/AccountGate.jsx");
 assert.match(gate,/Sign-in could not complete/);
 assert.match(gate,/secondaryLabel="Recover account"/);
 const register=read("../src/account/WebRegister.jsx");
 assert.match(register,/Create account could not complete/);
 assert.match(register,/Try a different username/);
 // Inline validation stays inline.
 assert.match(register,/Passwords do not match\./);
});

test("Discord button is blurple with the real logo; register fields kept",()=>{
 const flow=read("../src/account/AuthFlow.jsx");
 assert.match(flow,/pup-discord-blurple/);
 assert.match(flow,/DiscordLogoIcon/);
 const css=read("../src/styles/shared/account.css");
 assert.match(css,/\.pup-discord-blurple\{[^}]*background:#5865f2/);
 const register=read("../src/account/WebRegister.jsx");
 for(const expected of [/Generate username/,/Generate strong password/,
  /Confirm Paw ID Password/,/Email address \(required\)/,/JoinSourceFields/,
  /Terms of Use/,/Privacy Policy/,/Register with Discord/,
  /Discord DM verification codes/])
  assert.match(register,expected);
 assert.doesNotMatch(register,/13 or older/);
});

test("recovery and account security reflect the coming-soon verify step",()=>{
 const recovery=read("../src/account/RecoveryPage.jsx");
 assert.match(recovery,/AuthStepBar/);
 assert.match(recovery,/Recover with Discord/);
 assert.match(recovery,/StaySignedInScreen/);
 const dashboard=read("../src/account/AccountDashboard.jsx");
 assert.match(dashboard,/Security — verification codes/);
 assert.match(dashboard,/Coming soon/);
 assert.match(dashboard,/Discord DM/);
});

// Regression (2026-12-19, Mark's first real sign-in): provisional-public
// auth stores the token tab-only; confirming 1 year flipped storage mode
// and then called a bare refreshSession(), which reads the session from
// the now-active (empty) persistent storage and fails session-missing —
// every non-public choice hit the "could not be saved" fallback. The
// mock client below mirrors gotrue + the mode-routed auth storage
// adapter: getSession/refreshSession() read the ACTIVE storage only,
// refreshSession({refresh_token}) skips that read and writes the
// refreshed session into the active storage.
function conversionHarness(){
 const local=fakeStorage(),tab=fakeStorage();
 const KEY="sb-test-auth-token";
 const active=()=>isPublicSessionMode()?tab:local;
 let generation=0;
 const client={auth:{
  async getSession(){
   const raw=active().getItem(KEY);
   return {data:{session:raw?JSON.parse(raw):null},error:null};
  },
  async refreshSession(current){
   let refreshToken=current?.refresh_token;
   if(!refreshToken){
    const raw=active().getItem(KEY);
    refreshToken=raw?JSON.parse(raw).refresh_token:null;
   }
   if(!refreshToken)return {data:{user:null,session:null},
    error:new Error("Auth session missing!")};
   generation+=1;
   const session={access_token:"access-"+generation,
    refresh_token:"refresh-"+generation,user:{id:"u1"}};
   active().setItem(KEY,JSON.stringify(session));
   return {data:{user:session.user,session},error:null};
  }
 }};
 return {local,tab,KEY,client,
  seedProvisional(){
   setPublicSessionMode(true);
   tab.setItem(KEY,JSON.stringify({access_token:"access-0",
    refresh_token:"refresh-0",user:{id:"u1"}}));
   markPendingSessionChoice("signin");
  }};
}
async function withConversionEnv(run){
 const prev={s:globalThis.sessionStorage,l:globalThis.localStorage,f:globalThis.fetch};
 const durations=[];
 globalThis.fetch=async(url,opts)=>{
  const body=JSON.parse(opts.body);
  durations.push(body);
  return {ok:true,json:async()=>({session:{public:body.sessionChoice==="public",
   days:body.sessionChoice==="public"?null:Number(body.sessionChoice),
   expiresAt:"2027-12-19T00:00:00.000Z"}})};
 };
 try{return await run(durations);}
 finally{
  globalThis.fetch=prev.f;
  for(const [k,v] of [["sessionStorage",prev.s],["localStorage",prev.l]]){
   if(v===undefined)delete globalThis[k];else globalThis[k]=v;
  }
 }
}
test("confirming 1 year after provisional-public sign-in saves persistently",async()=>{
 await withConversionEnv(async durations=>{
  const h=conversionHarness();
  globalThis.sessionStorage=h.tab;globalThis.localStorage=h.local;
  h.seedProvisional();
  const session=await applySessionChoice(h.client,"365");
  assert.equal(session.days,365);
  assert.deepEqual(durations.map(d=>d.sessionChoice),["365"]);
  assert.ok(h.local.getItem(h.KEY),"token persisted in localStorage");
  assert.equal(h.tab.getItem(h.KEY),null,"stale tab-only copy removed");
  assert.equal(isPublicSessionMode(),false);
  assert.equal(pendingSessionChoice(),null);
 });
});
test("confirming Public keeps token tab-only, nothing persistent",async()=>{
 await withConversionEnv(async()=>{
  const h=conversionHarness();
  globalThis.sessionStorage=h.tab;globalThis.localStorage=h.local;
  h.seedProvisional();
  h.local.setItem(h.KEY,"stale-persistent-copy");
  const session=await applySessionChoice(h.client,"public");
  assert.equal(session.public,true);
  assert.ok(h.tab.getItem(h.KEY),"token stays in sessionStorage");
  assert.equal(h.local.getItem(h.KEY),null,"nothing left in localStorage");
  assert.equal(isPublicSessionMode(),true);
 });
});
test("Account Sessions switch persistent -> public also converts",async()=>{
 await withConversionEnv(async()=>{
  const h=conversionHarness();
  globalThis.sessionStorage=h.tab;globalThis.localStorage=h.local;
  setPublicSessionMode(false);
  h.local.setItem(h.KEY,JSON.stringify({access_token:"access-0",
   refresh_token:"refresh-0",user:{id:"u1"}}));
  await applySessionChoice(h.client,"public");
  assert.ok(h.tab.getItem(h.KEY));
  assert.equal(h.local.getItem(h.KEY),null);
  // And back to a persistent length (the reported failure direction).
  await applySessionChoice(h.client,"30");
  assert.ok(h.local.getItem(h.KEY));
  assert.equal(h.tab.getItem(h.KEY),null);
 });
});

test("vault write failure fails loudly instead of Done-then-signed-out",async()=>{
 await withConversionEnv(async()=>{
  const h=conversionHarness();
  globalThis.sessionStorage=h.tab;globalThis.localStorage=h.local;
  h.seedProvisional();
  // Refresh "succeeds" in memory but nothing lands in localStorage
  // (encrypted-vault memoryOnly fallback shape).
  const client={auth:{
   // Memory-fallback shape: getSession still returns a session even
   // though the persistent write never landed.
   async getSession(){return {data:{session:{access_token:"access-9",
    refresh_token:"refresh-9",user:{id:"u1"}}},error:null};},
   async refreshSession(){
    return {data:{user:{id:"u1"},session:{access_token:"access-9",
     refresh_token:"refresh-9",user:{id:"u1"}}},error:null};
   }
  }};
  // getSession after flip reads empty localStorage in this harness;
  // also cover memory-fallback by seeding check via tab copy staying.
  await assert.rejects(applySessionChoice(client,"365"),
   /PUP_WEB_SESSION_UNAVAILABLE/);
  assert.ok(h.tab.getItem(h.KEY),"tab-only copy kept for retry");
  assert.equal(isPublicSessionMode(),true,"mode restored to provisional");
  assert.ok(pendingSessionChoice(),"choice screen stays armed");
 });
});
