import test from 'node:test';
import assert from 'node:assert/strict';
const hook=await import('../supabase/functions/_shared/auth-discord-webhook.ts');
const authReq=(body,headers={})=>new Request('https://example.com/auth',{method:'POST',
 headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)});
const capture=()=>{const calls=[];return {calls,fetchImpl:async(url,init)=>{calls.push({url,body:JSON.parse(init.body)});return new Response(null,{status:204});}};};
const secrets=/never-log|access-secret|refresh-secret|token_hash|hashed-secret/;
const publicIp='45.33.32.156';
const stubLocation=async()=>({region:'California',country:'United States'});
const locationValue='California, United States';
const desc=embed=>embed.description;
const LOGO='https://puppy-clicker.vercel.app/assets/logos/puppy_clicker.png';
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
  assert.equal(embed.fields,undefined,'compact layout must not use embed fields');
  assert.equal(embed.title,undefined,'render D has no embed title');
  assert.equal(embed.thumbnail,undefined,'render D has no thumbnail');
  assert.equal(embed.footer,undefined,'no account row means no footer');
  // No Origin header in these requests: site is honestly Unknown,
  // never guessed, and the Site segment leads the first line.
  assert.ok(desc(embed).startsWith('**Site:** Unknown · **Method:** '),desc(embed));
  assert.ok(desc(embed).includes('**Status:** '+(outcome==='success'?'Success':'Failed')));
  assert.ok(desc(embed).includes('**Method:** '+(event==='registration'?'Registration':'Password')));
  assert.ok(desc(embed).includes('**IP:** [||'+publicIp+'||]'));
  assert.ok(desc(embed).includes('**Location:** '+locationValue));
  assert.ok(embed.author.name.endsWith(' \u2014 @NewPup'),embed.author.name);
  assert.equal(embed.author.icon_url,LOGO);
  assert.equal(embed.author.url,'https://puppy-clicker.vercel.app');
  assert.match(embed.timestamp,/^\d{4}-\d\d-\d\dT/);
  if(outcome==='failure')assert.match(desc(embed),/\*\*Error:\*\* Wrong username or password \(PUP_SIGNIN_INVALID\) — Ask them to check caps/);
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
 const embed=rpcCalls[0].args.p_payload.embeds[0];
 assert.equal(embed.author.name,'\u2705 Successful login \u2014 @DiscordPup');
 assert.ok(desc(embed).includes('**Method:** Discord'));
 assert.equal(embed.thumbnail,undefined);
 assert.equal(embed.author.icon_url,LOGO);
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
 assert.equal(embed.author.name,'\u2705 Successful login \u2014 Max Puppy (@max_puppy4)');
 assert.equal(embed.title,undefined);
 assert.equal(embed.thumbnail,undefined);
 assert.ok(desc(embed).includes('**ID:** [||player-uuid-1||]'));
 assert.ok(!desc(embed).includes('**Account ID:**'));
 assert.ok(desc(embed).includes('**Discord:** [||123456789012345678||]'));
 assert.ok(desc(embed).includes('**Account origin:** Web'));
 assert.ok(desc(embed).includes('**Device:** Chrome/Android'));
 assert.equal(embed.footer.text,'Account: Active \u00B7 Created: 2026-10-02');
 assert.equal(embed.author.icon_url,'https://cdn.example.com/avatar.png');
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
 assert.equal(calls[0].body.embeds[0].title,undefined);
 assert.equal(calls[0].body.embeds[0].author.name,'\u274C Failed registration \u2014 @NewPup');
 assert.match(desc(calls[0].body.embeds[0]),/\*\*Error:\*\* That username is already registered \(PUP_USERNAME_TAKEN\) — If it is theirs/);
 assert.ok(desc(calls[0].body.embeds[0]).includes('**Location:** '+locationValue));
});
test('server errors are flagged orange with a server meaning and session id',async()=>{
 const {calls,fetchImpl}=capture();
 const req=authReq({action:'password-login',login:'NewPup'},{'x-pup-session-id':'12345678-1234-4234-9234-1234567890ab','x-forwarded-for':publicIp});
 const result=await hook.notifyAuthResponse(req,
  new Response(JSON.stringify({error:'PUP_WEB_AUTH_UNAVAILABLE'}),{status:503}),{},{},{fetchImpl,webhookUrl:'https://example.invalid/hook',locationLookup:stubLocation});
 await result.task;
 const embed=calls[0].body.embeds[0];
 assert.equal(embed.title,undefined);
 assert.equal(embed.author.name,'\u26A0\uFE0F Server error \u2014 @NewPup');
 assert.equal(embed.color,0xF97316);
 assert.ok(desc(embed).includes('**Status:** Server error'));
 assert.ok(desc(embed).includes('**HTTP:** 503'));
 assert.match(desc(embed),/\*\*Error:\*\* Server error \(PUP_WEB_AUTH_UNAVAILABLE\) — The auth function itself failed/);
 assert.ok(desc(embed).includes('**Session:** 12345678'));
 assert.ok(desc(embed).includes('**Location:** '+locationValue));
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
 assert.match(desc(calls[0].body.embeds[0]),/\*\*Repeat failures:\*\* ⚠️ 4 in 15 min/);
 assert.match(desc(calls[0].body.embeds[0]),/\*\*Error:\*\* Wrong username or password \(PUP_SIGNIN_INVALID\)/);
});
test('failed logins carry the support-only detail line',async()=>{
 const {calls,fetchImpl}=capture();
 const db={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null})})})}),
  rpc:async()=>({data:null,error:{message:'no rpc'}})};
 await hook.notifyAuthResponse(authReq({action:'password-login',login:'NewPup',password:'never-log'}),
  new Response(JSON.stringify({error:'PUP_SIGNIN_INVALID'}),{status:401}),db,
  {signinDetail:'wrong_password'},{fetchImpl,webhookUrl:'https://example.invalid/hook'});
 assert.equal(calls.length,1);
 assert.ok(desc(calls[0].body.embeds[0]).includes(
  '**Detail:** Account exists; the password did not match.'));
 await hook.notifyAuthResponse(authReq({action:'password-login',login:'Ghost',password:'never-log'}),
  new Response(JSON.stringify({error:'PUP_SIGNIN_INVALID'}),{status:401}),db,
  {signinDetail:'no_such_account'},{fetchImpl,webhookUrl:'https://example.invalid/hook'});
 assert.match(desc(calls[1].body.embeds[0]),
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
 assert.equal(calls[0].embeds[0].title,undefined);
 assert.equal(calls[0].embeds[0].author.name,'\u26A0\uFE0F Possible outage');
 assert.deepEqual(calls[0].allowed_mentions,{parse:[]});
 assert.equal(calls[0].embeds[0].fields,undefined);
 assert.equal(calls[0].embeds[0].footer,undefined);
 assert.ok(desc(calls[0].embeds[0]).includes('**Failures:** 10 in the last 10 minutes'));
 assert.match(desc(calls[0].embeds[0]),/PUP_WEB_AUTH_UNAVAILABLE/);
 assert.equal(calls[0].embeds[0].thumbnail,undefined);
 assert.equal(calls[0].embeds[0].author.icon_url,LOGO);
 assert.match(calls[0].embeds[0].timestamp,/^\d{4}-\d\d-\d\dT/);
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
 assert.ok(desc(calls[0].body.embeds[0]).includes('**Location:** Unavailable'));
 const priv=await hook.notifyAuthResponse(
  authReq({action:'password-login',login:'NewPup'},{'x-forwarded-for':'192.168.1.5'}),
  new Response(JSON.stringify({access_token:'access-secret'}),{status:200}),{},{},
  {fetchImpl,webhookUrl:'https://example.invalid/hook',locationLookup:counting});
 await priv.task;
 assert.equal(lookups,1,'private IP must not be looked up');
 assert.ok(desc(calls[1].body.embeds[0]).includes('**Location:** Unavailable'));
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
 assert.ok(desc(calls[0].body.embeds[0]).includes('**Location:** Unavailable'));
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
 assert.ok(desc(calls[1].body.embeds[0]).includes('**Location:** Unavailable'));
});
test('ipwho.is is primary, ProxyCheck fallback, coarse and cached per IP',async()=>{
 hook.clearIpLocationCache();
 const urls=[];
 const ipwhoFetch=async(url)=>{
  urls.push(String(url));
  return new Response(JSON.stringify({success:true,city:'Perris Valley',
   region:'California',country:'United States',latitude:33.7,longitude:-117.2,
   postal:'92570',connection:{isp:'Example ISP'}}),
   {status:200,headers:{'content-type':'application/json'}});
 };
 const first=await hook.lookupIpLocation(publicIp,{fetchImpl:ipwhoFetch});
 const second=await hook.lookupIpLocation(publicIp,{fetchImpl:ipwhoFetch});
 assert.deepEqual(first,{region:'California',country:'United States'});
 assert.deepEqual(second,first);
 assert.equal(urls.length,1,'second lookup must come from cache');
 assert.equal(urls[0],'https://ipwho.is/'+publicIp);
 // Invalid ipwho payloads are rejected, never trusted.
 assert.equal(hook.parseIpwhoLocation({success:false,city:'X'}),null);
 assert.equal(hook.parseIpwhoLocation({city:'X',region:'Y',country:'Z'}),null);
 assert.equal(hook.parseIpwhoLocation({success:true,city:42,region:null,country:''}),null);
 assert.equal(hook.parseIpwhoLocation({success:true,city:'Perris Valley'}),null,
  'city alone must never surface');
 assert.equal(hook.parseIpwhoLocation(null),null);
 assert.equal(hook.parseProxycheckLocation({status:'denied'},publicIp),null);
 assert.equal(hook.parseProxycheckLocation({status:'ok'},publicIp),null);
 hook.clearIpLocationCache();
});
test('ipwho failure falls back to keyless ProxyCheck; both failing is Unavailable',async()=>{
 hook.clearIpLocationCache();
 const urls=[];
 const fallbackFetch=async(url)=>{
  urls.push(String(url));
  if(String(url).startsWith('https://ipwho.is/'))
   return new Response(JSON.stringify({success:false,message:'reserved'}),
    {status:200,headers:{'content-type':'application/json'}});
  return new Response(JSON.stringify({status:'ok',
   [publicIp]:{location:{city_name:'Menifee',region_name:'California',
    country_name:'United States',latitude:33.6,longitude:-117.1,postal_code:'92584'},
    detections:{vpn:false}}}),{status:200,headers:{'content-type':'application/json'}});
 };
 assert.deepEqual(await hook.lookupIpLocation(publicIp,{fetchImpl:fallbackFetch}),
  {region:'California',country:'United States'});
 assert.equal(urls.length,2);
 assert.match(urls[1],/^https:\/\/proxycheck\.io\/v3\/45\.33\.32\.156\?/);
 assert.doesNotMatch(urls[1],/[?&]key=/);
 hook.clearIpLocationCache();
 const down=async()=>{throw new Error('provider down');};
 assert.equal(await hook.lookupIpLocation(publicIp,{fetchImpl:down}),null);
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
 const line=desc(calls[0].body.embeds[0]).split('\n')
  .find(l=>l.startsWith('**Location:**'));
 assert.ok(line);
 assert.doesNotMatch(line,/\|\||`/);
 assert.equal(line,'**Location:** California, UnitedStates');
 assert.doesNotMatch(line,/Evil|@everyone|approx/,'provider city must be dropped');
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
 release({region:'California',country:'United States'});
 await result.task;
 assert.equal(calls.length,1);
 assert.ok(desc(calls[0].body.embeds[0]).includes('**Location:** '+locationValue));
});

test('profile pic priority: direct URL, storage path, Discord, then logo',async()=>{
 const {calls,fetchImpl}=capture();
 const uuid='123e4567-e89b-42d3-a456-426614174000';
 const run=async(db)=>{
  const result=await hook.notifyAuthResponse(
   authReq({action:'password-login',login:'PicPup'}),
   new Response(JSON.stringify({access_token:'access-secret'}),{status:200}),
   db,{},{fetchImpl,webhookUrl:'https://example.invalid/hook'});
  await result.task;
  return calls[calls.length-1].body.embeds[0];
 };
 const accountDb=(row,extra={})=>({from(table){
   if(table==='pup_accounts')return {select(){return this;},eq(){return this;},
    maybeSingle:async()=>({data:row})};
   if(table==='pupeye_players')return {select(){return this;},
    eq(col,v){assert.equal(col,'id');assert.equal(v,row.player_uuid);return this;},
    maybeSingle:async()=>({data:extra.player||null})};
   throw new Error('unexpected table '+table);
  },storage:{from(bucket){
   assert.equal(bucket,'pup-profile-avatars');
   return {getPublicUrl:path=>({data:{publicUrl:
    'https://proj.supabase.co/storage/v1/object/public/pup-profile-avatars/'+path}})};
  }}});
 // Storage path when no direct URL.
 let embed=await run(accountDb({username:'PicPup',player_uuid:'player-1',
  profile_avatar_url:null,profile_avatar_path:uuid+'/avatar.webp',
  updated_at:'2026-12-19T00:00:00Z'}));
 assert.equal(embed.author.icon_url,
  'https://proj.supabase.co/storage/v1/object/public/pup-profile-avatars/'+
  uuid+'/avatar.webp?v='+encodeURIComponent('2026-12-19T00:00:00Z'));
 // Discord animated avatar fallback.
 embed=await run(accountDb({username:'PicPup',player_uuid:'player-1',
   discord_user_id:'123456789012345678'},
  {player:{discord_avatar_hash:'a_abc123'}}));
 assert.equal(embed.author.icon_url,
  'https://cdn.discordapp.com/avatars/123456789012345678/a_abc123.gif?size=256');
 assert.equal(hook.discordAvatarUrl('123456789012345678','abc123'),
  'https://cdn.discordapp.com/avatars/123456789012345678/abc123.png?size=256');
 assert.equal(hook.discordAvatarUrl('not-an-id','abc123'),null);
 assert.equal(hook.discordAvatarUrl('123456789012345678','bad/hash'),null);
 // Invalid direct URL is rejected and falls through to the logo.
 embed=await run(accountDb({username:'PicPup',player_uuid:'player-1',
  profile_avatar_url:'http://localhost/avatar.png'}));
 assert.equal(embed.author.icon_url,LOGO);
 for(const bad of ['http://cdn.example.com/a.png','https://127.0.0.1/a.png',
   'https://user:pass@cdn.example.com/a.png','https://cdn.example.com:8443/a.png',
   'https://intranet/a.png','https://host.internal/a.png','not a url'])
  assert.equal(hook.normalizeAvatarUrl(bad),null,bad);
 assert.equal(hook.normalizeAvatarUrl('https://cdn.example.com/a.png'),
  'https://cdn.example.com/a.png');
 // Direct URL wins over storage and Discord (no pupeye_players query).
 embed=await run({from(table){
   assert.equal(table,'pup_accounts');
   return {select(){return this;},eq(){return this;},maybeSingle:async()=>({data:{
    username:'PicPup',player_uuid:'player-1',discord_user_id:'123456789012345678',
    profile_avatar_url:'https://cdn.example.com/direct.png',
    profile_avatar_path:uuid+'/avatar.png',updated_at:'x'}})};
  }});
 assert.equal(embed.author.icon_url,'https://cdn.example.com/direct.png');
});
test('render D slim layout: one-line author header, grouped lines, footer',()=>{
 const base={event:'login',status:'success',provider:'password',ip:publicIp,
  timestamp:new Date().toISOString(),username:'harleytg',displayName:'HarleyTG',
  platform:'android',device:'Chrome on Android',sessionId:'3ff874c2',
  accountId:'b5c30c98-9130-4e18-b4db-ec65127044af',
  discordUserId:'1459731143472713922',accountStatus:'active',
  accountCreatedAt:'2026-09-30',
  location:{city:'Menifee',region:'California',country:'United States'}};
 const embed=hook.discordPayload(base).embeds[0];
 assert.equal(embed.title,undefined,'no embed title');
 assert.equal(embed.thumbnail,undefined,'no thumbnail');
 assert.equal(embed.fields,undefined);
 assert.equal(embed.author.name,'\u2705 Successful login \u2014 HarleyTG (@harleytg)');
 assert.equal(embed.author.icon_url,LOGO);
 assert.equal(embed.footer.text,'Account: Active \u00B7 Created: 2026-09-30');
 assert.deepEqual(desc(embed).split('\n'),[
  '**Site:** Puppy Clicker \u00B7 puppy-clicker.vercel.app \u00B7 **Method:** Password \u00B7 **Status:** Success',
  '**Device:** Chrome/Android \u00B7 **Account origin:** Android',
  '**Location:** California, United States',
  '**IP:** [||'+publicIp+'||] \u00B7 **Session:** 3ff874c2',
  '**Discord:** [||1459731143472713922||]',
  '**ID:** [||b5c30c98-9130-4e18-b4db-ec65127044af||]']);
 assert.doesNotMatch(desc(embed),/Menifee|approx/,
  'no guessed city, no approx label');
 const reg=hook.discordPayload({...base,event:'registration',
  provider:'registration'}).embeds[0];
 assert.equal(reg.author.name,'\u{1F195} New registration \u2014 HarleyTG (@harleytg)');
 assert.ok(desc(reg).includes('**Method:** Registration'));
 const failed=hook.discordPayload({...base,status:'failure',
  reason:'PUP_SIGNIN_INVALID',httpStatus:401,repeatFailures:3}).embeds[0];
 assert.equal(failed.author.name,'\u274C Failed login attempt \u2014 HarleyTG (@harleytg)');
 assert.ok(desc(failed).split('\n')[1].startsWith('**Error:** Wrong username or password'),
  'error line sits right under Method/Status');
 assert.ok(desc(failed).endsWith('in 15 min for this user/IP'),
  'repeat flag is the last line');
 // No Discord linked and no session: those segments drop entirely.
 const bare=hook.discordPayload({...base,discordUserId:null,sessionId:null}).embeds[0];
 assert.doesNotMatch(desc(bare),/\*\*Discord:\*\*/);
 assert.doesNotMatch(desc(bare),/\*\*Session:\*\*/);
 assert.ok(desc(bare).includes('**IP:** [||'+publicIp+'||]'));
 // Over-long display names truncate inside Discord's 256-char author cap.
 const long=hook.discordPayload({...base,
  displayName:'A'.repeat(300)}).embeds[0];
 assert.ok(long.author.name.length<=256,long.author.name.length);
 assert.ok(long.author.name.startsWith('\u2705 Successful login \u2014 AAA'));
 const unknown=hook.discordPayload({...base,username:null,displayName:null,
  avatarUrl:'https://evil.internal/x.png'}).embeds[0];
 assert.equal(unknown.author.name,'\u2705 Successful login \u2014 Unknown user');
 assert.equal(unknown.author.icon_url,LOGO);
});

const NEW_DEVICE_LINE='\u26A0\uFE0F **New device:** first sign-in from this device';
const ANDROID_UA='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';
const IPHONE_UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
function activityDb({account=null,history=[],historyError=null,repeatCount=0}={}){
 const seen={activityQueries:0,eqArgs:[],inArgs:null};
 const db={seen,from(table){
  if(table==='pup_accounts')return {select(){return this;},eq(){return this;},
   maybeSingle:async()=>({data:account})};
  if(table==='pup_web_activity_events'){
   const chain={select(){return chain;},
    eq(col,v){seen.eqArgs.push([col,v]);return chain;},
    in(col,v){seen.inArgs=[col,v];return chain;},
    lt(){return chain;},order(){return chain;},
    limit(){seen.activityQueries++;return chain;},
    gte(){return chain;},
    or:async()=>({count:repeatCount}),
    then(res){res(historyError?{data:null,error:historyError}:{data:history,error:null});}};
   return chain;
  }
  throw new Error('unexpected table '+table);
 }};
 return db;
}
test('new-device flag: placement after ID, repeat flag stays last, never on registration',()=>{
 const base={event:'login',status:'success',provider:'password',ip:publicIp,
  timestamp:new Date().toISOString(),username:'harleytg',displayName:'HarleyTG',
  platform:'android',device:'Chrome/Android',sessionId:'3ff874c2',
  accountId:'b5c30c98-9130-4e18-b4db-ec65127044af',
  discordUserId:'1459731143472713922',accountStatus:'active',
  accountCreatedAt:'2026-09-30',newDevice:true,
  location:{region:'California',country:'United States'}};
 const lines=desc(hook.discordPayload(base).embeds[0]).split('\n');
 assert.equal(lines[lines.length-1],NEW_DEVICE_LINE);
 assert.ok(lines[lines.length-2].startsWith('**ID:** [||'));
 const failed=desc(hook.discordPayload({...base,status:'failure',
  reason:'PUP_SIGNIN_INVALID',httpStatus:401,repeatFailures:4}).embeds[0]).split('\n');
 assert.ok(failed.indexOf(NEW_DEVICE_LINE)<failed.length-1);
 assert.match(failed[failed.length-1],/^\*\*Repeat failures:\*\*/);
 const reg=hook.discordPayload({...base,event:'registration',
  provider:'registration'}).embeds[0];
 assert.doesNotMatch(desc(reg),/New device/,'registration never flags');
 const unflagged=hook.discordPayload({...base,newDevice:false}).embeds[0];
 assert.doesNotMatch(desc(unflagged),/New device/);
});
test('checkNewDevice: seen device, unseen device, and fail-open paths',async()=>{
 const before=new Date().toISOString();
 const seenDb=activityDb({history:[{user_agent:ANDROID_UA}]});
 assert.equal(await hook.checkNewDevice(seenDb,'acct-1','Chrome/Android',before),false);
 assert.deepEqual(seenDb.seen.eqArgs,[['account_uuid','acct-1']]);
 assert.deepEqual(seenDb.seen.inArgs,
  ['event_code',['login_success','discord_authorized','register_success']]);
 assert.equal(await hook.checkNewDevice(
  activityDb({history:[{user_agent:IPHONE_UA}]}),'acct-1','Chrome/Android',before),true);
 assert.equal(await hook.checkNewDevice(
  activityDb({history:[]}),'acct-1','Chrome/Android',before),true,
  'no usable history flags once');
 assert.equal(await hook.checkNewDevice(
  activityDb({historyError:new Error('db down')}),'acct-1','Chrome/Android',before),false,
  'lookup error posts without the flag');
 assert.equal(await hook.checkNewDevice(seenDb,null,'Chrome/Android',before),false);
 assert.equal(await hook.checkNewDevice(seenDb,'acct-1',null,before),false);
 assert.equal(await hook.checkNewDevice(null,'acct-1','Chrome/Android',before),false);
 const stalled={from:()=>{const chain={select:()=>chain,eq:()=>chain,in:()=>chain,
  lt:()=>chain,order:()=>chain,limit:()=>chain,then(){}};return chain;}};
 const start=Date.now();
 assert.equal(await hook.checkNewDevice(stalled,'acct-1','Chrome/Android',before,20),false,
  'lookup timeout posts without the flag');
 assert.ok(Date.now()-start<1000,'timeout must stay bounded');
});
test('new-device flag end to end: unseen flags, seen does not, registration and lookup failure do not',async()=>{
 const {calls,fetchImpl}=capture();
 const account={id:'acct-1',username:'NewPup',display_name:'New Pup',
  player_uuid:'player-uuid-1',status:'active',origin_platform:'web',
  created_at:'2026-10-02T10:00:00Z'};
 const run=async(body,status,payload,db)=>{
  const result=await hook.notifyAuthResponse(
   authReq(body,{'user-agent':ANDROID_UA,'x-forwarded-for':publicIp}),
   new Response(JSON.stringify(payload),{status}),db,{},
   {fetchImpl,webhookUrl:'https://example.invalid/hook',locationLookup:stubLocation});
  await result.task;
  return calls[calls.length-1].body.embeds[0];
 };
 // First sign-in from Chrome/Android (history only has Safari/iOS).
 let embed=await run({action:'password-login',login:'NewPup',password:'never-log'},
  200,{access_token:'access-secret'},
  activityDb({account,history:[{user_agent:IPHONE_UA}]}));
 assert.ok(desc(embed).includes(NEW_DEVICE_LINE));
 assert.ok(desc(embed).includes('**ID:** [||player-uuid-1||]'));
 // Same device seen before: no flag.
 embed=await run({action:'password-login',login:'NewPup',password:'never-log'},
  200,{access_token:'access-secret'},
  activityDb({account,history:[{user_agent:ANDROID_UA}]}));
 assert.doesNotMatch(desc(embed),/New device/);
 // Failed login, known account, unseen device: flags, repeat stays last.
 embed=await run({action:'password-login',login:'NewPup',password:'never-log'},
  401,{error:'PUP_SIGNIN_INVALID'},
  activityDb({account,history:[],repeatCount:3}));
 const failedLines=desc(embed).split('\n');
 assert.ok(failedLines.includes(NEW_DEVICE_LINE));
 assert.match(failedLines[failedLines.length-1],/^\*\*Repeat failures:\*\*/);
 // Registration: never flags and never even queries history.
 const regDb=activityDb({account,history:[]});
 embed=await run({action:'register',username:'NewPup',password:'never-log'},
  201,{registered:true},regDb);
 assert.doesNotMatch(desc(embed),/New device/);
 assert.equal(regDb.seen.activityQueries,0,'registration must not query device history');
 // Lookup failure: post still goes out, without the flag.
 embed=await run({action:'password-login',login:'NewPup',password:'never-log'},
  200,{access_token:'access-secret'},
  activityDb({account,historyError:new Error('db down')}));
 assert.doesNotMatch(desc(embed),/New device/);
 assert.ok(desc(embed).includes('**Location:** '+locationValue));
 assert.doesNotMatch(JSON.stringify(calls),secrets);
});

test('summarizeUserAgent: Windows sign-in never reads as Android',()=>{
 const WIN_CHROME='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
 const WIN_EDGE='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0';
 assert.equal(hook.summarizeUserAgent(WIN_CHROME),'Chrome/Windows');
 assert.equal(hook.summarizeUserAgent(WIN_EDGE),'Edge/Windows');
 assert.equal(hook.summarizeUserAgent(ANDROID_UA),'Chrome/Android');
 assert.equal(hook.summarizeUserAgent(IPHONE_UA),'Safari/iOS');
 // Windows sign-in on an Android-created account: device is Windows,
 // origin is labeled as origin, not as this login's platform.
 const embed=hook.discordPayload({event:'login',status:'success',
  provider:'password',ip:publicIp,timestamp:new Date().toISOString(),
  username:'harleytg',platform:'android',
  device:hook.summarizeUserAgent(WIN_CHROME)}).embeds[0];
 assert.ok(desc(embed).includes(
  '**Device:** Chrome/Windows \u00B7 **Account origin:** Android'));
 assert.doesNotMatch(desc(embed),/\*\*Platform:\*\*/);
});

test('site data: Origin decides Puppy vs Kitty branding, never the body',async()=>{
 const cases=[
  ['https://puppy-clicker.vercel.app','**Site:** Puppy Clicker · puppy-clicker.vercel.app',
   'https://puppy-clicker.vercel.app',LOGO],
  ['https://kittytap.vercel.app','**Site:** Kitty Tap · kittytap.vercel.app',
   'https://kittytap.vercel.app',
   'https://kittytap.vercel.app/assets/logos/kitty_clicker.png'],
  // Local, loopback, and spoofed origins are labelled Unknown; their
  // host text is never echoed into the embed.
  ['http://localhost:5173','**Site:** Unknown',
   'https://puppy-clicker.vercel.app',LOGO],
  ['http://127.0.0.1:4173','**Site:** Unknown',
   'https://puppy-clicker.vercel.app',LOGO],
  ['https://evil.example','**Site:** Unknown',
   'https://puppy-clicker.vercel.app',LOGO]
 ];
 for(const [origin,siteLine,url,icon] of cases){
  const {calls,fetchImpl}=capture();
  // Body claims the other site: must be ignored.
  const result=await hook.notifyAuthResponse(
   authReq({action:'password-login',login:'NewPup',password:'never-log',
    site:'kittytap.vercel.app',origin:'https://kittytap.vercel.app'},
    {origin,'x-forwarded-for':publicIp}),
   new Response(JSON.stringify({access_token:'access-secret'}),{status:200}),
   {},{},{fetchImpl,webhookUrl:'https://example.invalid/hook',
    locationLookup:stubLocation});
  await result.task;
  assert.equal(calls.length,1,origin);
  const embed=calls[0].body.embeds[0];
  assert.ok(desc(embed).split('\n')[0].startsWith(siteLine+' · **Method:** Password'),
   origin+': '+desc(embed).split('\n')[0]);
  assert.equal(embed.author.url,url,origin);
  assert.equal(embed.author.icon_url,icon,origin);
  assert.doesNotMatch(JSON.stringify(calls[0].body),/evil\.example|localhost|127\.0\.0\.1/);
 }
 assert.equal(hook.siteForOrigin(null).id,'unknown');
 assert.equal(hook.siteForOrigin(undefined).name,'Unknown');
 assert.equal(hook.siteForOrigin('https://kittytap.vercel.app.evil.example').id,
  'unknown','suffix lookalikes are not Kitty Tap');
});

test('passkey provider renders Method: Passkey with site branding',()=>{
 const embed=hook.discordPayload({event:'login',status:'success',
  provider:'passkey',site:hook.KITTY_SITE,ip:publicIp,
  timestamp:new Date().toISOString(),username:'harleytg'}).embeds[0];
 assert.equal(desc(embed).split('\n')[0],
  '**Site:** Kitty Tap · kittytap.vercel.app · **Method:** Passkey · **Status:** Success');
 assert.equal(embed.author.url,'https://kittytap.vercel.app');
 assert.equal(embed.author.icon_url,
  'https://kittytap.vercel.app/assets/logos/kitty_clicker.png');
 const failed=hook.discordPayload({event:'login',status:'failure',
  provider:'passkey',site:hook.PUPPY_SITE,ip:publicIp,
  timestamp:new Date().toISOString(),username:'harleytg',
  reason:'PASSKEY_SIGNIN_INVALID',httpStatus:401}).embeds[0];
 assert.ok(desc(failed).includes('**Method:** Passkey'));
 assert.equal(failed.author.icon_url,LOGO);
});

test('outage summary carries the site that is failing',()=>{
 const kitty=hook.discordOutagePayload('PUP_WEB_AUTH_UNAVAILABLE',10,
  hook.KITTY_SITE).embeds[0];
 assert.ok(desc(kitty).startsWith('**Site:** Kitty Tap · kittytap.vercel.app\n'));
 assert.equal(kitty.author.url,'https://kittytap.vercel.app');
 assert.equal(kitty.author.icon_url,
  'https://kittytap.vercel.app/assets/logos/kitty_clicker.png');
 const puppy=hook.discordOutagePayload('PUP_WEB_AUTH_UNAVAILABLE',10).embeds[0];
 assert.ok(desc(puppy).startsWith(
  '**Site:** Puppy Clicker · puppy-clicker.vercel.app\n'));
 assert.equal(puppy.author.icon_url,LOGO);
});
