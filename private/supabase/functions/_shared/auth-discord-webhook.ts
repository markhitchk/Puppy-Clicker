import {isIP} from 'node:net';
import {AUTH_ERRORS} from './auth-errors.ts';

export type IpLocation={region:string|null,country:string|null};
// Which site/app the sign-in happened on, derived ONLY from the
// request Origin header (never the body, which a client could spoof
// to mislabel the staff log). Paw ID is shared: Puppy Clicker and
// Kitty Tap authenticate against the same pup-web-auth function, so
// without this the #auth-log post cannot say where the player signed
// in. Unknown/missing origins (non-browser clients; pup-web-auth
// 403s them before any auth action runs) are labelled Unknown
// rather than guessed from the user-agent.
export type AuthSite={id:'puppy'|'kitty'|'dev'|'unknown',name:string,
 domain:string|null,url:string,logo:string};
export type AuthNotification={
 event:'registration'|'login';
 status:'success'|'failure';
 username:string|null;
 provider:'password'|'discord_oauth'|'registration'|'passkey'|'discord_dm';
 site?:AuthSite|null;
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
 newDevice?:boolean;
 httpStatus?:number;
 supportDetail?:string|null;
 location?:IpLocation|null;
 avatarUrl?:string|null;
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
export const PUPPY_SITE:AuthSite={id:'puppy',name:'Puppy Clicker',
 domain:'puppy-clicker.vercel.app',url:SITE_URL,logo:SITE_LOGO};
export const KITTY_SITE:AuthSite={id:'kitty',name:'Kitty Tap',
 domain:'kittytap.vercel.app',url:'https://kittytap.vercel.app',
 logo:'https://kittytap.vercel.app/assets/logos/kitty_clicker.png'};
const UNKNOWN_SITE:AuthSite={id:'unknown',name:'Unknown',domain:null,
 url:SITE_URL,logo:SITE_LOGO};
// Exact production origins only, mirroring pup-web-auth SAFE_ORIGINS
// (plus its localhost dev origins). Any other Origin value is not
// echoed into the embed: an arbitrary host string is attacker-chosen
// text and must not reach Discord markdown.
export function siteForOrigin(origin:string|null|undefined):AuthSite{
 if(origin==='https://puppy-clicker.vercel.app')return PUPPY_SITE;
 if(origin==='https://kittytap.vercel.app')return KITTY_SITE;
 const dev=/^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.exec(origin||'');
 if(dev)return {id:'dev',name:'Local dev',
  domain:dev[1]+(dev[2]||''),url:SITE_URL,logo:SITE_LOGO};
 return UNKNOWN_SITE;
}
export function siteLabel(site:AuthSite):string{
 return site.name+(site.domain?' \u00B7 '+site.domain:'');
}
const SHORT_TEXT=/^[A-Za-z0-9_ .-]{1,40}$/;
const DISCORD_ID=/^\d{5,25}$/;
function cleanText(value:unknown,max=40):string|null{
 if(typeof value!=='string')return null;
 const v=value.replace(/[\r\n]+/g,' ').trim().slice(0,max);
 return v&&SHORT_TEXT.test(v)?v:null;
}

// Profile picture, same priority as the website (api/_lib/publicAvatar.js):
// Paw ID avatar (direct URL, else storage path), then Discord avatar,
// then the site logo. The validator mirrors private/src/lib/avatarUrl.js;
// it is duplicated here because the Edge bundle cannot import private/src.
export function normalizeAvatarUrl(value:unknown):string|null{
 if(typeof value!=='string'||!value.trim()||value.length>2048)return null;
 try{
  const url=new URL(value.trim());
  const host=url.hostname.toLowerCase();
  if(url.protocol!=='https:'||url.username||url.password||url.port||
     !host.includes('.')||/^[\d.]+$/.test(host)||host.startsWith('[')||
     host==='localhost'||host.endsWith('.localhost')||
     host.endsWith('.local')||host.endsWith('.internal')||
     host.endsWith('.test'))return null;
  return url.href;
 }catch{return null;}
}
const AVATAR_BUCKET='pup-profile-avatars';
const AVATAR_PATH=/^[0-9a-f-]{36}\/avatar\.(png|jpg|webp)$/i;
export function pupAvatarUrl(db:any,account:any):string|null{
 try{
  const direct=normalizeAvatarUrl(account?.profile_avatar_url);
  if(direct)return direct;
  const path=account?.profile_avatar_path;
  if(typeof path!=='string'||!AVATAR_PATH.test(path))return null;
  const source=db?.storage?.from(AVATAR_BUCKET).getPublicUrl(path).data?.publicUrl;
  const safe=normalizeAvatarUrl(source);
  return safe?safe+'?v='+encodeURIComponent(account.updated_at||'1'):null;
 }catch{return null;}
}
const DISCORD_AVATAR_HASH=/^[A-Za-z0-9_]{1,128}$/;
export function discordAvatarUrl(discordUserId:unknown,hash:unknown):string|null{
 if(typeof discordUserId!=='string'||!DISCORD_ID.test(discordUserId))return null;
 if(typeof hash!=='string'||!DISCORD_AVATAR_HASH.test(hash))return null;
 const ext=hash.startsWith('a_')?'gif':'png';
 return 'https://cdn.discordapp.com/avatars/'+discordUserId+'/'+hash+'.'+ext+'?size=256';
}
// Display strings (names, platform, device) must not break Discord markdown.
function cleanDisplay(value:unknown,max=64):string|null{
 if(typeof value!=='string')return null;
 const v=value.replace(/[\r\n\t]+/g,' ').replace(/[\\`*_~|<>]/g,'')
  .replace(/\s+/g,' ').trim().slice(0,max).trim();
 return v||null;
}
function capitalize(value:string):string{
 if(value.toLowerCase()==='ios')return 'iOS';
 return value.charAt(0).toUpperCase()+value.slice(1);
}
// IP location, same coarse fields/format as Admin
// (api/_lib/networkRisk.js): region/country only. The provider city is
// deliberately never surfaced: for residential ISP IPs it is a guess
// (ISP hub or wrong town) and Mark does not want it or an approx label.
// Never lat/long/postal/ISP either. ipwho.is is primary, ProxyCheck v3
// is the fallback. Provider strings are sanitized here so a hostile or
// malformed label cannot break Discord markdown or spoilers.
function cleanLocationPart(value:unknown):string|null{
 if(typeof value!=='string')return null;
 const v=value.replace(/[\r\n\t]+/g,' ').replace(/[\\`*_~|<>]/g,'')
  .replace(/\s+/g,' ').trim().slice(0,60).trim();
 return v||null;
}
export function formatIpLocation(location:IpLocation|null|undefined):string|null{
 if(!location)return null;
 const parts=[location.region,location.country]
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
 const location={region:safeLabel(geo.region_name),
  country:safeLabel(geo.country_name)};
 return Object.values(location).some(Boolean)?location:null;
}
export function parseIpwhoLocation(response:any):IpLocation|null{
 if(!response||response.success!==true)return null;
 const safeLabel=(value:unknown)=>typeof value==='string'&&value.trim()?value.trim().slice(0,100):null;
 const location={region:safeLabel(response.region),
  country:safeLabel(response.country)};
 return Object.values(location).some(Boolean)?location:null;
}
const locationCache=new Map<string,{value:IpLocation|null,expiresAt:number}>();
const MAX_LOCATION_CACHE_ENTRIES=500;
export function clearIpLocationCache(){locationCache.clear();}
async function fetchLocationJson(url:string,fetchImpl:typeof fetch,timeoutMs:number){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetchImpl(url,{method:'GET',signal:controller.signal,
   headers:{Accept:'application/json'}});
  return response.ok?await response.json():null;
 }catch{return null;}
 finally{clearTimeout(timeout);}
}
// ipwho.is primary, keyless ProxyCheck v3 fallback (free quota is per
// egress IP). No API key exists in Vault and none is copied from Vercel
// or moved into Edge env. Best-effort only: any failure/timeout returns
// null and the embed shows Location: Unavailable.
export async function lookupIpLocation(ip:string|null,
 {fetchImpl=fetch,timeoutMs=2200,now=Date.now()}:
 {fetchImpl?:typeof fetch,timeoutMs?:number,now?:number}={}):Promise<IpLocation|null>{
 if(!ip||!isPublicIp(ip))return null;
 const cached=locationCache.get(ip);
 if(cached&&cached.expiresAt>now)return cached.value;
 let value=parseIpwhoLocation(await fetchLocationJson(
  'https://ipwho.is/'+encodeURIComponent(ip),fetchImpl,timeoutMs));
 if(!value){
  const url=new URL('https://proxycheck.io/v3/'+encodeURIComponent(ip));
  url.searchParams.set('asn','1');
  url.searchParams.set('tag','0'); // Do not store extra provider-side query history.
  value=parseProxycheckLocation(
   await fetchLocationJson(url.toString(),fetchImpl,timeoutMs),ip);
 }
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
 // Windows first: some Windows UAs mention Android (compat tokens),
 // and a Windows sign-in must never summarize as Android.
 const os=/Windows NT|Windows Phone/.test(ua)?'Windows':/Android/.test(ua)?'Android':
  /iPhone|iPad|iPod/.test(ua)?'iOS':/Mac OS X|Macintosh/.test(ua)?'macOS':
  /Linux/.test(ua)?'Linux':null;
 return os?browser+'/'+os:browser;
}
// New-device detection, server-side only, no client tracking or
// fingerprinting: "this device" is the same coarse browser/OS summary the
// embed shows (e.g. Chrome/Android), derived from the user-agent already
// recorded on prior auth events. It flags when no prior successful
// sign-in (password or Discord) or registration for the account used the
// same summary. Known limit: another phone with the same browser/OS will
// not flag, and switching browsers on the same phone will. Fail-open:
// any error, timeout, or unknown device returns false so the post goes
// out without the flag and sign-in is never delayed or broken.
const PRIOR_SIGNIN_EVENTS=['login_success','discord_authorized','register_success'];
export async function checkNewDevice(db:any,accountUuid:string|null,
 device:string|null,beforeIso:string,timeoutMs=1500):Promise<boolean>{
 if(!db||typeof db.from!=='function'||!accountUuid||!device)return false;
 try{
  const query=db.from('pup_web_activity_events').select('user_agent')
   .eq('account_uuid',accountUuid).in('event_code',PRIOR_SIGNIN_EVENTS)
   .lt('created_at',beforeIso).order('created_at',{ascending:false}).limit(1000);
  const result=await Promise.race([query,
   new Promise<null>(resolve=>setTimeout(()=>resolve(null),timeoutMs))]);
  if(!result||result.error||!Array.isArray(result.data))return false;
  return !result.data.some((row:any)=>summarizeUserAgent(row?.user_agent)===device);
 }catch{return false;}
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
 const title=n.event==='registration'
  ?(n.status==='success'?'\u{1F195} New registration':'\u274C Failed registration')
  :n.status==='success'?'\u2705 Successful login'
  :server?'\u26A0\uFE0F Server error':'\u274C Failed login attempt';
 const spoiler=(v:string)=>'[||'+v+'||]';
 const display=cleanDisplay(n.displayName,200);
 const identity=display&&display!==n.username
  ?display+(n.username?' (@'+n.username+')':'')
  :n.username?'@'+n.username:'Unknown user';
 // Slim one-line header (render D): status + identity merged into the
 // author line with the profile pic as its icon. No title, no thumbnail
 // squeezing the text into wraps, no duplicate "Puppy Clicker Auth"
 // author line (the webhook name already says it). Author names are
 // capped at 256 chars by Discord, so an over-long display name is
 // truncated instead of failing the whole post.
 let authorName=title+' \u2014 '+identity;
 if(authorName.length>256)authorName=authorName.slice(0,255).trimEnd()+'\u2026';
 const method=n.provider==='password'?'Password'
  :n.provider==='discord_oauth'?'Discord'
  :n.provider==='passkey'?'Passkey'
  :n.provider==='discord_dm'?'Discord DM':'Registration';
 // Direct callers that predate site data keep the Puppy Clicker
 // branding; notifyAuthResponse always sets n.site from Origin.
 const site=n.site||PUPPY_SITE;
 const status=server?'Server error':n.status==='success'?'Success':'Failed';
 // Compact grouped description lines, not embed fields: Discord mobile
 // stacks fields full-width, which made every post huge. Lines stay
 // short and organized on phone and desktop.
 const lines:string[]=[];
 const join=(parts:(string|null)[])=>{
  const kept=parts.filter(Boolean);
  if(kept.length)lines.push(kept.join(' \u00B7 '));
 };
 join(['**Site:** '+siteLabel(site),'**Method:** '+method,
  '**Status:** '+status]);
 if(n.status==='failure'){
  const code=n.reason||'UNKNOWN';
  const meaning=errorMeaning(n.reason||null,server);
  const plain=errorPlain(code,server);
  let guidance=meaning||'';
  if(plain&&guidance.toLowerCase().startsWith(plain.toLowerCase()))
   guidance=guidance.slice(plain.length).replace(/^\.?\s*/,'');
  const errorLine='**Error:** '+(plain?plain+' ('+code+')':code)+
   (guidance?' \u2014 '+guidance:'');
  join([errorLine.slice(0,1024),
   n.httpStatus?'**HTTP:** '+n.httpStatus:null]);
  const detail=cleanDisplay(n.supportDetail,512);
  if(detail)lines.push('**Detail:** '+detail);
 }
 const platform=cleanDisplay(n.platform,30);
 const device=cleanDisplay(n.device,40)?.replace(' on ','/');
 join([device?'**Device:** '+device:null,
  // n.platform is the account's origin_platform (where the account
  // was created), NOT this sign-in's device. Label it as origin so a
  // Windows sign-in on an Android-created account doesn't read as an
  // Android login (Mark, 2026-12-21).
  platform?'**Account origin:** '+capitalize(platform):null]);
 const locationText=formatIpLocation(n.location);
 lines.push('**Location:** '+(locationText||'Unavailable'));
 const session=cleanDisplay(n.sessionId,16);
 join(['**IP:** '+(n.ip?spoiler(n.ip):'Unknown'),
  session?'**Session:** '+session:null]);
 if(n.discordUserId)lines.push('**Discord:** '+spoiler(n.discordUserId));
 if(n.accountId)lines.push('**ID:** '+spoiler(n.accountId));
 // New-device flag: login posts only (registration is by definition a
 // first device, so flagging it would be noise). Sits after ID; the
 // repeat-failure flag stays last.
 if(n.event==='login'&&n.newDevice)
  lines.push('\u26A0\uFE0F **New device:** first sign-in from this device');
 if(n.status==='failure'&&n.repeatFailures&&n.repeatFailures>=3)
  lines.push('**Repeat failures:** \u26A0\uFE0F '+n.repeatFailures+
   ' in 15 min for this user/IP');
 const accountStatus=cleanDisplay(n.accountStatus,30);
 const created=cleanDisplay(n.accountCreatedAt,10);
 const footerParts=[accountStatus?'Account: '+capitalize(accountStatus):null,
  created?'Created: '+created:null].filter(Boolean);
 return {allowed_mentions:{parse:[]},embeds:[{
  color:n.status==='success'?0x22C55E:server?0xF97316:0xEF4444,
  description:lines.join('\n').slice(0,4096),timestamp:n.timestamp,
  ...(footerParts.length?{footer:{text:footerParts.join(' \u00B7 ')}}:{}),
  author:{name:authorName,url:site.url,
   icon_url:normalizeAvatarUrl(n.avatarUrl)||site.logo}}]};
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
   console.error('auth-log notify: fetch failed HTTP '+result.status+' response: '+(body||'(empty body)'));
  }else console.log('auth-log notify: posted via fetch HTTP '+result.status);
 }catch(e){console.error('auth-log notify: fetch network error: '+(e instanceof Error?e.message:String(e)));}
}
// The webhook URL lives in Supabase Vault as AUTH_WEBHOOK. The service-role
// client calls public.pup_web_notify_auth_discord, a SECURITY DEFINER
// function that reads Vault and posts with pg_net, so the URL never leaves
// the database. Returns false only when the RPC itself is unavailable, so
// the caller can fall back to the AUTH_WEBHOOK env var for local dev.
async function postViaVault(db:any,payload:unknown):Promise<boolean>{
 try{
  const {data,error}=await db.rpc('pup_web_notify_auth_discord',{p_payload:payload});
  if(error){console.error('auth-log notify: vault RPC error: '+error.message);return false;}
  if(data&&data.queued===false){
   console.error('auth-log notify: vault RPC not queued: '+(data.reason||'unknown'));
   return false;
  }
  console.log('auth-log notify: queued via vault RPC');
  return true;
 }catch(e){
  console.error('auth-log notify: vault RPC error: '+(e instanceof Error?e.message:String(e)));
  return false;
 }
}
export async function deliverDiscordPayload(payload:unknown,
 {fetchImpl=fetch,webhookUrl,timeoutMs=3000,db}:{fetchImpl?:typeof fetch,webhookUrl?:string,timeoutMs?:number,db?:any}={}){
 if(webhookUrl){await postViaFetch(webhookUrl,payload,fetchImpl,timeoutMs);return;}
 if(db&&typeof db.rpc==='function'&&await postViaVault(db,payload))return;
 const target=readWebhookSecret();
 if(!target){console.error('auth-log notify: no delivery path (vault RPC unavailable and AUTH_WEBHOOK not set)');return;}
 await postViaFetch(target,payload,fetchImpl,timeoutMs);
}
export async function notifyAuthEvent(n:AuthNotification,opts:{fetchImpl?:typeof fetch,webhookUrl?:string,timeoutMs?:number,db?:any}={}){
 await deliverDiscordPayload(discordPayload(n),opts);
}
export function discordOutagePayload(code:string,count:number,
 site:AuthSite=PUPPY_SITE){
 const info=AUTH_ERRORS[code];
 const guidance=info?info.support:'Server-side failure.';
 const description=[
  '**Site:** '+siteLabel(site),
  'Repeated server errors are being grouped into this summary.',
  ('**Error:** Server error ('+code+') \u2014 '+guidance).slice(0,1024),
  '**Failures:** '+count+' in the last 10 minutes \u00B7 '+
   '**Individual posts:** Paused while this continues'
 ].join('\n');
 return {allowed_mentions:{parse:[]},embeds:[{
  color:0xDC2626,
  description,timestamp:new Date().toISOString(),
  author:{name:'\u26A0\uFE0F Possible outage',icon_url:site.logo,url:site.url}}]};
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
  if(!AUTH_ACTIONS.has(body?.action)){
   console.log('auth-log notify: skipped, action not notifiable: '+
    (typeof body?.action==='string'?body.action:'(none)'));
   return null;
  }
  const payload=await response.clone().json().catch(()=>({}));
  const claimed=body.action==='password-login'?body.login:
   ['register','discord-register'].includes(body.action)?body.username:null;
  const n=authNotificationFor(body.action,response.status,payload,typeof claimed==='string'?claimed:null,clientIp(req));
  if(!n){
   console.log('auth-log notify: skipped, no notification for action '+
    body.action+' status '+response.status);
   return null;
  }
  n.site=siteForOrigin(req.headers.get('origin'));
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
   let resolvedAccountUuid=typeof context.accountUuid==='string'?context.accountUuid:null;
   try{
    if(db&&typeof db.from==='function'&&(context.accountUuid||n.username)){
     const cols='id,username,display_name,discord_user_id,status,origin_platform,player_uuid,created_at,profile_avatar_url,profile_avatar_path,updated_at';
     const query=db.from('pup_accounts').select(cols);
     const {data}=await (context.accountUuid?query.eq('id',context.accountUuid):query.eq('username',n.username)).maybeSingle();
     if(data){
      if(!resolvedAccountUuid&&typeof data.id==='string')resolvedAccountUuid=data.id;
      if(!n.username&&typeof data.username==='string'&&USERNAME.test(data.username))n.username=data.username;
      n.displayName=cleanText(data.display_name);
      n.discordUserId=typeof data.discord_user_id==='string'&&DISCORD_ID.test(data.discord_user_id)?data.discord_user_id:null;
      n.accountStatus=cleanText(data.status,30);
      n.platform=cleanText(data.origin_platform,30);
      n.accountId=typeof data.player_uuid==='string'&&data.player_uuid?data.player_uuid:null;
      n.accountCreatedAt=typeof data.created_at==='string'?data.created_at.slice(0,10):null;
      n.avatarUrl=pupAvatarUrl(db,data);
     }
    }
   }catch{/* Account enrichment is optional. */}
   // Profile picture fallback: Discord avatar when the Paw ID has
   // none. Optional and best-effort; the embed falls back to the site logo.
   try{
    if(!n.avatarUrl&&n.discordUserId&&n.accountId&&db&&typeof db.from==='function'){
     const {data:player}=await db.from('pupeye_players')
      .select('discord_avatar_hash').eq('id',n.accountId).maybeSingle();
     n.avatarUrl=discordAvatarUrl(n.discordUserId,player?.discord_avatar_hash);
    }
   }catch{/* Avatar lookup is optional. */}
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
     await deliverDiscordPayload(
      discordOutagePayload(n.reason,outageCount+1,n.site||PUPPY_SITE),
      {...options,db:effDb});
    return;
   }
   // New-device flag: login posts with a known account only, never on
   // registration (first device by definition) and never guessed when
   // the account is unknown. Runs in this background task after outage
   // suppression; fail-open inside checkNewDevice. The before bound is
   // the notification time so the current attempt's own audit row (written
   // right after this task starts) can never count as prior history.
   if(n.event==='login'&&resolvedAccountUuid&&n.device)
    n.newDevice=await checkNewDevice(effDb,resolvedAccountUuid,n.device,n.timestamp);
   // IP location lookup runs only in this background task, after outage
   // suppression (summaries carry no per-user location), and can never
   // delay, block, or fail the auth response.
   try{
    if(n.ip&&isPublicIp(n.ip))
     n.location=options.locationLookup?await options.locationLookup(n.ip)
      :await lookupIpLocation(n.ip,{fetchImpl:options.locationFetchImpl,
        timeoutMs:options.locationTimeoutMs});
   }catch{n.location=null;}
   await notifyAuthEvent(n,{...options,db:effDb});
   console.log('auth-log notify: done site='+(n.site?.id||'unknown')+
    ' method='+n.provider+' status='+n.status);
  })().catch(e=>console.error('auth-log notify: background task failed: '+
   (e instanceof Error?e.message:String(e))));
  console.log('auth-log notify: scheduled site='+n.site.id+
   ' method='+n.provider+' status='+n.status);
  runInBackground(task);
  return {task};
 }catch{
  console.error('Pup auth notification preparation failed');
  return null;
 }
}
