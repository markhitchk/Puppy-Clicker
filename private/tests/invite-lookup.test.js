import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 lookupInviteFromDatabase,normalizeInviteLookupInput,
 createInviteLookupRateLimiter,INVITE_LOOKUP_MAX_LENGTH
} from "../../api/_lib/inviteLookup.js";
import giftsHandler from "../../api/gifts.js";
import {inviteLookupHandler as handler} from "../../api/_lib/inviteLookupHandler.js";
import {lookupInviteUsername} from "../src/lib/friendInvitePreview.js";

const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");

function mockRes(){
 const res={statusCode:200,headers:{},body:null,ended:false};
 res.setHeader=(key,value)=>{res.headers[key.toLowerCase()]=value;return res;};
 res.status=code=>{res.statusCode=code;return res;};
 res.json=body=>{res.body=body;return res;};
 res.end=()=>{res.ended=true;return res;};
 return res;
}

async function callHandler({method="GET",query={},headers={},viaGifts=false}={}){
 const req={method,query:viaGifts?{svc:"invite",...query}:query,headers:{host:"puppy-clicker.vercel.app",...headers}};
 const res=mockRes();
 await (viaGifts?giftsHandler:handler)(req,res);
 return res;
}

test("invite lookup input is trimmed, length-limited, and shape-checked",()=>{
 assert.equal(INVITE_LOOKUP_MAX_LENGTH,32);
 assert.equal(normalizeInviteLookupInput("  PUP-SYSTEM  "),"PUP-SYSTEM");
 assert.equal(normalizeInviteLookupInput("HarleyTG"),"HarleyTG");
 assert.equal(normalizeInviteLookupInput("ab"),null);
 assert.equal(normalizeInviteLookupInput("a".repeat(33)),null);
 assert.equal(normalizeInviteLookupInput("bad invite"),null);
 assert.equal(normalizeInviteLookupInput(""),null);
 assert.equal(normalizeInviteLookupInput(null),null);
 assert.equal(normalizeInviteLookupInput({invite:"HarleyTG"}),null);
});

test("server lookup returns only the public username for an active friend code",async()=>{
 const calls=[];
 const fetcher=async(url,options)=>{
  calls.push({url:new URL(url),options});
  return Response.json(calls.length===1
   ?[{id:"12345678-1234-1234-1234-123456789012"}]
   :[{username:"HarleyTG"}]);
 };
 const username=await lookupInviteFromDatabase("PUP-HARLEYTG-DEV",{
  url:"https://example.supabase.co",key:"sb_secret_test",fetcher
 });
 assert.equal(username,"HarleyTG");
 assert.equal(calls[0].url.pathname,"/rest/v1/pupeye_players");
 assert.equal(calls[0].url.searchParams.get("select"),"id");
 assert.equal(calls[0].url.searchParams.get("friend_code"),"eq.PUP-HARLEYTG-DEV");
 assert.equal(calls[0].url.searchParams.get("status"),"eq.active");
 assert.equal(calls[1].url.pathname,"/rest/v1/pup_accounts");
 assert.equal(calls[1].url.searchParams.get("select"),"username");
 assert.equal(calls[1].url.searchParams.get("player_uuid"),"eq.12345678-1234-1234-1234-123456789012");
 assert.equal(calls[1].url.searchParams.get("status"),"eq.active");
 assert.equal(calls[0].options.headers.apikey,"sb_secret_test");
 assert.doesNotMatch(JSON.stringify(calls),/contact_email|parental_pin|select=\*/);
});

test("server lookup resolves a public username without returning private columns",async()=>{
 const calls=[];
 const fetcher=async(url,options)=>{
  calls.push({url:new URL(url),options});
  return Response.json([{username:"HarleyTG"}]);
 };
 assert.equal(await lookupInviteFromDatabase("harleytg",{
  url:"https://example.supabase.co",key:"sb_secret_test",fetcher
 }),"HarleyTG");
 assert.equal(calls.length,1);
 assert.equal(calls[0].url.searchParams.get("select"),"username");
 assert.equal(calls[0].url.searchParams.get("username"),"ilike.harleytg");
 assert.equal(calls[0].url.searchParams.get("status"),"eq.active");
});

