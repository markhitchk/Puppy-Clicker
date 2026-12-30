import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PASSKEY_ORIGIN,passkeySupport,passkeySupportMessage,
 passkeyErrorMessage,signInWithPupPasskey,registerPupPasskey,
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
