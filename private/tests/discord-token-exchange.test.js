import test from "node:test";
import assert from "node:assert/strict";
import {
 exchangeDiscordCodeForProfile,DiscordExchangeError
} from "../supabase/functions/_shared/discord-token-exchange.ts";
import {AUTH_ERRORS as FRONTEND} from "../src/game/web/auth-errors.js";
import {AUTH_ERRORS as FUNCTION} from "../supabase/functions/_shared/auth-errors.ts";

const CODE="oauth-code-SECRETCODE123";
const VERIFIER="v".repeat(43)+"VERIFIERSECRET";
const SECRET="client-secret-SUPERSECRET";
const CLIENT_ID="1547982688898777118";
const REDIRECT="http://127.0.0.1:4173/auth/discord/callback";
const TOKEN="discord-access-token-TOKENSECRET";

function harness({token,profile,secret}){
 const calls=[];const logs=[];
 const savedFetch=globalThis.fetch,savedError=console.error,savedDeno=globalThis.Deno;
 const env=new Map(secret===undefined?[]:[["DISCORD_CLIENT_SECRET",secret]]);
 globalThis.Deno={env:{get:k=>env.get(k)}};
 console.error=(...args)=>logs.push(args.map(a=>typeof a==="string"?a:JSON.stringify(a)).join(" "));
 globalThis.fetch=async(url,options={})=>{
  calls.push({url:String(url),options});
  if(String(url)==="https://discord.com/api/oauth2/token")return token();
  if(String(url)==="https://discord.com/api/v10/users/@me")return profile();
  throw new Error("unexpected fetch "+url);
 };
 return {calls,logs,restore(){
  globalThis.fetch=savedFetch;console.error=savedError;
  if(savedDeno===undefined)delete globalThis.Deno;else globalThis.Deno=savedDeno;
 }};
}
const json=(status,body)=>()=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json"}});
const run=()=>exchangeDiscordCodeForProfile({code:CODE,verifier:VERIFIER,redirectUri:REDIRECT,clientId:CLIENT_ID});
const okToken=json(200,{access_token:TOKEN,token_type:"Bearer"});
const okProfile=json(200,{id:"123456789012345678",username:"pup"});
function assertNoSecrets(logs){
 const text=logs.join("\n");
 for(const s of [CODE,VERIFIER,SECRET,TOKEN])assert.ok(!text.includes(s),"log leaked a secret value: "+text);
}

test("ok: exchanges the code with PKCE and returns the Discord profile",async()=>{
 const h=harness({token:okToken,profile:okProfile});
 try{
  const profile=await run();
  assert.equal(profile.id,"123456789012345678");
  const form=new URLSearchParams(h.calls[0].options.body);
  assert.equal(form.get("client_id"),CLIENT_ID);
  assert.equal(form.get("grant_type"),"authorization_code");
  assert.equal(form.get("code"),CODE);
  assert.equal(form.get("redirect_uri"),REDIRECT);
  assert.equal(form.get("code_verifier"),VERIFIER);
  assert.equal(h.calls[1].options.headers.Authorization,"Bearer "+TOKEN);
  assert.deepEqual(h.logs,[]);
 }finally{h.restore();}
});

test("DISCORD_CLIENT_SECRET unset: client_secret is not sent (public client)",async()=>{
 const h=harness({token:okToken,profile:okProfile});
 try{
  await run();
  assert.equal(new URLSearchParams(h.calls[0].options.body).has("client_secret"),false);
 }finally{h.restore();}
});

test("DISCORD_CLIENT_SECRET set: client_secret is sent and PKCE verifier is kept",async()=>{
 const h=harness({token:okToken,profile:okProfile,secret:SECRET});
 try{
  await run();
  const form=new URLSearchParams(h.calls[0].options.body);
  assert.equal(form.get("client_secret"),SECRET);
  assert.equal(form.get("code_verifier"),VERIFIER);
 }finally{h.restore();}
});

test("empty DISCORD_CLIENT_SECRET behaves as unset",async()=>{
 const h=harness({token:okToken,profile:okProfile,secret:"  "});
 try{
  await run();
  assert.equal(new URLSearchParams(h.calls[0].options.body).has("client_secret"),false);
 }finally{h.restore();}
});

