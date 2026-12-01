import {isIP} from 'node:net';

export type AuthNotification={
 event:'registration'|'login';
 status:'success'|'failure';
 username:string|null;
 provider:'password'|'discord_oauth'|'registration';
 ip:string|null;
 timestamp:string;
 reason?:string|null;
};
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
 const description=n.event==='registration'?'A Pup Account registration completed.':
  n.status==='success'?'A user successfully authenticated.':'An authentication attempt failed.';
 const fields=[
  {name:'Username',value:n.username||'Unknown',inline:true},
  {name:'Method',value:n.provider,inline:true},
  {name:'IP',value:n.ip||'Unknown',inline:true},
  {name:'Status',value:n.status,inline:true},
  {name:'Reason code',value:n.reason||'—',inline:true}
 ];
 return {allowed_mentions:{parse:[]},embeds:[{title,description,color:n.status==='success'?0x22C55E:0xEF4444,
  timestamp:n.timestamp,fields}]};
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
  const task=(async()=>{
   if(!n.username&&n.status==='success'&&context.accountUuid){
    try{
     const {data}=await db.from('pup_accounts').select('username').eq('id',context.accountUuid).maybeSingle();
     if(typeof data?.username==='string'&&USERNAME.test(data.username))n.username=data.username;
    }catch{/* Username lookup is optional. */}
   }
   await notifyAuthEvent(n,{...options,db:options.db??db});
  })();
  runInBackground(task);
  return {task};
 }catch{
  console.error('Pup auth notification preparation failed');
  return null;
 }
}
