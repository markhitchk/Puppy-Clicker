import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {completeRecoveryCallback,emailLinkVerifyType,
 emailLinkMessage} from "../src/game/web/recoveryCallback.js";
import {pendingSessionChoice,isPublicSessionMode,
 setPublicSessionMode} from "../src/lib/sessionDuration.js";

const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
function fakeStorage(){
 const map=new Map();
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),
  removeItem:k=>map.delete(k),key:i=>[...map.keys()][i]??null,
  get length(){return map.size;}};
}
// Run fn on a fake /recovery page with the given query string, with
// fresh sessionStorage. Records history.replaceState calls (the URL
// scrub) and applies them to the fake location like a browser would.
async function withRecoveryPage(search,fn){
 const previous={location:globalThis.location,history:globalThis.history,
  sessionStorage:globalThis.sessionStorage};
 const scrubbed=[];
 globalThis.sessionStorage=fakeStorage();
 globalThis.location={pathname:"/recovery",search,hash:""};
 globalThis.history={state:null,replaceState:(state,title,url)=>{
  scrubbed.push(url);
  const parsed=new URL(url,"https://puppy-clicker.vercel.app");
  globalThis.location={pathname:parsed.pathname,search:parsed.search,
   hash:parsed.hash};
 }};
 try{return await fn(scrubbed);}
 finally{
  for(const [key,value] of Object.entries(previous)){
   if(value===undefined)delete globalThis[key];
   else globalThis[key]=value;
  }
 }
}
// Mock Supabase client. sessionUser is who getSession reports; a
// successful verify/exchange installs resultUser (default: same).
function mockClient({sessionUser=null,resultUser="user-1",
 verifyError=null,exchangeError=null,installOnError=null,
 noSession=false}={}){
 const calls={verifyOtp:[],exchange:[],signOut:[]};
 let current=sessionUser;
 const client={auth:{
  getSession:async()=>({data:{session:current
   ?{access_token:"x",user:{id:current}}:null}}),
  verifyOtp:async args=>{
   calls.verifyOtp.push(args);
   if(verifyError){
    if(installOnError)current=installOnError;
    return {data:{session:null,user:null},error:verifyError};
   }
   if(noSession)return {data:{session:null,user:{id:resultUser}},error:null};
   current=resultUser;
   return {data:{session:{access_token:"y",user:{id:resultUser}},
    user:{id:resultUser}},error:null};
  },
  exchangeCodeForSession:async code=>{
   calls.exchange.push(code);
   if(exchangeError){
    if(installOnError)current=installOnError;
    return {data:{session:null,user:null},error:exchangeError};
   }
   current=resultUser;
   return {data:{session:{access_token:"y",user:{id:resultUser}},
    user:{id:resultUser}},error:null};
  },
  signOut:async args=>{calls.signOut.push(args);current=null;
   return {error:null};}
 }};
 return {client,calls,currentUser:()=>current};
}
const TOKEN="token-hash-value-1234567890";

test("link types map to Supabase verifyOtp types (signup/magiclink -> email)",()=>{
 // Supabase's confirmation URL uses type=email for sign-up and magic
 // links; 'signup'/'magiclink' verifyOtp types are deprecated.
 assert.equal(emailLinkVerifyType("recovery"),"recovery");
 assert.equal(emailLinkVerifyType("email_change"),"email_change");
 assert.equal(emailLinkVerifyType("invite"),"invite");
 assert.equal(emailLinkVerifyType("signup"),"email");
 assert.equal(emailLinkVerifyType("magiclink"),"email");
 assert.equal(emailLinkVerifyType("email"),"email");
 for(const bad of ["sms","phone_change","recovery2","",null,undefined,
   "constructor","__proto__"])
  assert.equal(emailLinkVerifyType(bad),null,String(bad));
});

