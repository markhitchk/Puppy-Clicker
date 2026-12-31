import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PASSKEY_ORIGIN,PASSKEY_RP_ID,passkeySupport,passkeySupportMessage,
 passkeyErrorCode,passkeyErrorMessage,passkeyDiagnostic,
 signInWithPupPasskey,registerPupPasskey,
 listPupPasskeys,deletePupPasskey,
 b64urlToBuffer,bufferToB64url,creationOptionsToNative,
 requestOptionsToNative,credentialToJSON} from "../src/lib/passkeys.js";
import {pendingSessionChoice,isPublicSessionMode} from "../src/lib/sessionDuration.js";

const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
function fakeStorage(){
 const map=new Map();
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),
  removeItem:k=>map.delete(k),key:i=>[...map.keys()][i]??null,
  get length(){return map.size;}};
}
function withSessionStorage(fn){
 const previous=globalThis.sessionStorage;
 globalThis.sessionStorage=fakeStorage();
 return Promise.resolve().then(fn).finally(()=>{
  if(previous===undefined)delete globalThis.sessionStorage;
  else globalThis.sessionStorage=previous;
 });
}
const OK={supported:true,reason:"ok"};
const b64=bytes=>Buffer.from(bytes).toString("base64url");
function fakeCredential(){
 return {id:"cred-1",rawId:new Uint8Array([1,2,3]).buffer,type:"public-key",
  authenticatorAttachment:"platform",
  getClientExtensionResults:()=>({}),
  response:{clientDataJSON:new Uint8Array([4,5]).buffer,
   attestationObject:new Uint8Array([6]).buffer,
   authenticatorData:new Uint8Array([7]).buffer,
   signature:new Uint8Array([8]).buffer,
   userHandle:new Uint8Array([9]).buffer,
   getTransports:()=>["internal"]}};
}
function fakeFetch(handler){
 const calls=[];
 const impl=async(url,opts)=>{
  const body=JSON.parse(opts.body);
  calls.push([url,body,opts.headers]);
  const result=handler(body,opts);
  return {ok:result.status<400,status:result.status,
   json:async()=>result.body};
 };
 return {impl,calls};
}
async function withFetch(impl,fn){
 const previous=globalThis.fetch;
 globalThis.fetch=impl;
 try{return await fn();}finally{globalThis.fetch=previous;}
}

test("Puppy passkeys are gated to puppy-clicker origin and WebAuthn browsers",()=>{
 const base={origin:PASSKEY_ORIGIN,secureContext:true,
  hasPublicKeyCredential:true,hasCredentials:true};
 assert.equal(PASSKEY_RP_ID,"puppy-clicker.vercel.app");
 assert.deepEqual(passkeySupport(base),{supported:true,reason:"ok"});
 for(const origin of ["https://kittytap.vercel.app",
   "https://preview.puppy-clicker.vercel.app","http://localhost:5173",undefined]){
  const support=passkeySupport({...base,origin});
  assert.equal(support.supported,false,origin);
  assert.equal(support.reason,"wrong-origin",origin);
  assert.match(passkeySupportMessage(support),/puppy-clicker\.vercel\.app/);
 }
 for(const patch of [{secureContext:false},{hasPublicKeyCredential:false},
   {hasCredentials:false}]){
  const support=passkeySupport({...base,...patch});
  assert.deepEqual(support,{supported:false,reason:"unsupported"});
 }
});

test("passkey error codes map to player-readable messages",()=>{
 const cases={
  passkey_disabled:/no longer used for sign-in/,
  webauthn_credential_not_found:/No passkey for this Paw ID/,
  webauthn_credential_exists:/already has a passkey/,
  too_many_passkeys:/maximum number of passkeys/,
  email_not_confirmed:/email is not confirmed/,
  user_banned:/restricted/,
  NotAllowedError:/cancelled, or no Puppy Clicker passkey/,
  SecurityError:/could not use your Paw ID passkey on Puppy Clicker/
 };
 for(const [code,pattern] of Object.entries(cases)){
  assert.match(passkeyErrorMessage({code}),pattern,code);
  assert.match(passkeyErrorMessage(Object.assign(new Error(code),{name:code})),pattern,code);
 }
 assert.match(passkeyErrorMessage(new Error("???")),/could not complete/);
 assert.doesNotMatch(passkeyErrorMessage({code:"webauthn_verification_failed"}),
  /webauthn_verification_failed/);
});

