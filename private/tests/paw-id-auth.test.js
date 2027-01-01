import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const hook=await import("../supabase/functions/_shared/auth-discord-webhook.ts");

// paw-id-auth/index.ts + web.ts cannot be imported in Node (npm:
// specifiers, Deno env at module load), so routing is pinned by
// source invariants here and exercised live in APPLY.md smoke tests.
test("router: passkey actions to passkey.ts, everything else to web.ts",()=>{
 const idx=read("../supabase/functions/paw-id-auth/index.ts");
 for(const a of ["auth-options","auth-verify","register-options",
  "register-verify","list","remove"])
  assert.match(idx,new RegExp('"'+a+'"'),a);
 assert.match(idx,/handlePasskeyRequest\(req\)/);
 assert.match(idx,/handleWebAuthRequest\(req,auditContext\)/);
 assert.match(idx,/notifyAuthResponse\(notifyRequest,response,admin,auditContext\)/);
 assert.match(idx,/Deno\.serve\(handlePawIdAuthRequest\)/);
 // Origin gate before dispatch; unknown origin 403, no ACAO echo.
 assert.match(idx,/SAFE_ORIGINS\.has\(origin\)/);
 assert.match(idx,/403,\{error:"ORIGIN_NOT_ALLOWED"\}/);
 assert.match(idx,/SAFE_ORIGINS\.has\(origin\)\?\{"access-control-allow-origin":origin\}/);
 const web=read("../supabase/functions/paw-id-auth/web.ts");
 for(const a of ["register","discord-register","password-login",
  "discord-link","status","cloud-save-read",
  "gameplay","account-update","sessions-list","credential-link",
  "notifications-read","referral-status","fairplay-status"])
  assert.match(web,new RegExp('"'+a+'"'),a);
 assert.match(web,/body\.action!=="discord-exchange"/); // fallthrough handler
 assert.match(web,/"https:\/\/puppy-clicker\.vercel\.app"/);
 assert.match(web,/"https:\/\/kittytap\.vercel\.app"/);
 assert.match(web,/"discord-1547982688898777118:\/authorize\/callback"/);
 assert.doesNotMatch(web,/localhost|127\.0\.0\.1/);
 assert.doesNotMatch(idx,/localhost|127\.0\.0\.1/);
 assert.doesNotMatch(web,/Deno\.serve/);
 const pk=read("../supabase/functions/paw-id-auth/passkey.ts");
 assert.doesNotMatch(pk,/Deno\.serve/);
});

test("site derivation: exact origins only, spoofed body/lookalikes rejected",()=>{
 assert.equal(hook.siteForOrigin("https://puppy-clicker.vercel.app").id,"puppy");
 assert.equal(hook.siteForOrigin("https://kittytap.vercel.app").id,"kitty");
 assert.equal(hook.siteForOrigin("https://kittytap.vercel.app.evil.example").id,"unknown");
 assert.equal(hook.siteForOrigin("https://evil.example").id,"unknown");
 assert.equal(hook.siteForOrigin(null).id,"unknown");
 assert.equal(hook.siteForOrigin("http://localhost:5173").id,"unknown");
 assert.equal(hook.siteForOrigin("http://127.0.0.1:4173").id,"unknown");
});

const authReq=(body,origin)=>new Request("https://example.com/fn",{method:"POST",
 headers:{"content-type":"application/json",origin,
  "x-forwarded-for":"45.33.32.156"},body:JSON.stringify(body)});
test("every web auth action posts with correct Site/Method",async()=>{
 const cases=[
  [{action:"register",username:"NewPup"},201,{registered:true},
   "https://puppy-clicker.vercel.app","Puppy Clicker","Registration"],
  [{action:"discord-register",username:"NewCat"},201,{registered:true},
   "https://kittytap.vercel.app","Kitty Tap","Registration"],
  [{action:"password-login",login:"harleytg"},200,{access_token:"x"},
   "https://kittytap.vercel.app","Kitty Tap","Password"],
  [{action:"password-login",login:"harleytg"},401,{error:"PUP_SIGNIN_INVALID"},
   "https://puppy-clicker.vercel.app","Puppy Clicker","Password"],
  [{action:"discord-exchange",code:"abc"},200,{token_hash:"x"},
   "https://puppy-clicker.vercel.app","Puppy Clicker","Discord"]
 ];
 for(const [body,status,payload,origin,site,method] of cases){
  const calls=[];
  const fetchImpl=async(url,init)=>{calls.push(JSON.parse(init.body));
   return new Response(null,{status:204});};
  const result=await hook.notifyAuthResponse(authReq(body,origin),
   new Response(JSON.stringify(payload),{status}),{},{},
   {fetchImpl,webhookUrl:"https://example.invalid/hook",
    locationLookup:async()=>null});
  await result.task;
  assert.equal(calls.length,1,body.action+" "+origin);
  const first=calls[0].embeds[0].description.split("\n")[0];
  assert.match(first,new RegExp("\\*\\*Site:\\*\\* "+site),first);
  assert.match(first,new RegExp("\\*\\*Method:\\*\\* "+method),first);
 }
 // Body-spoofed site is ignored: origin wins.
 const calls=[];
 const result=await hook.notifyAuthResponse(
  authReq({action:"password-login",login:"harleytg",site:"kitty"},
   "https://puppy-clicker.vercel.app"),
  new Response(JSON.stringify({access_token:"x"}),{status:200}),{},{},
  {fetchImpl:async(u,i)=>{calls.push(JSON.parse(i.body));
    return new Response(null,{status:204});},
   webhookUrl:"https://example.invalid/hook",locationLookup:async()=>null});
 await result.task;
 assert.match(calls[0].embeds[0].description,/Site:\*\* Puppy Clicker/);
});

test("notify failure never throws; attempt outcome is logged",async()=>{
 const logs=[];const origLog=console.log,origErr=console.error;
 console.log=(...a)=>logs.push(a.join(" "));
 console.error=(...a)=>logs.push(a.join(" "));
 try{
  // Vault RPC explodes and no env fallback: still resolves.
  const db={rpc:async()=>{throw new Error("rpc down");}};
  await hook.notifyAuthEvent({event:"login",status:"success",
   username:"harleytg",provider:"passkey",
   site:hook.siteForOrigin("https://kittytap.vercel.app"),
   ip:null,timestamp:new Date().toISOString()},{db});
  // Vault RPC reports not-queued: logged with reason.
  const db2={rpc:async()=>({data:{queued:false,reason:"no_secret"},error:null})};
  await hook.notifyAuthEvent({event:"login",status:"success",
   username:"harleytg",provider:"password",
   site:hook.siteForOrigin("https://puppy-clicker.vercel.app"),
   ip:null,timestamp:new Date().toISOString()},{db:db2});
 }finally{console.log=origLog;console.error=origErr;}
 assert.ok(logs.some(l=>/auth-log notify: vault RPC error: rpc down/.test(l)),logs.join("|"));
 assert.ok(logs.some(l=>/auth-log notify: vault RPC not queued: no_secret/.test(l)),logs.join("|"));
 assert.ok(!logs.some(l=>/example\.invalid|webhooks\//.test(l)),"no webhook URL logged");
});
