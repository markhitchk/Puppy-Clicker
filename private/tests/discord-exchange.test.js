import test from "node:test";
import assert from "node:assert/strict";
import {exchangeDiscordCode,fetchDiscordProfile}
 from "../supabase/functions/_shared/discord-exchange.ts";

const CODE="secret-auth-code-value";
const VERIFIER="v".repeat(64);
const SECRET="super-secret-client-value";
const base={clientId:"1547982688898777118",code:CODE,
 redirectUri:"https://puppy-clicker.vercel.app/auth/discord/callback",verifier:VERIFIER};
const jsonResponse=(status,body)=>({ok:status>=200&&status<300,status,
 json:async()=>body});

function capture(){
 const logs=[];
 return {logs,log:(...args)=>logs.push(args.map(a=>
  typeof a==="string"?a:JSON.stringify(a)).join(" "))};
}
function assertNoSecrets(logs){
 const text=logs.join("\n");
 for(const value of [CODE,VERIFIER,SECRET,"access-token-value"])
  assert.ok(!text.includes(value),"log leaked "+value);
}

test("exchange ok without secret: public client, PKCE kept, no client_secret",async()=>{
 let sent=null;
 const fetchImpl=async(url,opts)=>{sent={url,opts};
  return jsonResponse(200,{access_token:"access-token-value"});};
 const {logs,log}=capture();
 const result=await exchangeDiscordCode({...base,fetchImpl,log});
 assert.equal(result.ok,true);
 assert.equal(result.token.access_token,"access-token-value");
 assert.equal(sent.url,"https://discord.com/api/oauth2/token");
 const form=new URLSearchParams(sent.opts.body);
 assert.equal(form.get("client_id"),"1547982688898777118");
 assert.equal(form.get("grant_type"),"authorization_code");
 assert.equal(form.get("code"),CODE);
 assert.equal(form.get("redirect_uri"),base.redirectUri);
 assert.equal(form.get("code_verifier"),VERIFIER);
 assert.equal(form.has("client_secret"),false);
 assertNoSecrets(logs);
});

test("exchange ok with secret: client_secret sent only when set",async()=>{
 let sent=null;
 const fetchImpl=async(url,opts)=>{sent={url,opts};
  return jsonResponse(200,{access_token:"access-token-value"});};
 const {logs,log}=capture();
 const result=await exchangeDiscordCode({...base,fetchImpl,log,
  clientSecret:SECRET});
 assert.equal(result.ok,true);
 const form=new URLSearchParams(sent.opts.body);
 assert.equal(form.get("client_secret"),SECRET);
 assert.equal(form.get("code_verifier"),VERIFIER);
 assertNoSecrets(logs);
});

test("401 invalid_client maps to 502 EXCHANGE_FAILED with safe log",async()=>{
 const fetchImpl=async()=>jsonResponse(401,{error:"invalid_client",
  error_description:"Invalid client secret."});
 const {logs,log}=capture();
 const result=await exchangeDiscordCode({...base,fetchImpl,log,
  clientSecret:SECRET});
 assert.deepEqual(result,{ok:false,status:502,
  errorCode:"PUP_DISCORD_EXCHANGE_FAILED"});
 assert.match(logs.join("\n"),/401/);
 assert.match(logs.join("\n"),/invalid_client/);
 assertNoSecrets(logs);
});

test("400 invalid_grant maps to 400 CODE_EXPIRED with safe log",async()=>{
 const fetchImpl=async()=>jsonResponse(400,{error:"invalid_grant",
  error_description:"Invalid \"code\" in request."});
 const {logs,log}=capture();
 const result=await exchangeDiscordCode({...base,fetchImpl,log});
 assert.deepEqual(result,{ok:false,status:400,
  errorCode:"PUP_DISCORD_CODE_EXPIRED"});
 assert.match(logs.join("\n"),/invalid_grant/);
 assertNoSecrets(logs);
});

test("profile failure logs status and Discord error only",async()=>{
 const fetchImpl=async()=>jsonResponse(401,{error:"invalid_token",
  error_description:"Bad token."});
 const {logs,log}=capture();
 const result=await fetchDiscordProfile({fetchImpl,log,
  accessToken:"access-token-value"});
 assert.deepEqual(result,{ok:false,status:401,
  errorCode:"PUP_DISCORD_PROFILE_FAILED"});
 assert.match(logs.join("\n"),/invalid_token/);
 assertNoSecrets(logs);
});

test("profile ok returns profile",async()=>{
 const fetchImpl=async()=>jsonResponse(200,{id:"123456789012345678"});
 const result=await fetchDiscordProfile({fetchImpl,log:()=>{},
  accessToken:"access-token-value"});
 assert.equal(result.ok,true);
 assert.equal(result.profile.id,"123456789012345678");
});

test("blank client secret behaves as unset (public client)",async()=>{
 let sent=null;
 const fetchImpl=async(url,opts)=>{sent={url,opts};
  return jsonResponse(200,{access_token:"access-token-value"});};
 const result=await exchangeDiscordCode({...base,fetchImpl,log:()=>{},
  clientSecret:"  "});
 assert.equal(result.ok,true);
 assert.equal(new URLSearchParams(sent.opts.body).has("client_secret"),false);
});

test("logs redact code, verifier and secret if Discord echoes them",async()=>{
 const fetchImpl=async()=>jsonResponse(400,{error:"invalid_grant",
  error_description:"bad "+CODE+" "+VERIFIER+" "+SECRET});
 const {logs,log}=capture();
 const result=await exchangeDiscordCode({...base,fetchImpl,log,
  clientSecret:SECRET});
 assert.equal(result.errorCode,"PUP_DISCORD_CODE_EXPIRED");
 assert.match(logs.join("\n"),/\[redacted\]/);
 assertNoSecrets(logs);
});