test("token_hash links verify cross-browser per type, provisional-public",async()=>{
 for(const [type,verifyType] of [["recovery","recovery"],
   ["email_change","email_change"],["invite","invite"],
   ["signup","email"],["magiclink","email"],["email","email"]]){
  await withRecoveryPage(`?token_hash=${TOKEN}&type=${type}`,async scrubbed=>{
   const {client,calls}=mockClient();
   const result=await completeRecoveryCallback(client);
   assert.deepEqual(calls.verifyOtp,[{token_hash:TOKEN,type:verifyType}],type);
   assert.deepEqual(calls.exchange,[],type);
   assert.equal(result.status,"complete",type);
   assert.equal(result.type,type,type);
   assert.equal(result.session,true,type);
   assert.equal(result.switchedAccount,false,type);
   // Same gates as every sign-in: tab-only token + Stay-signed-in.
   assert.equal(isPublicSessionMode(),true,type);
   assert.equal(pendingSessionChoice()?.context,"recovery",type);
   assert.deepEqual(scrubbed,["/recovery"],type);
   assert.equal(globalThis.location.search,"",type);
  });
 }
});

test("PKCE ?code= links still work unchanged for old emails",async()=>{
 await withRecoveryPage("?code=pkce-code-1234567890",async scrubbed=>{
  const {client,calls}=mockClient();
  const result=await completeRecoveryCallback(client);
  assert.deepEqual(calls.exchange,["pkce-code-1234567890"]);
  assert.deepEqual(calls.verifyOtp,[]);
  assert.equal(result.status,"complete");
  assert.equal(result.type,"recovery");
  assert.equal(isPublicSessionMode(),true);
  assert.equal(pendingSessionChoice()?.context,"recovery");
  assert.deepEqual(scrubbed,["/recovery"]);
 });
});

test("token_hash wins when a link carries both shapes",async()=>{
 await withRecoveryPage(`?code=pkce-code-1234567890&token_hash=${TOKEN}&type=recovery`,
  async()=>{
   const {client,calls}=mockClient();
   await completeRecoveryCallback(client);
   assert.equal(calls.verifyOtp.length,1);
   assert.deepEqual(calls.exchange,[]);
  });
});

test("verifyOtp failure cleans up: pending cleared, mode restored",async()=>{
 await withRecoveryPage(`?token_hash=${TOKEN}&type=recovery`,async scrubbed=>{
  const {client,calls}=mockClient({verifyError:{code:"otp_expired"}});
  await assert.rejects(completeRecoveryCallback(client),
   /EMAIL_LINK_INVALID/);
  assert.equal(pendingSessionChoice(),null);
  assert.equal(isPublicSessionMode(),false);
  assert.deepEqual(calls.signOut,[]); // no half-session was installed
  assert.deepEqual(scrubbed,["/recovery"]);
 });
 // A player already in public mode stays in public mode on failure.
 await withRecoveryPage(`?token_hash=${TOKEN}&type=signup`,async()=>{
  setPublicSessionMode(true);
  const {client}=mockClient({verifyError:{code:"otp_expired"}});
  await assert.rejects(completeRecoveryCallback(client),
   /EMAIL_LINK_INVALID/);
  assert.equal(isPublicSessionMode(),true);
  assert.equal(pendingSessionChoice(),null);
 });
});

test("failure that installed a different user's session removes it",async()=>{
 await withRecoveryPage(`?token_hash=${TOKEN}&type=magiclink`,async()=>{
  const {client,calls,currentUser}=mockClient({
   sessionUser:"user-before",
   verifyError:{code:"otp_expired"},installOnError:"user-other"});
  await assert.rejects(completeRecoveryCallback(client),
   /EMAIL_LINK_INVALID/);
  assert.deepEqual(calls.signOut,[{scope:"local"}]);
  assert.equal(currentUser(),null);
  assert.equal(pendingSessionChoice(),null);
  assert.equal(isPublicSessionMode(),false);
 });
});

