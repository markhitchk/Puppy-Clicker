import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PASSKEY_ORIGIN,passkeySupport,passkeySupportMessage,
 passkeyErrorCode,passkeyErrorMessage,passkeyDiagnostic,
 signInWithPupPasskey,registerPupPasskey,
 listPupPasskeys,deletePupPasskey} from "../src/lib/passkeys.js";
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

test("passkeys are gated to the production origin and WebAuthn browsers",()=>{
 const base={origin:PASSKEY_ORIGIN,secureContext:true,
  hasPublicKeyCredential:true,hasCredentials:true};
 assert.deepEqual(passkeySupport(base),OK);
 // Preview deployments and localhost can never use the production
 // Relying Party ID, so they get an explanation, not a raw error.
 for(const origin of ["https://puppy-clicker-harleytghq-8739.vercel.app",
   "http://localhost:5173","https://puppy-clicker-harleys-studios.vercel.app",undefined]){
  const support=passkeySupport({...base,origin});
  assert.equal(support.supported,false,origin);
  assert.equal(support.reason,"wrong-origin",origin);
  assert.match(passkeySupportMessage(support),/puppy-clicker\.vercel\.app/);
 }
 for(const patch of [{secureContext:false},{hasPublicKeyCredential:false},
   {hasCredentials:false}]){
  const support=passkeySupport({...base,...patch});
  assert.equal(support.supported,false);
  assert.equal(support.reason,"unsupported");
  assert.match(passkeySupportMessage(support),/does not support passkeys/);
 }
});

test("passkey error codes map to player-readable messages",()=>{
 const cases={
  passkey_disabled:/not turned on/,
  webauthn_credential_not_found:/No passkey for this Pup Account/,
  webauthn_credential_exists:/already has a passkey/,
  too_many_passkeys:/maximum number of passkeys/,
  email_not_confirmed:/email is not confirmed/,
  user_banned:/restricted/,
  NotAllowedError:/cancelled, or no passkey/,
  SecurityError:/only work at puppy-clicker\.vercel\.app/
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
   "NotAllowedError",/cancelled, or no passkey/],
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
   "ERROR_INVALID_RP_ID",/only work at puppy-clicker\.vercel\.app/],
  [webAuthn("SecurityError","ERROR_INVALID_DOMAIN"),
   "ERROR_INVALID_DOMAIN",/only work at puppy-clicker\.vercel\.app/],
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
  const ceremony=()=>{
   const cause=new Error("The operation either timed out or was not allowed");
   cause.name="NotAllowedError";
   const e=new Error(cause.message);
   e.name="NotAllowedError";
   e.code="ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY";
   e.cause=cause;
   return {data:null,error:e};
  };
  const client={auth:{registerPasskey:async()=>ceremony(),
   signInWithPasskey:async()=>ceremony()}};
  for(const attempt of [
   ()=>registerPupPasskey(client,{support:OK}),
   ()=>signInWithPupPasskey(client,async()=>({}),{support:OK})]){
   await assert.rejects(attempt,e=>{
    assert.equal(e.passkeyCode,"NotAllowedError");
    assert.match(passkeyErrorMessage(e),/cancelled, or no passkey/);
    assert.ok(passkeyErrorMessage(e)
     .includes("(NotAllowedError / ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY)"));
    return true;
   });
  }
  assert.equal(pendingSessionChoice(),null);
 });
});

test("passkey sign-in runs provisional-public + pending choice + Pup verification",async()=>{
 await withSessionStorage(async()=>{
  const calls=[];
  const client={auth:{signInWithPasskey:async()=>{
   calls.push(["ceremony",isPublicSessionMode(),pendingSessionChoice()?.context]);
   return {data:{session:{access_token:"x"},user:{id:"u1"}},error:null};
  }}};
  const verify=async(c,opts)=>{
   calls.push(["verify",c===client,opts]);
   return {id:"pup1",username:"harleytg"};
  };
  const account=await signInWithPupPasskey(client,verify,{support:OK});
  assert.equal(account.username,"harleytg");
  assert.deepEqual(calls,[["ceremony",true,"signin"],["verify",true,{force:true}]]);
  // Success keeps the marker armed for the Stay-signed-in screen.
  assert.equal(pendingSessionChoice().context,"signin");
  assert.equal(isPublicSessionMode(),true);
 });
});

