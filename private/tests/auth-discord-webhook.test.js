import test from 'node:test';
import assert from 'node:assert/strict';
const hook=await import('../supabase/functions/_shared/auth-discord-webhook.ts');
const authReq=(body,headers={})=>new Request('https://example.com/auth',{method:'POST',
 headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)});
const capture=()=>{const calls=[];return {calls,fetchImpl:async(url,init)=>{calls.push({url,body:JSON.parse(init.body)});return new Response(null,{status:204});}};};
const secrets=/never-log|access-secret|refresh-secret|token_hash|hashed-secret/;
const publicIp='45.33.32.156';
const stubLocation=async()=>({city:'Menifee',region:'California',country:'United States'});
const locationLine=/\*\*Location:\*\* Menifee, California, United States \(approx\.\)/;
test('successful registration, login and failed login send clean Discord embeds',async()=>{
 const cases=[
  [{action:'register',username:'NewPup',password:'never-log'},201,{registered:true,access_token:'access-secret'},'registration','success'],
  [{action:'password-login',login:'NewPup',password:'never-log'},200,{access_token:'access-secret',refresh_token:'refresh-secret'},'login','success'],
  [{action:'password-login',login:'NewPup',password:'never-log'},401,{error:'PUP_SIGNIN_INVALID'},'login','failure']
 ];
 for(const [body,status,payload,event,outcome] of cases){
  const {calls,fetchImpl}=capture();
  const result=await hook.notifyAuthResponse(authReq(body,{'x-forwarded-for':publicIp+', 10.0.0.1'}),
   new Response(JSON.stringify(payload),{status}),{},{},{fetchImpl,webhookUrl:'https://example.invalid/hook',locationLookup:stubLocation});
  await result.task;
  assert.equal(calls.length,1);
  const sent=calls[0].body;
  assert.deepEqual(sent.allowed_mentions,{parse:[]});
  const embed=sent.embeds[0];
  assert.equal(embed.fields,undefined);
  assert.equal(embed.thumbnail,undefined);
  assert.equal(embed.footer,undefined);
  assert.match(embed.description,/\*\*User:\*\* NewPup/);
  assert.match(embed.description,new RegExp('\\*\\*Status:\\*\\* '+outcome));
  assert.match(embed.description,new RegExp('\\*\\*IP:\\*\\* \\[\\|\\|'+publicIp.replaceAll('.','\\.')+'\\|\\|\\]'));
  assert.match(embed.description,locationLine);
  assert.equal(embed.author.name,'Puppy Clicker');
  assert.equal(embed.author.icon_url,'https://puppy-clicker.vercel.app/assets/logos/puppy_clicker.png');
  assert.match(embed.timestamp,/^\d{4}-\d\d-\d\dT/);
  if(outcome==='failure')assert.match(embed.description,/\*\*Error:\*\* Wrong username or password \(PUP_SIGNIN_INVALID\) — Ask them to check caps/);
  assert.doesNotMatch(JSON.stringify(sent),secrets);
 }
});
test('Discord OAuth login uses the verified account username and skips pending registrations',async()=>{
 const {calls,fetchImpl}=capture();
 const rpcCalls=[];
 const db={from(table){assert.equal(table,'pup_accounts');return {select(){return this;},eq(_c,v){assert.equal(v,'acct-1');return this;},maybeSingle:async()=>({data:{username:'DiscordPup'}})};},
  rpc:async(fn,args)=>{rpcCalls.push({fn,args});return {data:{queued:true,request_id:1},error:null};}};
 const result=await hook.notifyAuthResponse(authReq({action:'discord-exchange',code:'oauth-code'}),
  new Response(JSON.stringify({token_hash:'hashed-secret',otp_type:'magiclink'})),db,{accountUuid:'acct-1'},{fetchImpl});
 await result.task;
 assert.equal(calls.length,0);
 assert.equal(rpcCalls.length,1);
 assert.equal(rpcCalls[0].fn,'pup_web_notify_auth_discord');
 const desc=rpcCalls[0].args.p_payload.embeds[0].description;
 assert.match(desc,/\*\*User:\*\* DiscordPup/);assert.match(desc,/\*\*Method:\*\* discord_oauth/);
 assert.doesNotMatch(JSON.stringify(rpcCalls[0].args.p_payload),secrets);
 const pending=await hook.notifyAuthResponse(authReq({action:'discord-exchange'}),
  new Response(JSON.stringify({registration_required:true})),db,{},{fetchImpl});
 assert.equal(pending,null);
 assert.equal(rpcCalls.length,1);
});
test('password login embeds carry support fields from the account row',async()=>{
 const {calls,fetchImpl}=capture();
 const row={username:'max_puppy4',display_name:'Max Puppy',discord_user_id:'123456789012345678',
  status:'active',origin_platform:'web',player_uuid:'player-uuid-1',created_at:'2026-10-02T10:00:00Z',
  profile_avatar_url:'https://cdn.example.com/avatar.png'};
 const db={from(table){assert.equal(table,'pup_accounts');return {select(){return this;},
  eq(col,v){assert.equal(col,'username');assert.equal(v,'max_puppy4');return this;},
  maybeSingle:async()=>({data:row})};}};
 const req=authReq({action:'password-login',login:'max_puppy4',password:'never-log'},
  {'user-agent':'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36'});
 const result=await hook.notifyAuthResponse(req,new Response(JSON.stringify({access_token:'access-secret'}),{status:200}),
  db,{},{fetchImpl,webhookUrl:'https://example.invalid/hook'});
 await result.task;
 assert.equal(calls.length,1);
 const embed=calls[0].body.embeds[0];
 assert.match(embed.description,/\*\*User:\*\* max_puppy4 \(Max Puppy\)/);
 assert.match(embed.description,/\*\*Account:\*\* \[\|\|player-uuid-1\|\|\]/);
 assert.match(embed.description,/\*\*Discord:\*\* \[\|\|123456789012345678\|\|\]/);
 assert.match(embed.description,/\*\*Account status:\*\* active/);
 assert.match(embed.description,/\*\*Platform:\*\* web/);
 assert.match(embed.description,/\*\*Device:\*\* Chrome on Android/);
 assert.match(embed.description,/\*\*Created:\*\* 2026-10-02/);
 assert.doesNotMatch(JSON.stringify(calls[0].body),secrets);
});
test('vault webhook failures never throw',async()=>{
 const errors=console.error;console.error=()=>{};
 try{
  const n={event:'login',status:'success',username:'NewPup',provider:'password',ip:null,timestamp:new Date().toISOString()};
  await assert.doesNotReject(()=>hook.notifyAuthEvent(n,{db:{rpc:async()=>({data:null,error:new Error('down')})}}));
  await assert.doesNotReject(()=>hook.notifyAuthEvent(n,{db:{rpc:async()=>({data:{queued:false,reason:'AUTH_WEBHOOK_NOT_SET'},error:null})}}));
  await assert.doesNotReject(()=>hook.notifyAuthEvent(n,{db:{rpc:async()=>{throw new Error('down');}}}));
 }finally{console.error=errors;}
});
test('non-auth actions are not sent or consumed; failed registrations post with a meaning',async()=>{
 const {calls,fetchImpl}=capture();
 let consumed=false;
 const response=new Response(new ReadableStream({pull(c){consumed=true;c.enqueue(new TextEncoder().encode('{}'));c.close();}},{highWaterMark:0}));
 assert.equal(await hook.notifyAuthResponse(authReq({action:'gameplay'}),response,{},{},{fetchImpl}),null);
 assert.equal(consumed,false);
 const failed=await hook.notifyAuthResponse(authReq({action:'register',username:'NewPup'},{'x-forwarded-for':publicIp}),
  new Response(JSON.stringify({error:'PUP_USERNAME_TAKEN'}),{status:409}),{},{},{fetchImpl,webhookUrl:'https://example.invalid/hook',locationLookup:stubLocation});
 await failed.task;
 assert.equal(calls.length,1);
 assert.equal(calls[0].body.embeds[0].title,'Failed registration');
 assert.match(calls[0].body.embeds[0].description,/\*\*Error:\*\* That username is already registered \(PUP_USERNAME_TAKEN\) — If it is theirs/);
 assert.match(calls[0].body.embeds[0].description,locationLine);
});
test('server errors are flagged orange with a server meaning and session id',async()=>{
 const {calls,fetchImpl}=capture();
 const req=authReq({action:'password-login',login:'NewPup'},{'x-pup-session-id':'12345678-1234-4234-9234-1234567890ab','x-forwarded-for':publicIp});
 const result=await hook.notifyAuthResponse(req,
  new Response(JSON.stringify({error:'PUP_WEB_AUTH_UNAVAILABLE'}),{status:503}),{},{},{fetchImpl,webhookUrl:'https://example.invalid/hook',locationLookup:stubLocation});
 await result.task;
 const embed=calls[0].body.embeds[0];
 assert.equal(embed.title,'Server error');
 assert.equal(embed.color,0xF97316);
 assert.match(embed.description,/⚠️ Server error/);
 assert.match(embed.description,/\*\*HTTP:\*\* 503/);
 assert.match(embed.description,/\*\*Error:\*\* Server error \(PUP_WEB_AUTH_UNAVAILABLE\) — The auth function itself failed/);
 assert.match(embed.description,/\*\*Session:\*\* 12345678/);
 assert.match(embed.description,locationLine);
});
test('repeat failures are flagged from the audit log count',async()=>{
 const {calls,fetchImpl}=capture();
 const db={from(table){
  if(table==='pup_web_activity_events')return {select(){return this;},in(){return this;},gte(){return this;},
   or:async()=>({count:3})};
  return {select(){return this;},eq(){return this;},maybeSingle:async()=>({data:null})};
 }};
 const result=await hook.notifyAuthResponse(authReq({action:'password-login',login:'NewPup'}),
  new Response(JSON.stringify({error:'PUP_SIGNIN_INVALID'}),{status:401}),db,{},{fetchImpl,webhookUrl:'https://example.invalid/hook'});
 await result.task;
 assert.match(calls[0].body.embeds[0].description,/⚠️ \*\*Repeat failures:\*\* 4 failures in 15 min/);
 assert.match(calls[0].body.embeds[0].description,/\*\*Error:\*\* Wrong username or password \(PUP_SIGNIN_INVALID\)/);
});
test('failed logins carry the support-only detail line',async()=>{
 const {calls,fetchImpl}=capture();
 const db={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null})})})}),
  rpc:async()=>({data:null,error:{message:'no rpc'}})};
 await hook.notifyAuthResponse(authReq({action:'password-login',login:'NewPup',password:'never-log'}),
  new Response(JSON.stringify({error:'PUP_SIGNIN_INVALID'}),{status:401}),db,
  {signinDetail:'wrong_password'},{fetchImpl,webhookUrl:'https://example.invalid/hook'});
 assert.equal(calls.length,1);
 assert.match(calls[0].body.embeds[0].description,
  /\*\*Detail:\*\* Account exists; the password did not match\./);
 await hook.notifyAuthResponse(authReq({action:'password-login',login:'Ghost',password:'never-log'}),
  new Response(JSON.stringify({error:'PUP_SIGNIN_INVALID'}),{status:401}),db,
  {signinDetail:'no_such_account'},{fetchImpl,webhookUrl:'https://example.invalid/hook'});
 assert.match(calls[1].body.embeds[0].description,
  /\*\*Detail:\*\* No account with that username exists/);
});