test("auth-js WebAuthnError shapes map by code, name, and cause",()=>{
 // @supabase/auth-js wraps ceremony rejections: code is ERROR_*,
 // name keeps the DOMException name, cause is the DOMException.
 const webAuthn=(name,code,causeName=name)=>{
  const cause=new Error("raw browser detail");cause.name=causeName;
  const e=new Error("wrapped");e.name=name;e.code=code;e.cause=cause;
  return e;
 };
 const cases=[
  // Passthrough: the DOMException name says more than the code.
  [webAuthn("NotAllowedError","ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY"),
   "NotAllowedError",/cancelled, or no Puppy Clicker passkey/],
  [webAuthn("UnknownError","ERROR_AUTHENTICATOR_GENERAL_ERROR"),
   "ERROR_AUTHENTICATOR_GENERAL_ERROR",/could not finish creating the passkey/],
  [webAuthn("InvalidStateError","ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED"),
   "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED",/already has a passkey/],
  [webAuthn("AbortError","ERROR_CEREMONY_ABORTED"),
   "ERROR_CEREMONY_ABORTED",/was cancelled/],
  [webAuthn("ConstraintError","ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT"),
   "ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT",/can't create the kind of passkey/],
  [webAuthn("ConstraintError","ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT"),
   "ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT",/screen lock/],
  [webAuthn("SecurityError","ERROR_INVALID_RP_ID"),
   "ERROR_INVALID_RP_ID",/could not use your Paw ID passkey on Puppy Clicker/],
  [webAuthn("SecurityError","ERROR_INVALID_DOMAIN"),
   "ERROR_INVALID_DOMAIN",/could not use your Paw ID passkey on Puppy Clicker/],
  [webAuthn("NotSupportedError","ERROR_AUTHENTICATOR_NO_SUPPORTED_PUBKEYCREDPARAMS_ALG"),
   "ERROR_AUTHENTICATOR_NO_SUPPORTED_PUBKEYCREDPARAMS_ALG",/does not support the kind of passkey/],
  [webAuthn("NotSupportedError","ERROR_MALFORMED_PUBKEYCREDPARAMS"),
   "ERROR_MALFORMED_PUBKEYCREDPARAMS",/passkey setup/],
  [webAuthn("TypeError","ERROR_INVALID_USER_ID_LENGTH"),
   "ERROR_INVALID_USER_ID_LENGTH",/passkey setup/],
  [webAuthn("ConstraintError","ERROR_AUTO_REGISTER_USER_VERIFICATION_FAILURE"),
   "ERROR_AUTO_REGISTER_USER_VERIFICATION_FAILURE",/could not verify you/]
 ];
 for(const [error,code,pattern] of cases){
  assert.equal(passkeyErrorCode(error),code,code);
  assert.match(passkeyErrorMessage(error),pattern,code);
  // Diagnostic suffix carries name + code for support reports.
  assert.ok(passkeyErrorMessage(error).includes(`(${error.name} / ${error.code})`),code);
  assert.doesNotMatch(passkeyErrorMessage(error),/raw browser detail/);
 }
 // Name-only and cause-only shapes still resolve.
 assert.equal(passkeyErrorCode({name:"UnknownError"}),"UnknownError");
 const causeOnly=new Error("x");
 causeOnly.cause=Object.assign(new Error("y"),{name:"NotAllowedError"});
 assert.equal(passkeyErrorCode(causeOnly),"NotAllowedError");
});

test("unmapped errors show a safe diagnostic, never raw payloads",()=>{
 const weird=Object.assign(new Error("secret-token-abc credential-id-xyz"),{
  name:"WeirdError",code:"ERROR_SOMETHING_NEW"});
 const message=passkeyErrorMessage(weird);
 assert.match(message,/could not complete/);
 assert.ok(message.includes("(WeirdError / ERROR_SOMETHING_NEW)"));
 assert.doesNotMatch(message,/secret-token|credential-id/);
 // Non-identifier-shaped name/code are dropped, not displayed.
 const hostile={name:"<script>alert(1)</script>",code:"a b c",
  message:"token=abc123"};
 assert.equal(passkeyDiagnostic(hostile),"");
 assert.doesNotMatch(passkeyErrorMessage(hostile),/script|abc123|a b c/);
 // Known server codes stay clean (no diagnostic suffix).
 assert.doesNotMatch(
  passkeyErrorMessage({name:"AuthApiError",code:"passkey_disabled"}),
  /AuthApiError|passkey_disabled/);
});

test("wrapped ceremony errors keep code + diagnostic through register/sign-in",async()=>{
 await withSessionStorage(async()=>{
  const {impl}=fakeFetch(body=>({status:200,body:body.action.endsWith("options")
   ?{challengeId:"c1",options:{challenge:b64([1]),rp:{id:PASSKEY_RP_ID,name:"Paw ID"},
     user:{id:b64([2]),name:"u",displayName:"U"},allowCredentials:[]}}
   :{passkey:{id:"pk1"}}}));
  const ceremony=async()=>{const e=new Error("cancelled");
   e.name="NotAllowedError";throw e;};
  const client={auth:{getSession:async()=>({data:{session:{access_token:"t"}}})}};
  await withFetch(impl,async()=>{
   for(const attempt of [
    ()=>registerPupPasskey(client,{support:OK,credentials:{create:ceremony}}),
    ()=>signInWithPupPasskey(client,async()=>({}),{support:OK,credentials:{get:ceremony}})]){
    await assert.rejects(attempt,e=>{
     assert.equal(e.passkeyCode,"NotAllowedError");
     assert.match(passkeyErrorMessage(e),/cancelled, or no Puppy Clicker passkey/);
     return true;
    });
   }
  });
  assert.equal(pendingSessionChoice(),null);
 });
});
test("passkey sign-in: options, ceremony, token_hash, Paw ID verification",async()=>{
 await withSessionStorage(async()=>{
  const calls=[];
  const {impl,calls:fetches}=fakeFetch(body=>{
   calls.push(body.action);
   if(body.action==="auth-options")return {status:200,body:{challengeId:"c1",
    options:{challenge:b64([1]),rpId:PASSKEY_RP_ID,allowCredentials:[],
     userVerification:"required"}}};
   assert.equal(body.challengeId,"c1");
   assert.equal(body.response.id,"cred-1");
   assert.equal(body.response.response.signature,b64([8]));
   return {status:200,body:{token_hash:"hash1",otp_type:"magiclink"}};
  });
  const client={auth:{verifyOtp:async arg=>{
   calls.push(["verifyOtp",arg,isPublicSessionMode(),pendingSessionChoice()?.context]);
   return {data:{},error:null};
  }}};
  const credentials={get:async({publicKey})=>{
   assert.equal(publicKey.rpId,PASSKEY_RP_ID);
   assert.ok(publicKey.challenge instanceof ArrayBuffer);
   return fakeCredential();
  }};
  const verify=async(c,opts)=>{calls.push(["verify",c===client,opts]);
   return {id:"pup1",username:"harleytg"};};
  const account=await withFetch(impl,()=>
   signInWithPupPasskey(client,verify,{support:OK,credentials}));
  assert.equal(account.username,"harleytg");
  assert.deepEqual(calls,["auth-options","auth-verify",
   ["verifyOtp",{token_hash:"hash1",type:"magiclink"},true,"signin"],
   ["verify",true,{force:true}]]);
  assert.ok(fetches.every(([url])=>url.endsWith("/functions/v1/paw-id-auth")));
  assert.equal(pendingSessionChoice().context,"signin");
 });
});
test("cancelled/failed passkey sign-in clears marker and restores mode",async()=>{
 await withSessionStorage(async()=>{
  let verified=false;
  const {impl}=fakeFetch(body=>body.action==="auth-options"
   ?{status:200,body:{challengeId:"c1",options:{challenge:b64([1]),allowCredentials:[]}}}
   :{status:401,body:{error:"PASSKEY_SIGNIN_INVALID"}});
  const client={auth:{verifyOtp:async()=>({error:null})}};
  await withFetch(impl,async()=>{
   await assert.rejects(signInWithPupPasskey(client,
    async()=>{verified=true;},{support:OK,credentials:{get:async()=>{
     const e=new Error("cancelled");e.name="NotAllowedError";throw e;}}}),
    e=>e.passkeyCode==="NotAllowedError");
   await assert.rejects(signInWithPupPasskey(client,
    async()=>{verified=true;},{support:OK,credentials:{get:async()=>fakeCredential()}}),
    e=>e.passkeyCode==="PASSKEY_SIGNIN_INVALID");
  });
  assert.equal(verified,false);
  assert.equal(pendingSessionChoice(),null);
  assert.equal(isPublicSessionMode(),false);
 });
});
test("a minted session without Paw ID verification never signs in",async()=>{
 await withSessionStorage(async()=>{
  const {impl}=fakeFetch(body=>body.action==="auth-options"
   ?{status:200,body:{challengeId:"c1",options:{challenge:b64([1]),allowCredentials:[]}}}
   :{status:200,body:{token_hash:"h",otp_type:"magiclink"}});
  const client={auth:{verifyOtp:async()=>({error:null})}};
  await withFetch(impl,()=>assert.rejects(
   signInWithPupPasskey(client,async()=>{throw new Error("PAW_ID_BLOCKED");},
    {support:OK,credentials:{get:async()=>fakeCredential()}}),/PAW_ID_BLOCKED/));
  assert.equal(pendingSessionChoice(),null);
  assert.equal(isPublicSessionMode(),false);
 });
});
test("wrong origin never starts a ceremony",async()=>{
 await withSessionStorage(async()=>{
  let called=false;
  const client={auth:{signInWithPasskey:async()=>{called=true;},
   registerPasskey:async()=>{called=true;}}};
  const support={supported:false,reason:"wrong-origin"};
  await assert.rejects(signInWithPupPasskey(client,async()=>{},{support}),
   e=>e.passkeyCode==="PUP_PASSKEY_WRONG_ORIGIN");
  await assert.rejects(registerPupPasskey(client,{support}),
   e=>e.passkeyCode==="PUP_PASSKEY_WRONG_ORIGIN");
  assert.equal(called,false);
  assert.equal(pendingSessionChoice(),null);
 });
});

test("register/list/delete: custom both sites + legacy routing",async()=>{
 const seen=[];
 const {impl,calls}=fakeFetch(body=>{
  seen.push(body.action==="list"?["list",body.scope]:body.action);
  if(body.action==="register-options")return {status:200,body:{challengeId:"c2",
   options:{challenge:b64([1]),rp:{id:PASSKEY_RP_ID,name:"Paw ID"},
    user:{id:b64([2]),name:"u",displayName:"U"},excludeCredentials:[]}}};
  if(body.action==="register-verify")return {status:201,body:{passkey:
   {id:"pk1",friendly_name:"Puppy Clicker passkey",source:"puppy",rp_id:PASSKEY_RP_ID}}};
  if(body.action==="list")return {status:200,body:{passkeys:[
   {id:"kk1",friendly_name:"Kitty Tap passkey",source:"kitty",rp_id:"kittytap.vercel.app",created_at:"2026-12-31T00:00:00Z"},
   {id:"pk1",friendly_name:"Puppy Clicker passkey",source:"puppy",rp_id:PASSKEY_RP_ID,created_at:"2026-12-31T01:00:00Z"}]}};
  return {status:200,body:{removed:true}};
 });
 const client={auth:{
  getSession:async()=>({data:{session:{access_token:"tok"}}}),
  passkey:{list:async()=>({data:[{id:"old1",friendly_name:"Google Password Manager"}],error:null}),
   delete:async arg=>{seen.push(["legacy-delete",arg]);return {error:null};}}}};
 await withFetch(impl,async()=>{
  const created=await registerPupPasskey(client,
   {support:OK,credentials:{create:async({publicKey})=>{
     assert.equal(publicKey.rp.id,PASSKEY_RP_ID);
     assert.ok(publicKey.user.id instanceof ArrayBuffer);
     return fakeCredential();}}});
  assert.equal(created.id,"pk1");
  // Both custom sites (scope:"all") + legacy, puppy first, legacy last.
  const all=await listPupPasskeys(client);
  assert.deepEqual(all.map(p=>[p.id,p.source]),
   [["pk1","puppy"],["kk1","kitty"],["old1","legacy"]]);
  assert.equal(all[2].rp_id,"puppy-clicker.vercel.app");
  // Delete routing: object form and (id, source) form.
  await deletePupPasskey(client,all[1]);
  await deletePupPasskey(client,"old1","legacy");
  await deletePupPasskey(client,{id:"pk1",source:"puppy"});
 });
 assert.deepEqual(seen,["register-options","register-verify",["list","all"],
  "remove",["legacy-delete",{passkeyId:"old1"}],"remove"]);
 // Bearer token only on authenticated actions.
 assert.equal(calls[0][2].Authorization,"Bearer tok");
});
test("legacy list failure never breaks the custom list (and vice versa)",async()=>{
 const {impl}=fakeFetch(body=>({status:200,body:{passkeys:
  [{id:"pk1",source:"puppy",rp_id:PASSKEY_RP_ID}]}}));
 const legacyDown={auth:{
  getSession:async()=>({data:{session:{access_token:"tok"}}}),
  passkey:{list:async()=>({data:null,error:{code:"passkey_disabled"}})}}};
 await withFetch(impl,async()=>{
  assert.deepEqual((await listPupPasskeys(legacyDown)).map(p=>p.id),["pk1"]);
 });
 const {impl:implDown}=fakeFetch(()=>({status:503,body:{error:"PASSKEY_UNAVAILABLE"}}));
 const legacyUp={auth:{
  getSession:async()=>({data:{session:{access_token:"tok"}}}),
  passkey:{list:async()=>({data:[{id:"old1"}],error:null})}}};
 await withFetch(implDown,async()=>{
  const only=await listPupPasskeys(legacyUp);
  assert.deepEqual(only.map(p=>[p.id,p.source]),[["old1","legacy"]]);
 });
 // Both down: surfaces the custom verifier's error.
 await withFetch(implDown,()=>assert.rejects(listPupPasskeys(legacyDown),
  e=>e.passkeyCode==="PASSKEY_UNAVAILABLE"));
});
test("PASSKEY_* server codes map to Puppy Clicker wording",()=>{
 const cases={
  PASSKEY_UNAVAILABLE:/Puppy Clicker passkeys are temporarily unavailable/,
  PASSKEY_RATE_LIMIT:/Too many passkey attempts/,
  PASSKEY_CHALLENGE_EXPIRED:/expired/,
  PASSKEY_SIGNIN_INVALID:/No Puppy Clicker passkey/,
  PASSKEY_REGISTER_INVALID:/could not be added/,
  PASSKEY_ALREADY_REGISTERED:/already has a Puppy Clicker passkey/,
  PASSKEY_LIMIT_REACHED:/maximum number of Puppy Clicker passkeys/,
  PASSKEY_AUTH_REQUIRED:/add a Puppy Clicker passkey/,
  PASSKEY_NOT_FOUND:/already removed/
 };
 for(const [code,pattern] of Object.entries(cases))
  assert.match(passkeyErrorMessage({code}),pattern,code);
});
test("client opt-in is web-only; UI is wired through the shared gates",()=>{
 const supabase=read("../src/lib/supabase.js");
 assert.match(supabase,/experimental:\{passkey:true\}/);
 assert.match(supabase,/typeof window!=="undefined"/);
 const gate=read("../src/game/web/AccountGate.jsx");
 assert.match(gate,/signInWithPupPasskey\(client,verifyPuppySession\)/);
 assert.match(gate,/Sign in with a passkey/);
 assert.match(gate,/passkeySupport\.supported/);
 const dashboard=read("../src/account/AccountDashboard.jsx");
 assert.match(dashboard,/registerPupPasskey\(client\)/);
 assert.match(dashboard,/listPupPasskeys\(client\)/);
 assert.match(dashboard,/deletePupPasskey\(client,passkey\)/);
 assert.match(dashboard,/Add a Puppy Clicker passkey on this device/);
 assert.match(dashboard,/Kitty Tap · kittytap\.vercel\.app/);
 assert.match(dashboard,/old passkey — no longer used for sign-in/);
 // Registration re-checks the session owns this Paw ID first.
 assert.match(dashboard,/checked\.id!==pupAccount\.id/);
});

test("passkey row Remove button stays compact, not full-width",()=>{
 const css=read("../src/styles/shared/account.css");
 // .site-frame button.account-auth-text-button is width:100% for stacked
 // forms; without this override it crushes the passkey name on mobile.
 assert.match(css,/\.site-frame \.pup-passkey-row>button\.account-auth-text-button\{width:auto;flex:none/);
});

test("base64url + native option conversion round-trips",()=>{
 const bytes=new Uint8Array([0,1,2,250,251,252]);
 assert.deepEqual(new Uint8Array(b64urlToBuffer(bufferToB64url(bytes.buffer))),bytes);
 const creation=creationOptionsToNative({challenge:b64([1]),
  user:{id:b64([2]),name:"u"},excludeCredentials:[{id:b64([3]),type:"public-key"}]});
 assert.ok(creation.challenge instanceof ArrayBuffer);
 assert.ok(creation.user.id instanceof ArrayBuffer);
 assert.ok(creation.excludeCredentials[0].id instanceof ArrayBuffer);
 const request=requestOptionsToNative({challenge:b64([1]),allowCredentials:[]});
 assert.ok(request.challenge instanceof ArrayBuffer);
 const json=credentialToJSON(fakeCredential());
 assert.equal(json.response.transports[0],"internal");
 assert.equal(json.response.userHandle,b64([9]));
});

test("verifier SQL + function enforce the security invariants",()=>{
 const sql=read("../supabase/migrations/20261231050000_paw_id_passkey_both_sites.sql");
 assert.match(sql,/check\(rp_id in \('puppy-clicker\.vercel\.app','kittytap\.vercel\.app'\)\)/);
 assert.match(sql,/add column if not exists rp_id text/);
 assert.match(sql,/default 'kittytap\.vercel\.app'/); // old Kitty fn keeps working pre-redeploy
 assert.match(sql,/revoke all on public\.paw_id_passkeys from public,anon,authenticated/);
 assert.match(sql,/revoke all on public\.paw_id_passkey_challenges from public,anon,authenticated/);
 const fn=read("../supabase/functions/paw-id-auth/passkey.ts");
 // Both sites allowlisted; RP derived from Origin, never the body.
 assert.match(fn,/"https:\/\/puppy-clicker\.vercel\.app":\{rpId:"puppy-clicker\.vercel\.app"/);
 assert.match(fn,/"https:\/\/kittytap\.vercel\.app":\{rpId:"kittytap\.vercel\.app"/);
 assert.match(fn,/const site=SITES\[origin\]/);
 assert.doesNotMatch(fn,/body\.(rpId|rp_id|origin)/);
 assert.match(fn,/expectedOrigin:ORIGIN,expectedRPID:RP_ID/);
 assert.match(fn,/requireUserVerification:true/);
 assert.match(fn,/is\("used_at",null\)/); // single-use challenge consume
 assert.match(fn,/\.eq\("rp_id",rpId\)/); // challenge bound to RP
 assert.match(fn,/CHALLENGE_TTL_MS=5\*60\*1000/);
 assert.match(fn,/newCounter<=Number\(cred\.counter\)/); // clone detection
 assert.match(fn,/generateLink/);
 // list scope:"all" + remove-any-own are authenticated + user-scoped.
 assert.match(fn,/body\.scope!=="all"/);
 assert.match(fn,/\.eq\("auth_user_id",user\.id\)/);
 // CORS: only a validated origin is echoed; unknown origin 403s.
 assert.match(fn,/site\?\{"access-control-allow-origin":site\.origin\}/);
 assert.match(fn,/ORIGIN_NOT_ALLOWED/);
});

// passkey.ts cannot be imported in Node (npm:/jsr: specifiers, Deno
// env), so its #auth-log notify block is extracted between markers
// and exercised with a stubbed admin client plus the REAL shared
// notify module (_shared/auth-discord-webhook.ts) it now imports.
import vm from "node:vm";
const hook=await import("../supabase/functions/_shared/auth-discord-webhook.ts");
function loadNotifyBlock(admin){
 const fn=read("../supabase/functions/paw-id-auth/passkey.ts");
 const start=fn.indexOf("// --- #auth-log notify");
 const end=fn.indexOf("// --- end #auth-log notify ---");
 assert.ok(start>=0&&end>start,"notify block markers present");
 const block=fn.slice(start,end);
 const sandbox={admin,console:{error(){},log(){}},
  clientIp:hook.clientIp,notifyAuthEvent:hook.notifyAuthEvent,
  pupAvatarUrl:hook.pupAvatarUrl,siteForOrigin:hook.siteForOrigin,
  summarizeUserAgent:hook.summarizeUserAgent,
  browserSessionId:req=>{
  const sid=req.headers.get("x-pup-session-id")||"";
  return /^[0-9a-f-]{36}$/i.test(sid)?sid:null;}};
 return vm.runInNewContext(
  block+";({schedulePasskeyAuthNotify})",sandbox);
}
const KITTY={rpId:"kittytap.vercel.app",origin:"https://kittytap.vercel.app",
 source:"kitty",name:"Kitty Tap",defaultName:"Kitty Tap passkey",
 logo:"https://kittytap.vercel.app/assets/logos/kitty_clicker.png"};
const PUPPY={rpId:"puppy-clicker.vercel.app",
 origin:"https://puppy-clicker.vercel.app",source:"puppy",
 name:"Puppy Clicker",defaultName:"Puppy Clicker passkey",
 logo:"https://puppy-clicker.vercel.app/assets/logos/puppy_clicker.png"};
const notifyReq=(headers={})=>new Request("https://example.com/fn",
 {method:"POST",headers:{"user-agent":
  "Mozilla/5.0 (Linux; Android 14) Chrome/120.0 Mobile Safari/537.36",
  "x-forwarded-for":"45.33.32.156",
  "x-pup-session-id":"3ff874c2-1111-4111-8111-111111111111",...headers},
  body:"{}"});
function notifyAdmin({account=null,rpcImpl=null,enrichThrows=false}={}){
 const rpcCalls=[];
 return {rpcCalls,
  from(){if(enrichThrows)throw new Error("db down");
   return {select(){return this;},eq(){return this;},
    maybeSingle:async()=>({data:account})};},
  rpc:async(fn,args)=>{rpcCalls.push([fn,args]);
   if(rpcImpl)return rpcImpl(fn,args);
   return {data:{queued:true},error:null};}};
}

test("passkey auth-log notify: success posts site + Passkey via Vault RPC",async()=>{
 const admin=notifyAdmin({account:{username:"harleytg",
  display_name:"HarleyTG",discord_user_id:"1459731143472713922",
  status:"active",player_uuid:"b5c30c98-9130-4e18-b4db-ec65127044af",
  created_at:"2026-09-30T00:00:00Z"}});
 const {schedulePasskeyAuthNotify}=loadNotifyBlock(admin);
 await schedulePasskeyAuthNotify({site:KITTY,req:notifyReq(),
  status:"success",accountUuid:"acct-1",username:"harleytg"});
 assert.equal(admin.rpcCalls.length,1);
 const [fn,args]=admin.rpcCalls[0];
 assert.equal(fn,"pup_web_notify_auth_discord");
 const embed=args.p_payload.embeds[0];
 assert.equal(embed.author.name,"✅ Successful login — HarleyTG (@harleytg)");
 assert.equal(embed.author.url,"https://kittytap.vercel.app");
 assert.equal(embed.author.icon_url,KITTY.logo);
 const lines=embed.description.split("\n");
 assert.equal(lines[0],
  "**Site:** Kitty Tap · kittytap.vercel.app · **Method:** Passkey · **Status:** Success");
 assert.ok(lines.includes("**Device:** Chrome/Android"));
 assert.ok(lines.includes("**IP:** [||45.33.32.156||] · **Session:** 3ff874c2"));
 assert.ok(lines.includes("**Discord:** [||1459731143472713922||]"));
 assert.ok(lines.includes("**ID:** [||b5c30c98-9130-4e18-b4db-ec65127044af||]"));
 assert.equal(embed.footer.text,"Account: Active · Created: 2026-09-30");
 assert.doesNotMatch(JSON.stringify(args),/token_hash|webhook/i);
});

test("passkey auth-log notify: known-credential failure posts, notify errors never throw",async()=>{
 // RPC itself explodes: the background task still resolves, so
 // auth-verify (which never awaits it) cannot be broken by Discord.
 const admin=notifyAdmin({rpcImpl:()=>{throw new Error("rpc down");}});
 const {schedulePasskeyAuthNotify}=loadNotifyBlock(admin);
 await schedulePasskeyAuthNotify({site:PUPPY,req:notifyReq(),
  status:"failure",reason:"verification_failed",accountUuid:"acct-1"});
 assert.equal(admin.rpcCalls.length,1);
 const embed=admin.rpcCalls[0][1].p_payload.embeds[0];
 assert.equal(embed.description.split("\n")[0],
  "**Site:** Puppy Clicker · puppy-clicker.vercel.app · **Method:** Passkey · **Status:** Failed");
 assert.match(embed.description,/Passkey sign-in invalid \(PASSKEY_SIGNIN_INVALID\)/);
 assert.equal(embed.author.icon_url,PUPPY.logo);
 // Enrichment failure still posts the basic embed.
 const admin2=notifyAdmin({enrichThrows:true});
 const block2=loadNotifyBlock(admin2);
 await block2.schedulePasskeyAuthNotify({site:PUPPY,req:notifyReq(),
  status:"failure",reason:"clone_counter",accountUuid:"acct-1",
  username:"harleytg"});
 assert.equal(admin2.rpcCalls.length,1);
 assert.match(admin2.rpcCalls[0][1].p_payload.embeds[0].description,
  /PASSKEY_SIGNIN_INVALID/);
});

test("passkey notify wiring: only known-credential auth-verify outcomes post",()=>{
 const fn=read("../supabase/functions/paw-id-auth/passkey.ts");
 const authVerify=fn.slice(fn.indexOf('body.action==="auth-verify"'),
  fn.indexOf('body.action==="register-options"'));
 // Unknown credential / expired challenge stay silent (spam surface):
 // no notify call before the credential is known to exist.
 const unknownAt=authVerify.indexOf("if(!cred)");
 assert.ok(unknownAt>0);
 assert.doesNotMatch(authVerify.slice(0,unknownAt),
  /schedulePasskeyAuthNotify\(\{site/);
 for(const reason of ["verification_failed","clone_counter",
  "account_gate","server_error"])
  assert.match(authVerify,new RegExp('reason:"'+reason+'"'),reason);
 assert.match(authVerify,/status:"success"/);
 // Background only: auth-verify never awaits the notify task.
 assert.doesNotMatch(fn,/await schedulePasskeyAuthNotify/);
 // Register/list/remove/auth-options are not sign-ins: no posts.
 for(const action of ["auth-options","register-options",
  "register-verify","list","remove"]){
  const start=fn.indexOf('body.action==="'+action+'"');
  assert.ok(start>0,action);
  const rest=fn.slice(start);
  const next=rest.indexOf('body.action===',10);
  const section=next>0?rest.slice(0,next):rest;
  assert.doesNotMatch(section,/schedulePasskeyAuthNotify\(\{site/,action);
 }
 // Shared notify module (same Vault RPC); webhook URL never in file.
 assert.match(fn,/from "..\/_shared\/auth-discord-webhook\.ts"/);
 assert.match(fn,/notifyAuthEvent\(n,\{db:admin\}\)/);
 assert.doesNotMatch(fn,/discord\.com\/api\/webhooks/);
});
