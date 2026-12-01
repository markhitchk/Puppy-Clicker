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
};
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
 if(action==='register'||action==='discord-register')
  return failed?null:{...base,event:'registration',status:'success'};
 if(failed)return {...base,event:'login',status:'failure',
  reason:ERROR_CODE.test(payload?.error||'')?payload.error:'PUP_WEB_AUTH_UNAVAILABLE'};
 if(action==='discord-exchange'&&payload?.registration_required)return null;
 return {...base,event:'login',status:'success'};
}
export function discordPayload(n:AuthNotification){
 const title=n.event==='registration'?'New registration':
  n.status==='success'?'Successful login':'Failed login attempt';
 const spoiler=(v:string)=>'[||'+v+'||]';
 const user='**User:** '+(n.username||'Unknown')+
  (n.displayName&&n.displayName!==n.username?' ('+n.displayName+')':'');
 const main='**Method:** '+n.provider+' • **Status:** '+n.status+
  (n.reason?' • **Reason:** '+n.reason:'');
 const client='**IP:** '+(n.ip?spoiler(n.ip):'Unknown')+
  (n.device?' • **Device:** '+n.device:'')+(n.platform?' • **Platform:** '+n.platform:'');
 const lines=[user,main,client];
 const acct:string[]=[];
 if(n.accountId)acct.push('**Account:** '+spoiler(n.accountId));
 if(n.discordUserId)acct.push('**Discord:** '+spoiler(n.discordUserId));
 if(n.accountStatus)acct.push('**Account status:** '+n.accountStatus);
 if(n.accountCreatedAt)acct.push('**Created:** '+n.accountCreatedAt);
 if(acct.length)lines.push(acct.join(' • '));
 return {allowed_mentions:{parse:[]},embeds:[{title,color:n.status==='success'?0x22C55E:0xEF4444,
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
  const task=(async()=>{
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
