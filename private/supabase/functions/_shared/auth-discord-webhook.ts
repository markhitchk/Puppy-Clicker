import {isIP} from 'node:net';
import {AUTH_ERRORS} from './auth-errors.ts';

export type IpLocation={city:string|null,region:string|null,country:string|null};
export type AuthNotification={
 event:'registration'|'login';
 status:'success'|'failure';
 username:string|null;
 provider:'password'|'discord_oauth'|'registration';
 ip:string|null;
 timestamp:string;
 reason?:string|null;
 accountId?:string|null;
 displayName?:string|null;
 discordUserId?:string|null;
 accountStatus?:string|null;
 platform?:string|null;
 accountCreatedAt?:string|null;
 device?:string|null;
 serverError?:boolean;
 sessionId?:string|null;
 repeatFailures?:number|null;
 httpStatus?:number;
 supportDetail?:string|null;
 location?:IpLocation|null;
};
const SIGNIN_DETAIL_TEXT:Record<string,string>={
 no_such_account:'No account with that username exists. (Support only: the player still just sees Wrong username or password.)',
 wrong_password:'Account exists; the password did not match.',
 no_password_login:'Account exists but has no password login (Discord/Android account). Offer Discord sign-in or password setup via recovery.'
};
export function isServerError(status:number,code:string|null){
 return status>=500||!!code&&/_UNAVAILABLE$|_FAILED$/.test(code)||
  !!(code&&AUTH_ERRORS[code]&&AUTH_ERRORS[code].category==='server'&&status>=400);
}
export function errorMeaning(code:string|null,server:boolean):string|null{
 if(!code)return null;
 if(AUTH_ERRORS[code])return AUTH_ERRORS[code].support;
 if(server)return 'Server-side failure, not the user\u2019s fault. Open Supabase, Edge Functions, pup-web-auth, Logs, and search by the Session ID above (or this time if there is none).';
 return 'No plain-English note for this code yet. Check the audit log for details.';
}
export function errorPlain(code:string|null,server:boolean):string|null{
 if(code&&AUTH_ERRORS[code]&&AUTH_ERRORS[code].plain)return AUTH_ERRORS[code].plain;
 return server?'Server error':null;
}
const SITE_URL='https://puppy-clicker.vercel.app';
const SITE_LOGO=SITE_URL+'/assets/logos/puppy_clicker.png';
const SHORT_TEXT=/^[A-Za-z0-9_ .-]{1,40}$/;
const DISCORD_ID=/^\d{5,25}$/;
function cleanText(value:unknown,max=40):string|null{
 if(typeof value!=='string')return null;
 const v=value.replace(/[\r\n]+/g,' ').trim().slice(0,max);
 return v&&SHORT_TEXT.test(v)?v:null;
}
// Approximate IP location, same coarse fields/format as Admin
// (api/_lib/networkRisk.js -> ProxyCheck v3): city/region/country only,
// never lat/long/postal/ISP. Provider strings are sanitized here so a
// hostile or malformed label cannot break Discord markdown or spoilers.
function cleanLocationPart(value:unknown):string|null{
 if(typeof value!=='string')return null;
 const v=value.replace(/[\r\n\t]+/g,' ').replace(/[\\`*_~|<>]/g,'')
  .replace(/\s+/g,' ').trim().slice(0,60).trim();
 return v||null;
}
export function formatIpLocation(location:IpLocation|null|undefined):string|null{
 if(!location)return null;
 const parts=[location.city,location.region,location.country]
  .map(cleanLocationPart).filter(Boolean);
 return parts.length?parts.join(', '):null;
}
export function isPublicIp(ip:string|null|undefined):boolean{
 if(!ip)return false;
 const version=isIP(ip);
 if(version===4){
  const [a,b,c]=ip.split('.').map(Number);
  if(a===0||a===10||a===127||a>=224)return false;
  if(a===169&&b===254)return false;
  if(a===172&&b>=16&&b<=31)return false;
  if(a===192&&b===168)return false;
  if(a===100&&b>=64&&b<=127)return false;
  if(a===198&&(b===18||b===19))return false;
  if(a===192&&b===0&&(c===0||c===2))return false;
  if(a===198&&b===51&&c===100)return false;
  if(a===203&&b===0&&c===113)return false;
  return true;
 }
 if(version===6){
  const lower=ip.toLowerCase();
  if(lower.startsWith('::ffff:'))return isPublicIp(lower.slice(7));
  if(lower==='::'||lower==='::1')return false;
  if(lower.startsWith('fe8')||lower.startsWith('fe9')||lower.startsWith('fea')||
     lower.startsWith('feb')||lower.startsWith('fc')||lower.startsWith('fd')||
     lower.startsWith('ff')||lower.startsWith('2001:db8:')||lower==='2001:db8::')return false;
  return true;
 }
 return false;
}
export function parseProxycheckLocation(response:any,ip:string):IpLocation|null{
 if(!response||!['ok','warning'].includes(response.status))return null;
 const entry=response[ip];
 if(!entry||typeof entry!=='object')return null;
 const geo=entry.location||{};
 const safeLabel=(value:unknown)=>typeof value==='string'&&value.trim()?value.trim().slice(0,100):null;
 const location={city:safeLabel(geo.city_name),region:safeLabel(geo.region_name),
  country:safeLabel(geo.country_name)};
 return Object.values(location).some(Boolean)?location:null;
}
const locationCache=new Map<string,{value:IpLocation|null,expiresAt:number}>();
const MAX_LOCATION_CACHE_ENTRIES=500;
export function clearIpLocationCache(){locationCache.clear();}
// Keyless ProxyCheck v3, same as networkRisk supports without a key
// (free quota is per egress IP). No API key exists in Vault and none is
// copied from Vercel or moved into Edge env. Best-effort only: any
// failure/timeout returns null and the embed shows Location: Unavailable.
export async function lookupIpLocation(ip:string|null,
 {fetchImpl=fetch,timeoutMs=2200,now=Date.now()}:
 {fetchImpl?:typeof fetch,timeoutMs?:number,now?:number}={}):Promise<IpLocation|null>{
 if(!ip||!isPublicIp(ip))return null;
 const cached=locationCache.get(ip);
 if(cached&&cached.expiresAt>now)return cached.value;
 const url=new URL('https://proxycheck.io/v3/'+encodeURIComponent(ip));
 url.searchParams.set('asn','1');
 url.searchParams.set('tag','0'); // Do not store extra provider-side query history.
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),timeoutMs);
 let value:IpLocation|null=null;
 try{
  const response=await fetchImpl(url.toString(),{method:'GET',signal:controller.signal,
   headers:{Accept:'application/json'}});
  if(response.ok)value=parseProxycheckLocation(await response.json(),ip);
 }catch{/* Location is optional; never fail or delay auth. */}
 finally{clearTimeout(timeout);}
 if(locationCache.size>=MAX_LOCATION_CACHE_ENTRIES){
  const oldest=locationCache.keys().next().value;
  if(oldest!==undefined)locationCache.delete(oldest);
 }
 locationCache.set(ip,{value,expiresAt:now+(value?600000:30000)});
 return value;
}
export function summarizeUserAgent(ua:string|null):string|null{
 if(!ua||typeof ua!=='string')return null;
 const browser=/Edg\//.test(ua)?'Edge':/OPR\/|Opera/.test(ua)?'Opera':
  /Firefox\//.test(ua)?'Firefox':/Chrome\//.test(ua)?'Chrome':
  /Safari\//.test(ua)?'Safari':'Browser';
 const os=/Android/.test(ua)?'Android':/iPhone|iPad|iPod/.test(ua)?'iOS':
  /Windows/.test(ua)?'Windows':/Mac OS X|Macintosh/.test(ua)?'macOS':
  /Linux/.test(ua)?'Linux':null;
 return os?browser+' on '+os:browser;
}
const AUTH_ACTIONS=new Set(['register','discord-register','password-login','discord-exchange']);
const USERNAME=/^[A-Za-z0-9_-]{3,20}$/;
const ERROR_CODE=/^[A-Z][A-Z0-9_]{2,79}$/;
export function clientIp(req:Request){
 for(const header of ['x-forwarded-for','x-real-ip','cf-connecting-ip']){
  const candidate=(req.headers.get(header)||'').split(',')[0].trim();
  if(isIP(candidate))return candidate;
 }
 return null;
}
export function authNotificationFor(action:unknown,status:number,payload:any,username:string|null,
 ip:string|null,timestamp=new Date().toISOString()):AuthNotification|null{
 if(typeof action!=='string'||!AUTH_ACTIONS.has(action))return null;
 const failed=status>=400||!!payload?.error;
 const provider:AuthNotification['provider']=action==='register'||action==='discord-register'
  ?'registration':action.startsWith('discord')?'discord_oauth':'password';
 const base={username:username&&USERNAME.test(username)?username:null,provider,ip,timestamp} as const;
 const reason=ERROR_CODE.test(payload?.error||'')?payload.error:'PUP_WEB_AUTH_UNAVAILABLE';
 if(action==='register'||action==='discord-register')
  return failed?{...base,event:'registration',status:'failure',reason,httpStatus:status,serverError:isServerError(status,reason)}
   :{...base,event:'registration',status:'success'};
 if(failed)return {...base,event:'login',status:'failure',reason,httpStatus:status,serverError:isServerError(status,reason)};
 if(action==='discord-exchange'&&payload?.registration_required)return null;
 return {...base,event:'login',status:'success'};
}
export function discordPayload(n:AuthNotification){
 const server=n.status==='failure'&&!!n.serverError;
 const title=n.event==='registration'?(n.status==='success'?'New registration':'Failed registration'):
  n.status==='success'?'Successful login':server?'Server error':'Failed login attempt';
 const spoiler=(v:string)=>'[||'+v+'||]';
 const user='**User:** '+(n.username||'Unknown')+
  (n.displayName&&n.displayName!==n.username?' ('+n.displayName+')':'');
 const main='**Method:** '+n.provider+' • **Status:** '+n.status+
  (server?' • ⚠️ Server error':'')+
  (n.status==='failure'&&n.httpStatus?' • **HTTP:** '+n.httpStatus:'');
 const client='**IP:** '+(n.ip?spoiler(n.ip):'Unknown')+
  (n.device?' • **Device:** '+n.device:'')+(n.platform?' • **Platform:** '+n.platform:'')+
  (n.sessionId?' • **Session:** '+n.sessionId:'');
 const locationText=formatIpLocation(n.location);
 const location='**Location:** '+(locationText?locationText+' (approx.)':'Unavailable');
 const lines=[user,main,client,location];
 const acct:string[]=[];
 if(n.accountId)acct.push('**Account:** '+spoiler(n.accountId));
 if(n.discordUserId)acct.push('**Discord:** '+spoiler(n.discordUserId));
 if(n.accountStatus)acct.push('**Account status:** '+n.accountStatus);
 if(n.accountCreatedAt)acct.push('**Created:** '+n.accountCreatedAt);
 if(acct.length)lines.push(acct.join(' • '));
 if(n.status==='failure'){
  const code=n.reason||'UNKNOWN';
  const meaning=errorMeaning(n.reason||null,server);
  const plain=errorPlain(code,server);
  let guidance=meaning||'';
  if(plain&&guidance.toLowerCase().startsWith(plain.toLowerCase()))
   guidance=guidance.slice(plain.length).replace(/^\.?\s*/,'');
  lines.push('**Error:** '+(plain?plain+' ('+code+')':code)+(guidance?' — '+guidance:''));
  if(n.supportDetail)lines.push('**Detail:** '+n.supportDetail);
  if(n.repeatFailures&&n.repeatFailures>=3)
   lines.push('⚠️ **Repeat failures:** '+n.repeatFailures+' failures in 15 min for this user/IP');
 }
 return {allowed_mentions:{parse:[]},embeds:[{title,color:n.status==='success'?0x22C55E:server?0xF97316:0xEF4444,
  timestamp:n.timestamp,description:lines.join('\n'),
  author:{name:'Puppy Clicker',url:SITE_URL,icon_url:SITE_LOGO}}]};
}
function readWebhookSecret(){
 try{return Deno.env.get('AUTH_WEBHOOK')?.trim()||'';}catch{return '';}
}
async function postViaFetch(target:string,payload:unknown,fetchImpl:typeof fetch,timeoutMs:number){
 try{
  const result=await fetchImpl(target,{method:'POST',headers:{'content-type':'application/json'},
   body:JSON.stringify(payload),signal:AbortSignal.timeout(timeoutMs),redirect:'error'});
  if(!result.ok){
   const body=(await result.text().catch(()=>'' )).slice(0,1500);
   console.error('discord webhook: HTTP '+result.status+' response: '+(body||'(empty body)'));
  }
 }catch(e){console.error('discord webhook: network error: '+(e instanceof Error?e.message:String(e)));}
}
// The webhook URL lives in Supabase Vault as AUTH_WEBHOOK. The service-role
// client calls public.pup_web_notify_auth_discord, a SECURITY DEFINER
// function that reads Vault and posts with pg_net, so the URL never leaves
// the database. Returns false only when the RPC itself is unavailable, so
// the caller can fall back to the AUTH_WEBHOOK env var for local dev.
async function postViaVault(db:any,payload:unknown):Promise<boolean>{
 try{
  const {data,error}=await db.rpc('pup_web_notify_auth_discord',{p_payload:payload});
  if(error){console.error('discord webhook: vault notify error: '+error.message);return false;}
  if(data&&data.queued===false)
   console.error('discord webhook: vault notify not queued: '+(data.reason||'unknown'));
  return true;
 }catch(e){
  console.error('discord webhook: vault notify error: '+(e instanceof Error?e.message:String(e)));
  return false;
 }
}
export async function deliverDiscordPayload(payload:unknown,
 {fetchImpl=fetch,webhookUrl,timeoutMs=3000,db}:{fetchImpl?:typeof fetch,webhookUrl?:string,timeoutMs?:number,db?:any}={}){
 if(webhookUrl){await postViaFetch(webhookUrl,payload,fetchImpl,timeoutMs);return;}
 if(db&&typeof db.rpc==='function'&&await postViaVault(db,payload))return;
 const target=readWebhookSecret();
 if(!target){console.error('discord webhook: AUTH_WEBHOOK not set');return;}
 await postViaFetch(target,payload,fetchImpl,timeoutMs);
}
export async function notifyAuthEvent(n:AuthNotification,opts:{fetchImpl?:typeof fetch,webhookUrl?:string,timeoutMs?:number,db?:any}={}){
 await deliverDiscordPayload(discordPayload(n),opts);
}
export function discordOutagePayload(code:string,count:number){
 const info=AUTH_ERRORS[code];
 const lines=['**Error:** Server error ('+code+') — '+(info?info.support:'Server-side failure.'),
  '⚠️ **Possible outage:** '+count+' failures with this code in the last 10 minutes. Individual posts are paused; this summary replaces them.'];
 return {embeds:[{title:'Possible outage',color:0xDC2626,description:lines.join('\n'),
  author:{name:'Puppy Clicker Auth',icon_url:SITE_LOGO,url:SITE_URL}}]};
}
function runInBackground(task:Promise<unknown>){
 try{
  const runtime=(globalThis as any).EdgeRuntime;
  if(typeof runtime?.waitUntil==='function')runtime.waitUntil(task);
  else void task;
 }catch{void task;}
}
export async function notifyAuthResponse(req:Request,response:Response,db:any,context:any={},
 options:{fetchImpl?:typeof fetch,webhookUrl?:string,timeoutMs?:number,db?:any,
  locationLookup?:(ip:string)=>Promise<IpLocation|null>,
  locationFetchImpl?:typeof fetch,locationTimeoutMs?:number}={}){
 try{
  const body=await req.json();
  if(!AUTH_ACTIONS.has(body?.action))return null;
  const payload=await response.clone().json().catch(()=>({}));
  const claimed=body.action==='password-login'?body.login:
   ['register','discord-register'].includes(body.action)?body.username:null;
  const n=authNotificationFor(body.action,response.status,payload,typeof claimed==='string'?claimed:null,clientIp(req));
  if(!n)return null;
  n.device=summarizeUserAgent(req.headers.get('user-agent'));
  if(typeof context.signinDetail==='string'&&SIGNIN_DETAIL_TEXT[context.signinDetail])
   n.supportDetail=SIGNIN_DETAIL_TEXT[context.signinDetail];
  const sid=req.headers.get('x-pup-session-id');
  n.sessionId=sid&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sid)?sid.slice(0,8):null;
  const task=(async()=>{
   // Repeat-failure flag: count this user/IP's failures already in the audit
   // log over the last 15 minutes (the current attempt is written by the
   // audit pass right after this one, so prior count + 1 is the streak).
   if(n.status==='failure'&&db&&typeof db.from==='function'&&(n.username||n.ip)){
    try{
     const since=new Date(Date.now()-15*60*1000).toISOString();
     const parts:string[]=[];
     if(n.username)parts.push('login_hint.eq.'+n.username);
     if(n.ip)parts.push('ip_address.eq.'+n.ip);
     const {count}=await db.from('pup_web_activity_events').select('id',{count:'exact',head:true})
      .in('event_code',['login_failed','register_failed']).gte('created_at',since).or(parts.join(','));
     if(typeof count==='number'&&count>=2)n.repeatFailures=count+1;
    }catch{/* Repeat counting is optional. */}
   }
   // Enrich with the account row when we can identify it: by account id from
   // the auth flow, or by the claimed username for password logins. Every
   // field is optional and sanitized; a failed lookup changes nothing.
   try{
    if(db&&typeof db.from==='function'&&(context.accountUuid||n.username)){
     const cols='username,display_name,discord_user_id,status,origin_platform,player_uuid,created_at';
     const query=db.from('pup_accounts').select(cols);
     const {data}=await (context.accountUuid?query.eq('id',context.accountUuid):query.eq('username',n.username)).maybeSingle();
     if(data){
      if(!n.username&&typeof data.username==='string'&&USERNAME.test(data.username))n.username=data.username;
      n.displayName=cleanText(data.display_name);
      n.discordUserId=typeof data.discord_user_id==='string'&&DISCORD_ID.test(data.discord_user_id)?data.discord_user_id:null;
      n.accountStatus=cleanText(data.status,30);
      n.platform=cleanText(data.origin_platform,30);
      n.accountId=typeof data.player_uuid==='string'&&data.player_uuid?data.player_uuid:null;
      n.accountCreatedAt=typeof data.created_at==='string'?data.created_at.slice(0,10):null;
     }
    }
   }catch{/* Account enrichment is optional. */}
   // Outage grouping: the same server error firing repeatedly posts a
   // summary at milestones instead of one post per failure.
   let outageCount=0;
   const effDb=options.db??db;
   if(n.status==='failure'&&n.serverError&&n.reason&&effDb&&typeof effDb.from==='function'){
    try{
     const since10=new Date(Date.now()-10*60*1000).toISOString();
     const {count,error}=await effDb.from('pup_web_activity_events')
      .select('id',{count:'exact',head:true})
      .eq('outcome','failure').eq('error_code',n.reason).gte('created_at',since10);
     if(!error&&typeof count==='number')outageCount=count;
    }catch{/* Outage grouping is optional. */}
   }
   if(outageCount>=3){
    if([9,24,49,99].includes(outageCount))
     await deliverDiscordPayload(discordOutagePayload(n.reason,outageCount+1),
      {...options,db:effDb});
    return;
   }
   // Approximate location runs only in this background task, after outage
   // suppression (summaries carry no per-user location), and can never
   // delay, block, or fail the auth response.
   try{
    if(n.ip&&isPublicIp(n.ip))
     n.location=options.locationLookup?await options.locationLookup(n.ip)
      :await lookupIpLocation(n.ip,{fetchImpl:options.locationFetchImpl,
        timeoutMs:options.locationTimeoutMs});
   }catch{n.location=null;}
   await notifyAuthEvent(n,{...options,db:effDb});
  })();
  runInBackground(task);
  return {task};
 }catch{
  console.error('Pup auth notification preparation failed');
  return null;
 }
}