test("cancelled/failed passkey sign-in clears the marker and restores storage mode",async()=>{
 await withSessionStorage(async()=>{
  let verified=false;
  const cancelled={auth:{signInWithPasskey:async()=>{
   const e=new Error("cancelled");e.name="NotAllowedError";throw e;
  }}};
  await assert.rejects(
   signInWithPupPasskey(cancelled,async()=>{verified=true;},{support:OK}),
   e=>e.passkeyCode==="NotAllowedError");
  assert.equal(verified,false);
  assert.equal(pendingSessionChoice(),null);
  assert.equal(isPublicSessionMode(),false);

  const notFound={auth:{signInWithPasskey:async()=>
   ({data:null,error:{code:"webauthn_credential_not_found"}})}};
  await assert.rejects(
   signInWithPupPasskey(notFound,async()=>{verified=true;},{support:OK}),
   e=>e.passkeyCode==="webauthn_credential_not_found");
  assert.equal(verified,false);
  assert.equal(pendingSessionChoice(),null);
  assert.equal(isPublicSessionMode(),false);
 });
});

test("a Supabase session without Pup verification never signs in",async()=>{
 await withSessionStorage(async()=>{
  const client={auth:{signInWithPasskey:async()=>
   ({data:{session:{access_token:"x"},user:{id:"u1"}},error:null})}};
  await assert.rejects(
   signInWithPupPasskey(client,async()=>{throw new Error("PUP_ACCOUNT_BLOCKED");},{support:OK}),
   /PUP_ACCOUNT_BLOCKED/);
  assert.equal(pendingSessionChoice(),null);
  assert.equal(isPublicSessionMode(),false);
  // No session in the response is a failure too, verification not run.
  const empty={auth:{signInWithPasskey:async()=>({data:{},error:null})}};
  await assert.rejects(
   signInWithPupPasskey(empty,async()=>{throw new Error("must not run");},{support:OK}),
   e=>e.passkeyCode==="PUP_PASSKEY_NO_SESSION");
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

test("register/list/delete wrap the Supabase passkey API",async()=>{
 const seen=[];
 const client={auth:{
  registerPasskey:async()=>({data:{id:"pk1",friendly_name:"Google Password Manager"},error:null}),
  passkey:{
   list:async()=>({data:[{id:"pk1",friendly_name:"Google Password Manager"}],error:null}),
   delete:async(arg)=>{seen.push(arg);return {data:null,error:null};}
  }
 }};
 assert.equal((await registerPupPasskey(client,{support:OK})).id,"pk1");
 assert.equal((await listPupPasskeys(client)).length,1);
 await deletePupPasskey(client,"pk1");
 assert.deepEqual(seen,[{passkeyId:"pk1"}]);
 const failing={auth:{passkey:{list:async()=>
  ({data:null,error:{code:"passkey_disabled"}})}}};
 await assert.rejects(listPupPasskeys(failing),
  e=>e.passkeyCode==="passkey_disabled");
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
 assert.match(dashboard,/deletePupPasskey\(client,passkeyId\)/);
 assert.match(dashboard,/Add a passkey on this device/);
 // Registration re-checks the session owns this Pup Account first.
 assert.match(dashboard,/checked\.id!==pupAccount\.id/);
});

test("passkey row Remove button stays compact, not full-width",()=>{
 const css=read("../src/styles/shared/account.css");
 // .site-frame button.account-auth-text-button is width:100% for stacked
 // forms; without this override it crushes the passkey name on mobile.
 assert.match(css,/\.site-frame \.pup-passkey-row>button\.account-auth-text-button\{width:auto;flex:none/);
});