test("server lookup escapes username wildcards and ignores inactive or missing players",async()=>{
 const calls=[];
 const fetcher=async(url)=>{
  calls.push(new URL(url));
  return Response.json([]);
 };
 assert.equal(await lookupInviteFromDatabase("har_ey",{
  url:"https://example.supabase.co",key:"sb_secret_test",fetcher
 }),null);
 assert.equal(calls[0].searchParams.get("username"),"ilike.har\\_ey");
 assert.equal(await lookupInviteFromDatabase("PUP-SYSTEM",{
  url:"https://example.supabase.co",key:"sb_secret_test",
  fetcher:async()=>Response.json([])
 }),null);
 assert.equal(await lookupInviteFromDatabase("PUP-SYSTEM",{
  url:"https://example.supabase.co",key:"sb_secret_test",
  fetcher:async()=>{throw Error("offline");}
 }),null);
});

test("invite lookup rate limiter uses a per-IP sliding window",()=>{
 const limiter=createInviteLookupRateLimiter({limit:3,windowMs:1000});
 const t0=1_000_000;
 assert.equal(limiter.allow("203.0.113.7",t0),true);
 assert.equal(limiter.allow("203.0.113.7",t0+100),true);
 assert.equal(limiter.allow("203.0.113.7",t0+200),true);
 assert.equal(limiter.allow("203.0.113.7",t0+300),false);
 assert.equal(limiter.allow("203.0.113.8",t0+300),true);
 assert.equal(limiter.allow("203.0.113.7",t0+1001),true);
});