function outageDb(count){
 const chain={select(){return chain;},eq(){return chain;},gte(){return chain;},
  in(){return chain;},or(){return chain;},
  maybeSingle:async()=>({data:null}),
  then(res){res({count,error:null,data:null});}};
 return {from:()=>chain,rpc:async()=>({data:null,error:{message:'no rpc'}})};
}
test('repeated server errors are grouped instead of posted one by one',async()=>{
 const calls=[];const fetchImpl=async(u,o)=>{calls.push(JSON.parse(o.body));return new Response('{}',{status:204});};
 const res=()=>new Response(JSON.stringify({error:'PUP_WEB_AUTH_UNAVAILABLE'}),{status:503});
 const first=await hook.notifyAuthResponse(authReq({action:'password-login',login:'NewPup',password:'never-log'}),
  res(),outageDb(5),{},{fetchImpl,webhookUrl:'https://example.invalid/hook'});
 await first?.task;
 assert.equal(calls.length,0);
 const second=await hook.notifyAuthResponse(authReq({action:'password-login',login:'NewPup',password:'never-log'}),
  res(),outageDb(9),{},{fetchImpl,webhookUrl:'https://example.invalid/hook'});
 await second?.task;
 assert.equal(calls.length,1);
 assert.equal(calls[0].embeds[0].title,'Possible outage');
 assert.match(calls[0].embeds[0].description,/10 failures with this code/);
});

