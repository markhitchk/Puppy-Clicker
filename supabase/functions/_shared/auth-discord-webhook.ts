import {isIP} from 'node:net';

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
};
const ERROR_MEANINGS:Record<string,string>={
 PUP_SIGNIN_INVALID:'Wrong username or password. Ask them to check caps and typos, or use account recovery.',
 PUP_USERNAME_TAKEN:'That username is already registered. If it is theirs, they should log in instead of signing up.',
 PUP_USERNAME_INVALID:'Username does not meet the rules (3-20 letters, numbers, _ or -).',
 PUP_PASSWORD_INVALID:'The password was rejected. Ask them to re-enter it carefully.',
 PUP_PASSWORD_COMPLEXITY_REQUIRED:'Password is too weak. It needs to meet the strength rules shown on the signup form.',
 PUP_CONTACT_EMAIL_INVALID:'The contact email address is not valid.',
 PUP_DISPLAY_NAME_INVALID:'The display name did not pass validation.',
 PUP_ACCOUNT_BLOCKED:'This account is blocked. Check enforcement/ban status before helping further.',
 PUP_ACCOUNT_NOT_AVAILABLE:'Account is not available for web login (missing or not set up). Needs a manual look.',
 PUP_ACCOUNT_LEGAL_REQUIRED:'The user must accept the current terms/privacy policy before continuing.',
 PUP_LEGAL_ACCEPTANCE_REQUIRED:'The user must accept the current terms/privacy policy before continuing.',
 PUP_SIGNUP_RATE_LIMIT:'Too many signups from this connection. Ask them to wait a while and try again.',
 PUP_TAP_RATE_LIMIT:'Too many attempts in a short time. Ask them to wait a bit and retry.',
 PUP_DISCORD_SIGNUP_EXPIRED:'The Discord signup link expired. Start the Discord signup again.',
 PUP_DISCORD_ALREADY_LINKED:'That Discord account is already linked to a Pup account.',
 PUP_ACCOUNT_DISCORD_ALREADY_LINKED:'That Discord account is already linked to a Pup account.',
 PUP_ACCOUNT_AUTH_LINK_CONFLICT:'Login is tied to a different account. Linking conflict, needs manual review.',
 PUP_ACCOUNT_IDENTITY_CONFLICT:'Login is tied to a different account. Identity conflict, needs manual review.',
 PUP_WEB_AUTH_LINK_CONFLICT:'Login is tied to a different account. Linking conflict, needs manual review.',
 PUP_DISCORD_PROFILE_INVALID:'Discord returned an incomplete profile. Ask them to retry the Discord login.',
 PUP_CREDENTIAL_EMAIL_MISSING:'No email on file for this account, so recovery/setup cannot proceed.',
 PUP_AUTH_REQUIRED:'Session missing or expired. Ask them to log in again.',
 PUP_ACCOUNT_SESSION_REQUIRED:'Session missing or expired. Ask them to log in again.',
 PUP_REQUEST_INVALID:'The request was malformed. Likely an app bug or tampering, not a user mistake.',
 PUP_ACTION_INVALID:'The request was malformed. Likely an app bug or tampering, not a user mistake.',
 PUP_WEB_AUTH_UNAVAILABLE:'The auth function itself failed (this is the catch-all code, so the real exception is only in the server logs). Open Supabase, Edge Functions, pup-web-auth, Logs, and look at this exact time.',
 PUP_WEB_ACCOUNT_SETUP_FAILED:'Server failed while creating or finishing the account. Check the pup-web-auth logs at this time.',
 PUP_WEB_SESSION_UNAVAILABLE:'Server could not create a login session. Usually a Supabase Auth problem; check the pup-web-auth logs.',
 PUP_ACCOUNT_LOOKUP_FAILED:'Server failed while looking the account up in the database. Check pup-web-auth logs and database health.',
 PUP_CREDENTIAL_LOOKUP_FAILED:'Server failed while looking up the login credentials record. Check the pup-web-auth logs.',
 PUP_CREDENTIAL_LINK_FAILED:'Server failed while linking the credentials to the account. Check the pup-web-auth logs.',
 PUP_DISCORD_EXCHANGE_FAILED:'Exchanging the Discord login code failed on the server. Check pup-web-auth logs; could be the Discord API or the app credentials.',
 PUP_DISCORD_PROFILE_FAILED:'Fetching the Discord profile failed on the server (Discord API side).',
 PUP_DISCORD_PROFILE_SYNC_FAILED:'Saving the Discord profile onto the account failed on the server.',
 PUP_DISCORD_EMAIL_UNAVAILABLE:'Discord did not give an email for this user, and signup needs one. They may need to add/verify an email on Discord.',
 PUP_ENFORCEMENT_UNAVAILABLE:'The ban/enforcement check could not run, so the login was refused to be safe. Check the enforcement side and pup-web-auth logs.',
 PUP_SIGNUP_UNAVAILABLE:'Signup is down on the server side right now. Check the pup-web-auth logs.',
 PUP_SIGNUP_LIMIT_UNAVAILABLE:'The signup limit check could not run on the server, so signup was refused. Check the pup-web-auth logs.',
 PUP_RECOVERY_EMAIL_SYNC_UNAVAILABLE:'The recovery email could not be saved on the server. Check the pup-web-auth logs.',
 PUP_ACCOUNT_DETAILS_UNAVAILABLE:'Account details could not be loaded from the server. Check the pup-web-auth logs.',
 PUP_ACCOUNT_LINK_UNAVAILABLE:'Account linking is unavailable on the server. Check the pup-web-auth logs.',
 PUP_ACCOUNT_UPDATE_FAILED:'Saving the account changes failed on the server. Check the pup-web-auth logs.'
};
const ERROR_PLAIN:Record<string,string>={
 PUP_SIGNIN_INVALID:'Wrong username or password',
 PUP_USERNAME_TAKEN:'That username is already registered',
 PUP_USERNAME_INVALID:'Username does not meet the rules',
 PUP_PASSWORD_INVALID:'The password was rejected',
 PUP_PASSWORD_COMPLEXITY_REQUIRED:'Password is too weak',
 PUP_CONTACT_EMAIL_INVALID:'The contact email address is not valid',
 PUP_DISPLAY_NAME_INVALID:'The display name did not pass validation',
 PUP_ACCOUNT_BLOCKED:'This account is blocked',
 PUP_SIGNUP_RATE_LIMIT:'Too many signups from this connection',
 PUP_TAP_RATE_LIMIT:'Too many attempts in a short time',
 PUP_DISCORD_SIGNUP_EXPIRED:'The Discord signup link expired',
 PUP_DISCORD_ALREADY_LINKED:'That Discord account is already linked to a Pup account',
 PUP_ACCOUNT_DISCORD_ALREADY_LINKED:'That Discord account is already linked to a Pup account'
};
export function isServerError(status:number,code:string|null){
 return status>=500||!!code&&/_UNAVAILABLE$|_FAILED$/.test(code);
}
export function errorMeaning(code:string|null,server:boolean):string|null{
 if(!code)return null;
 if(ERROR_MEANINGS[code])return ERROR_MEANINGS[code];
 if(server)return 'Server-side failure, not the user\u2019s fault. Open Supabase, Edge Functions, pup-web-auth, Logs, and search by the Session ID above (or this time if there is none).';
 return 'No plain-English note for this code yet. Check the audit log for details.';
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
 const lines=[user,main,client];
 const acct:string[]=[];
 if(n.accountId)acct.push('**Account:** '+spoiler(n.accountId));
 if(n.discordUserId)acct.push('**Discord:** '+spoiler(n.discordUserId));
 if(n.accountStatus)acct.push('**Account status:** '+n.accountStatus);
 if(n.accountCreatedAt)acct.push('**Created:** '+n.accountCreatedAt);
 if(acct.length)lines.push(acct.join(' • '));
 if(n.status==='failure'){
  const code=n.reason||'UNKNOWN';
  const meaning=errorMeaning(n.reason||null,server);
  const plain=ERROR_PLAIN[code]||(server?'Server error':null);
  let guidance=meaning||'';
  if(plain&&guidance.toLowerCase().startsWith(plain.toLowerCase()))
   guidance=guidance.slice(plain.length).replace(/^\.?\s*/,'');
  lines.push('**Error:** '+(plain?plain+' ('+code+')':code)+(guidance?' — '+guidance:''));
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
export async function notifyAuthEvent(n:AuthNotification,
 {fetchImpl=fetch,webhookUrl,timeoutMs=3000,db}:{fetchImpl?:typeof fetch,webhookUrl?:string,timeoutMs?:number,db?:any}={}){
 const payload=discordPayload(n);
 if(webhookUrl){await postViaFetch(webhookUrl,payload,fetchImpl,timeoutMs);return;}
 if(db&&typeof db.rpc==='function'&&await postViaVault(db,payload))return;
 const target=readWebhookSecret();
 if(!target){console.error('discord webhook: AUTH_WEBHOOK not set');return;}
 await postViaFetch(target,payload,fetchImpl,timeoutMs);
}
function runInBackground(task:Promise<unknown>){
 try{
  const runtime=(globalThis as any).EdgeRuntime;
  if(typeof runtime?.waitUntil==='function')runtime.waitUntil(task);
  else void task;
 }catch{void task;}
}
export async function notifyAuthResponse(req:Request,response:Response,db:any,context:any={},
 options:{fetchImpl?:typeof fetch,webhookUrl?:string,timeoutMs?:number,db?:any}={}){
 try{
  const body=await req.json();
  if(!AUTH_ACTIONS.has(body?.action))return null;
  const payload=await response.clone().json().catch(()=>({}));
  const claimed=body.action==='password-login'?body.login:
   ['register','discord-register'].includes(body.action)?body.username:null;
  const n=authNotificationFor(body.action,response.status,payload,typeof claimed==='string'?claimed:null,clientIp(req));
  if(!n)return null;
  n.device=summarizeUserAgent(req.headers.get('user-agent'));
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
   await notifyAuthEvent(n,{...options,db:options.db??db});
  })();
  runInBackground(task);
  return {task};
 }catch{
  console.error('Pup auth notification preparation failed');
  return null;
 }
}