test("GET /api/invite-lookup returns exists and username only",async()=>{
 const original=globalThis.fetch;
 const oldUrl=process.env.SUPABASE_URL,oldKey=process.env.SUPABASE_SECRET_KEY;
 process.env.SUPABASE_URL="https://example.supabase.co";
 process.env.SUPABASE_SECRET_KEY="sb_secret_test";
 let calls=0;
 globalThis.fetch=async(input)=>{
  const url=new URL(input);
  calls+=1;
  if(url.pathname.endsWith("/pupeye_players")){
   return Response.json(url.searchParams.get("friend_code")==="eq.PUP-HARLEYTG-DEV"
    ?[{id:"12345678-1234-1234-1234-123456789012"}]:[]);
  }
  if(url.pathname.endsWith("/pup_accounts")){
   const byName=url.searchParams.get("username");
   const byPlayer=url.searchParams.get("player_uuid");
   const match=byPlayer==="eq.12345678-1234-1234-1234-123456789012"
    ||(typeof byName==="string"&&byName.toLowerCase()==="ilike.harleytg");
   return Response.json(match
    ?[{username:"HarleyTG",contact_email:"secret@example.com",parental_pin:"1234"}]:[]);
  }
  throw Error("unexpected "+url);
 };
 try{
  const found=await callHandler({query:{invite:"PUP-HARLEYTG-DEV"},viaGifts:true});
  assert.equal(found.statusCode,200);
  assert.deepEqual(found.body,{ok:true,exists:true,username:"HarleyTG"});
  assert.equal(found.headers["cache-control"],"private, no-store, max-age=0");
  assert.equal(JSON.stringify(found.body).includes("secret@example.com"),false);
  assert.equal(JSON.stringify(found.body).includes("1234"),false);
  const missing=await callHandler({query:{invite:"nobody_here"}});
  assert.equal(missing.statusCode,200);
  assert.deepEqual(missing.body,{ok:true,exists:false,username:null});
  assert.ok(calls>=2);
 }finally{
  globalThis.fetch=original;
  if(oldUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=oldUrl;
  if(oldKey===undefined)delete process.env.SUPABASE_SECRET_KEY;else process.env.SUPABASE_SECRET_KEY=oldKey;
 }
});

test("invite lookup route rejects bad methods, oversized input, and missing backend config",async()=>{
 const method=await callHandler({method:"POST",query:{invite:"HarleyTG"}});
 assert.equal(method.statusCode,405);
 assert.equal(method.body.ok,false);
 const tooLong=await callHandler({query:{invite:"a".repeat(40)}});
 assert.equal(tooLong.statusCode,400);
 assert.deepEqual(tooLong.body,{ok:false,error:"INVITE_INVALID"});
 const oldUrl=process.env.SUPABASE_URL,oldKey=process.env.SUPABASE_SECRET_KEY,oldRole=process.env.SUPABASE_SERVICE_ROLE_KEY;
 delete process.env.SUPABASE_URL;
 delete process.env.SUPABASE_SECRET_KEY;
 delete process.env.SUPABASE_SERVICE_ROLE_KEY;
 try{
  const missing=await callHandler({query:{invite:"HarleyTG"}});
  assert.equal(missing.statusCode,503);
  assert.equal(missing.body.ok,false);
 }finally{
  if(oldUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=oldUrl;
  if(oldKey===undefined)delete process.env.SUPABASE_SECRET_KEY;else process.env.SUPABASE_SECRET_KEY=oldKey;
  if(oldRole===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldRole;
 }
});

test("browser invite lookup calls the server route instead of Supabase REST",async()=>{
 const calls=[];
 const fetcher=async(url,options)=>{
  calls.push({url:String(url),options});
  return Response.json({ok:true,exists:true,username:"HarleyTG"});
 };
 assert.equal(await lookupInviteUsername("?mode=register&invite=PUP-HARLEYTG-DEV",{
  origin:"https://puppy-clicker.vercel.app",fetcher
 }),"HarleyTG");
 assert.equal(calls.length,1);
 const endpoint=new URL(calls[0].url);
 assert.equal(endpoint.pathname,"/api/invite-lookup");
 assert.equal(endpoint.searchParams.get("invite"),"PUP-HARLEYTG-DEV");
 assert.equal(calls[0].options.cache,"no-store");
 assert.doesNotMatch(calls[0].url,/supabase|pup_accounts|pupeye_players|rest\/v1/);
 assert.equal(await lookupInviteUsername("?mode=register&invite=PUP-HARLEYTG-DEV",{
  origin:"https://puppy-clicker.vercel.app",
  fetcher:async()=>Response.json({ok:true,exists:false,username:null})
 }),null);
 assert.equal(await lookupInviteUsername("?mode=login&invite=PUP-HARLEYTG-DEV",{
  origin:"https://puppy-clicker.vercel.app",fetcher
 }),null);
});

test("sign-up page and client lookup never query locked account views from the browser",()=>{
 const form=read("../src/account/WebRegister.jsx");
 const preview=read("../src/lib/friendInvitePreview.js");
 const vercel=JSON.parse(read("../../vercel.json"));
 assert.match(form,/lookupInviteUsername\(/);
 assert.doesNotMatch(form,/puppyService\.(url|key)/);
 assert.doesNotMatch(preview,/\/rest\/v1\/|pup_accounts|pupeye_players|pup_web_sessions/);
 assert.match(preview,/\/api\/invite-lookup/);
 assert.ok(vercel.rewrites.some(rule=>rule.source==="/api/invite-lookup"&&rule.destination==="/api/gifts?svc=invite"));
 assert.match(read("../../api/gifts.js"),/svc==="invite"/);
 const catchAll=vercel.rewrites.findIndex(rule=>rule.source==="/(.*)");
 const invite=vercel.rewrites.findIndex(rule=>rule.source==="/api/invite-lookup");
 assert.ok(invite>=0&&invite<catchAll);
});

test("no remaining browser reads of locked account views with the publishable key",()=>{
 const sources=[
  "../src/account/WebRegister.jsx",
  "../src/lib/friendInvitePreview.js",
  "../src/lib/supabase.js",
  "../src/game/web/puppyOAuth.js"
 ].map(read).join("\n");
 assert.doesNotMatch(sources,/\/rest\/v1\/(pup_accounts|pupeye_players|pup_web_sessions)/);
});