test("401 invalid_client: 502 PUP_DISCORD_EXCHANGE_FAILED and safe log",async()=>{
 const h=harness({secret:SECRET,token:json(401,{error:"invalid_client",error_description:"Invalid client"}),profile:okProfile});
 try{
  await assert.rejects(run(),e=>e instanceof DiscordExchangeError&&e.status===502&&e.code==="PUP_DISCORD_EXCHANGE_FAILED");
  assert.equal(h.calls.length,1,"profile must not be fetched");
  assert.equal(h.logs.length,1);
  assert.match(h.logs[0],/401/);
  assert.match(h.logs[0],/invalid_client/);
  assert.match(h.logs[0],/Invalid client/);
  assertNoSecrets(h.logs);
 }finally{h.restore();}
});

test("400 invalid_grant: 400 PUP_DISCORD_CODE_EXPIRED and safe log",async()=>{
 const h=harness({token:json(400,{error:"invalid_grant",error_description:'Invalid "code" in request.'}),profile:okProfile});
 try{
  await assert.rejects(run(),e=>e instanceof DiscordExchangeError&&e.status===400&&e.code==="PUP_DISCORD_CODE_EXPIRED");
  assert.equal(h.logs.length,1);
  assert.match(h.logs[0],/400/);
  assert.match(h.logs[0],/invalid_grant/);
  assertNoSecrets(h.logs);
 }finally{h.restore();}
});

test("other token errors keep 401 PUP_DISCORD_EXCHANGE_FAILED",async()=>{
 const h=harness({token:json(400,{error:"invalid_request",error_description:"Missing grant"}),profile:okProfile});
 try{
  await assert.rejects(run(),e=>e.status===401&&e.code==="PUP_DISCORD_EXCHANGE_FAILED");
  assertNoSecrets(h.logs);
 }finally{h.restore();}
});

test("non-JSON token error body is logged safely",async()=>{
 const h=harness({token:()=>new Response("<html>bad gateway "+CODE+"</html>",{status:502}),profile:okProfile});
 try{
  await assert.rejects(run(),e=>e.status===401&&e.code==="PUP_DISCORD_EXCHANGE_FAILED");
  assert.equal(h.logs.length,1);
  assert.match(h.logs[0],/502/);
  assertNoSecrets(h.logs);
 }finally{h.restore();}
});

test("ok token response without access_token keeps 401 PUP_DISCORD_EXCHANGE_FAILED",async()=>{
 const h=harness({token:json(200,{token_type:"Bearer"}),profile:okProfile});
 try{
  await assert.rejects(run(),e=>e.status===401&&e.code==="PUP_DISCORD_EXCHANGE_FAILED");
 }finally{h.restore();}
});

test("/users/@me failure: 401 PUP_DISCORD_PROFILE_FAILED and safe log",async()=>{
 const h=harness({token:okToken,profile:json(401,{message:"401: Unauthorized",error:"invalid_token",error_description:"Token expired"})});
 try{
  await assert.rejects(run(),e=>e.status===401&&e.code==="PUP_DISCORD_PROFILE_FAILED");
  assert.equal(h.logs.length,1);
  assert.match(h.logs[0],/users\/@me|profile/);
  assert.match(h.logs[0],/401/);
  assert.match(h.logs[0],/invalid_token/);
  assertNoSecrets(h.logs);
 }finally{h.restore();}
});

test("logs redact the code, verifier or secret if Discord echoes them",async()=>{
 const h=harness({secret:SECRET,token:json(400,{error:"invalid_grant",
  error_description:"bad "+CODE+" "+VERIFIER+" "+SECRET}),profile:okProfile});
 try{
  await assert.rejects(run());
  assertNoSecrets(h.logs);
 }finally{h.restore();}
});

test("new Discord error codes are in both catalogs with the requested wording",()=>{
 for(const catalog of [FRONTEND,FUNCTION]){
  assert.match(catalog.PUP_DISCORD_CODE_EXPIRED.user,/sign(ing)? in again/i);
  assert.match(catalog.PUP_DISCORD_EXCHANGE_FAILED.user,/Public Client/);
  assert.match(catalog.PUP_DISCORD_EXCHANGE_FAILED.user,/credentials/i);
 }
 assert.deepEqual(FRONTEND.PUP_DISCORD_CODE_EXPIRED,FUNCTION.PUP_DISCORD_CODE_EXPIRED);
});

test("paw-id-auth web handler uses the shared Discord exchange helper",async()=>{
 const {readFileSync}=await import("node:fs");
 const web=readFileSync(new URL("../supabase/functions/paw-id-auth/web.ts",import.meta.url),"utf8");
 assert.match(web,/exchangeDiscordCodeForProfile/);
 assert.doesNotMatch(web,/fetch\("https:\/\/discord\.com\/api\/oauth2\/token"/);
});