test('webhook failures and stalls never throw or delay the auth response',async()=>{
 const errors=console.error;console.error=()=>{};
 try{
  await assert.doesNotReject(()=>hook.notifyAuthEvent({event:'login',status:'success',username:'NewPup',provider:'password',ip:null,timestamp:new Date().toISOString()},
   {fetchImpl:async()=>{throw new Error('offline');}}));
  await assert.doesNotReject(()=>hook.notifyAuthEvent({event:'login',status:'success',username:'NewPup',provider:'password',ip:null,timestamp:new Date().toISOString()},
   {fetchImpl:async()=>new Response('bad',{status:400})}));
  const start=Date.now();
  const response=new Response(JSON.stringify({access_token:'access-secret'}));
  const result=await hook.notifyAuthResponse(authReq({action:'password-login',login:'NewPup'}),response,{},{},
   {fetchImpl:(_u,init)=>new Promise((_r,reject)=>init.signal.addEventListener('abort',()=>reject(init.signal.reason))),timeoutMs:50});
  assert.ok(Date.now()-start<40,'auth path must not wait for Discord');
  assert.deepEqual(await response.json(),{access_token:'access-secret'});
  await result.task;
 }finally{console.error=errors;}
});
test('the webhook URL stays server-side',async()=>{
 const {readFileSync,readdirSync}=await import('node:fs');
 const id='1575733479474335864';
 const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]);
 for(const file of walk(new URL('../src',import.meta.url).pathname))
  assert.ok(!readFileSync(file,'utf8').includes(id),file);
 assert.equal(hook.clientIp(new Request('https://x',{headers:{'x-forwarded-for':'not-an-ip','x-real-ip':'198.51.100.2'}})),'198.51.100.2');
});

