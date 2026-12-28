import {PupError,ensure} from './pupIdentity.js';
import {UUID_PATTERN} from './adminPolicy.js';
const BROWSER_EVENTS=new Set(['page_view','heartbeat','session_end','logout','client_error','auth_error']);
export function safeActivityPath(value){
 const path=typeof value==='string'?value.split(/[?#]/)[0]: '/';
 return /^\/(?:play|demo|account(?:\/(?:admin(?:\/(?:users|bans|audit|gifts|rarity|activity|pupeye-web|events|alt-review|migrations|api|deploy|creator|chat|privacy))?|support(?:\/(?:users|bans|signin))?|inventory))?|register|recovery|puppies|redeem|rewards|leaderboard|chat|help|patch-notes|donate|browser-settings|auth\/discord\/callback)?\/?$/.test(path)?path:'/other';
}
// Crash diagnostics (Mark, 2026-12-28): the sanitized error message is
// stored with client_error rows so the admin log says what broke.
// URLs/query strings and credential-shaped values are stripped and the
// message is capped; it is never accepted for non-error events.
export function sanitizeErrorMessage(value){
 if(typeof value!=='string')return null;
 const clean=value.replace(/https?:\/\/\S+/g,'[link]')
  .replace(/\b(token|password|secret|authorization|bearer)\b[=:\s]+\S+/gi,'$1=[hidden]')
  .replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,300);
 return clean||null;
}
export function normalizeBrowserEvent(body){
 if(!BROWSER_EVENTS.has(body?.event))throw new PupError(400,'INVALID_ACTIVITY_EVENT');
 if(typeof body.sessionId!=='string'||!UUID_PATTERN.test(body.sessionId))throw new PupError(400,'INVALID_ACTIVITY_SESSION');
 return {sessionId:body.sessionId,event:body.event,path:safeActivityPath(body.path),
  errorCode:/^[A-Z][A-Z0-9_]{2,79}$/.test(body.errorCode||'')?body.errorCode:null,
  provider:['discord','password'].includes(body.provider)?body.provider:null,
  errorMessage:body.event==='client_error'?sanitizeErrorMessage(body.errorMessage):null};
}
export async function activityIdentity(req,db){
 const header=String(req.headers.authorization||'');
 if(!/^Bearer\s+\S+$/.test(header)||header.length>5000)return {accountUuid:null,authUserId:null};
 const {data,error}=await db.auth.getUser(header.replace(/^Bearer\s+/,''));
 if(error||!data?.user)return {accountUuid:null,authUserId:null};
 const link=ensure(await db.from('pup_web_auth_links').select('account_uuid').eq('auth_user_id',data.user.id).maybeSingle());
 return {accountUuid:link?.account_uuid||null,authUserId:link?data.user.id:null};
}