test("unknown type, missing token and malformed links never call verifyOtp",async()=>{
 for(const search of [
   `?token_hash=${TOKEN}&type=sms`,
   `?token_hash=${TOKEN}&type=admin`,
   "?type=recovery",                       // missing token_hash
   `?token_hash=${TOKEN}`,                 // missing type
   "?token_hash=short&type=recovery",      // malformed token
   "?token_hash=has%20spaces%20in%20it&type=recovery",
   "?error=access_denied&error_code=otp_expired",
   "?code=short"]){
  await withRecoveryPage(search,async scrubbed=>{
   const {client,calls}=mockClient();
   await assert.rejects(completeRecoveryCallback(client),
    /EMAIL_LINK_INVALID/,search);
   assert.deepEqual(calls.verifyOtp,[],search);
   assert.deepEqual(calls.exchange,[],search);
   assert.equal(pendingSessionChoice(),null,search);
   assert.deepEqual(scrubbed,["/recovery"],search);
  });
 }
});

test("plain /recovery visit is a no-op and does not scrub the URL",async()=>{
 await withRecoveryPage("",async scrubbed=>{
  const {client,calls}=mockClient();
  assert.deepEqual(await completeRecoveryCallback(client),
   {status:"none"});
  assert.deepEqual(calls.verifyOtp,[]);
  assert.deepEqual(scrubbed,[]);
 });
});

test("account switch is reported; same-account link is not a switch",async()=>{
 await withRecoveryPage(`?token_hash=${TOKEN}&type=recovery`,async()=>{
  const {client}=mockClient({sessionUser:"user-before",
   resultUser:"user-after"});
  const result=await completeRecoveryCallback(client);
  assert.equal(result.switchedAccount,true);
  // Still provisional-public with the choice screen armed.
  assert.equal(isPublicSessionMode(),true);
  assert.equal(pendingSessionChoice()?.context,"recovery");
 });
 await withRecoveryPage(`?token_hash=${TOKEN}&type=email_change`,async()=>{
  const {client}=mockClient({sessionUser:"user-1",resultUser:"user-1"});
  const result=await completeRecoveryCallback(client);
  assert.equal(result.switchedAccount,false);
 });
});

test("email_change without a session still completes, state restored",async()=>{
 await withRecoveryPage(`?token_hash=${TOKEN}&type=email_change`,async()=>{
  const {client,calls}=mockClient({sessionUser:"user-1",noSession:true});
  const result=await completeRecoveryCallback(client);
  assert.equal(result.status,"complete");
  assert.equal(result.session,false);
  assert.equal(pendingSessionChoice(),null);
  assert.equal(isPublicSessionMode(),false);
  assert.deepEqual(calls.signOut,[]);
 });
 // But a recovery link that creates no session is a failure.
 await withRecoveryPage(`?token_hash=${TOKEN}&type=recovery`,async()=>{
  const {client}=mockClient({noSession:true});
  await assert.rejects(completeRecoveryCallback(client),
   /EMAIL_LINK_INVALID/);
  assert.equal(pendingSessionChoice(),null);
  assert.equal(isPublicSessionMode(),false);
 });
});

test("per-type confirmation copy and RecoveryPage wiring",()=>{
 assert.match(emailLinkMessage("recovery"),/change the password/);
 assert.match(emailLinkMessage("email_change"),
  /now receive password-reset links/);
 assert.match(emailLinkMessage("signup"),/Email verified/);
 assert.match(emailLinkMessage("magiclink"),/signed in/);
 assert.match(emailLinkMessage("invite"),/Invite verified/);
 const page=read("../src/account/RecoveryPage.jsx");
 assert.match(page,/emailLinkMessage\(result\.type\)/);
 // Stay-signed-in screen must refresh after the callback arms it.
 assert.match(page,/setPendingChoice\(pendingSessionChoice\(\)\)/);
 assert.match(page,/different Pup Account/);
 assert.match(page,/sign out instead/);
 // Expired/used copy; no more same-browser requirement.
 assert.match(page,/expired or already been used/);
 assert.doesNotMatch(page,/in the same browser/);
 // Pup Account gate unchanged: session alone never grants access.
 assert.match(page,/await verifyPuppySession\(client\)/);
 const callback=read("../src/game/web/recoveryCallback.js");
 assert.match(callback,/client\.auth\.verifyOtp\(\{token_hash:tokenHash,type:verifyType\}\)/);
 assert.match(callback,/client\.auth\.exchangeCodeForSession\(code\)/);
 assert.match(callback,/markPendingSessionChoice\('recovery'\)/);
});