test('location falls back to Unavailable and private IPs skip the lookup',async()=>{
 const {calls,fetchImpl}=capture();
 let lookups=0;
 const counting=async()=>{lookups++;return null;};
 const unavailable=await hook.notifyAuthResponse(
  authReq({action:'password-login',login:'NewPup'},{'x-forwarded-for':publicIp}),
  new Response(JSON.stringify({access_token:'access-secret'}),{status:200}),{},{},
  {fetchImpl,webhookUrl:'https://example.invalid/hook',locationLookup:counting});
 await unavailable.task;
 assert.equal(lookups,1);
 assert.match(calls[0].body.embeds[0].description,/\*\*Location:\*\* Unavailable/);
 const priv=await hook.notifyAuthResponse(
  authReq({action:'password-login',login:'NewPup'},{'x-forwarded-for':'192.168.1.5'}),
  new Response(JSON.stringify({access_token:'access-secret'}),{status:200}),{},{},
  {fetchImpl,webhookUrl:'https://example.invalid/hook',locationLookup:counting});
 await priv.task;
 assert.equal(lookups,1,'private IP must not be looked up');
 assert.match(calls[1].body.embeds[0].description,/\*\*Location:\*\* Unavailable/);
 assert.equal(hook.isPublicIp('10.0.0.1'),false);
 assert.equal(hook.isPublicIp('203.0.113.7'),false);
 assert.equal(hook.isPublicIp('::1'),false);
 assert.equal(hook.isPublicIp(publicIp),true);
});
test('provider failure and timeout still post with Location: Unavailable',async()=>{
 const {calls,fetchImpl}=capture();
 const failing=await hook.notifyAuthResponse(
  authReq({action:'password-login',login:'NewPup'},{'x-forwarded-for':publicIp}),
  new Response(JSON.stringify({access_token:'access-secret'}),{status:200}),{},{},
  {fetchImpl,webhookUrl:'https://example.invalid/hook',
   locationFetchImpl:async()=>{throw new Error('provider down');}});
 await failing.task;
 assert.equal(calls.length,1);
 assert.match(calls[0].body.embeds[0].description,/\*\*Location:\*\* Unavailable/);
 const start=Date.now();
 const timedOut=await hook.notifyAuthResponse(
  authReq({action:'password-login',login:'NewPup'},{'x-forwarded-for':'45.33.32.157'}),
  new Response(JSON.stringify({access_token:'access-secret'}),{status:200}),{},{},
  {fetchImpl,webhookUrl:'https://example.invalid/hook',locationTimeoutMs:20,
   locationFetchImpl:(_u,init)=>new Promise((_r,reject)=>
    init.signal.addEventListener('abort',()=>reject(init.signal.reason)))});
 await timedOut.task;
 assert.ok(Date.now()-start<1000,'location timeout must stay bounded');
 assert.equal(calls.length,2);
 assert.match(calls[1].body.embeds[0].description,/\*\*Location:\*\* Unavailable/);
});
test('ProxyCheck v3 parse is coarse, keyless, and cached per IP',async()=>{
 hook.clearIpLocationCache();
 const urls=[];
 const locationFetchImpl=async(url)=>{
  urls.push(String(url));
  return new Response(JSON.stringify({status:'ok',
   [publicIp]:{location:{city_name:'Menifee',region_name:'California',
    country_name:'United States',latitude:33.6,longitude:-117.1,postal_code:'92584'},
    detections:{vpn:false}}}),{status:200,headers:{'content-type':'application/json'}});
 };
 const first=await hook.lookupIpLocation(publicIp,{fetchImpl:locationFetchImpl});
 const second=await hook.lookupIpLocation(publicIp,{fetchImpl:locationFetchImpl});
 assert.deepEqual(first,{city:'Menifee',region:'California',country:'United States'});
 assert.deepEqual(second,first);
 assert.equal(urls.length,1,'second lookup must come from cache');
 assert.match(urls[0],/^https:\/\/proxycheck\.io\/v3\/45\.33\.32\.156\?/);
 assert.doesNotMatch(urls[0],/[?&]key=/);
 assert.equal(hook.parseProxycheckLocation({status:'denied'},publicIp),null);
 assert.equal(hook.parseProxycheckLocation({status:'ok'},publicIp),null);
 hook.clearIpLocationCache();
});
test('provider location strings cannot break Discord markdown or spoilers',async()=>{
 const {calls,fetchImpl}=capture();
 const result=await hook.notifyAuthResponse(
  authReq({action:'password-login',login:'NewPup'},{'x-forwarded-for':publicIp}),
  new Response(JSON.stringify({access_token:'access-secret'}),{status:200}),{},{},
  {fetchImpl,webhookUrl:'https://example.invalid/hook',
   locationLookup:async()=>({city:'Evil**\n||@everyone||',region:'Cal`ifornia',country:'United_States'})});
 await result.task;
 const desc=calls[0].body.embeds[0].description;
 const line=desc.split('\n').find(l=>l.startsWith('**Location:**'));
 assert.ok(line);
 assert.doesNotMatch(line,/\|\||`|\*\*Evil|@everyone\|/);
 assert.match(line,/^\*\*Location:\*\* Evil @everyone, California, UnitedStates \(approx\.\)$/);
 assert.deepEqual(calls[0].body.allowed_mentions,{parse:[]});
});
test('a stalled location lookup never delays the auth response',async()=>{
 const {calls,fetchImpl}=capture();
 let release;
 const stalled=()=>new Promise(resolve=>{release=resolve;});
 const start=Date.now();
 const response=new Response(JSON.stringify({access_token:'access-secret'}),{status:200});
 const result=await hook.notifyAuthResponse(
  authReq({action:'password-login',login:'NewPup'},{'x-forwarded-for':publicIp}),
  response,{},{},{fetchImpl,webhookUrl:'https://example.invalid/hook',locationLookup:stalled});
 assert.ok(Date.now()-start<40,'auth path must not wait for location');
 assert.deepEqual(await response.json(),{access_token:'access-secret'});
 assert.equal(calls.length,0);
 release({city:'Menifee',region:'California',country:'United States'});
 await result.task;
 assert.equal(calls.length,1);
 assert.match(calls[0].body.embeds[0].description,locationLine);
});
