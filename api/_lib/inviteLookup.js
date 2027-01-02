import {normalizePupFriendCode,isValidPupFriendCode} from "../../private/src/game/src/components/pupFriendCode.js";
import {isInviteUsername} from "../../private/src/lib/friendInvite.js";

// Public invite preview: friend code or Paw ID username in, display
// username out. Never select email, PIN, or other private columns.
export const INVITE_LOOKUP_MAX_LENGTH=32;
export const INVITE_LOOKUP_RATE_LIMIT=30;
export const INVITE_LOOKUP_RATE_WINDOW_MS=10*60*1000;
const USERNAME_PATTERN=/^[A-Za-z0-9_-]{3,20}$/;
const PLAYER_ID_PATTERN=/^[0-9a-f-]{36}$/i;

export function normalizeInviteLookupInput(value){
 if(typeof value!=="string")return null;
 const raw=value.trim();
 if(!raw||raw.length>INVITE_LOOKUP_MAX_LENGTH)return null;
 const code=normalizePupFriendCode(raw);
 if(isValidPupFriendCode(code))return code;
 return isInviteUsername(raw)?raw:null;
}

export function escapeUsernameIlike(username){
 return username.replace(/[%_\\]/g,"\\$&");
}

export function createInviteLookupRateLimiter(
 {limit=INVITE_LOOKUP_RATE_LIMIT,windowMs=INVITE_LOOKUP_RATE_WINDOW_MS}={}){
 const hits=new Map();
 return {
  allow(ip,now=Date.now()){
   const key=typeof ip==="string"&&ip?ip:"unknown";
   const recent=(hits.get(key)||[]).filter(at=>now-at<windowMs);
   if(recent.length>=limit){
    hits.set(key,recent);
    return false;
   }
   recent.push(now);
   hits.set(key,recent);
   if(hits.size>10000){
    for(const [other,times] of hits)
     if(!times.some(at=>now-at<windowMs))hits.delete(other);
   }
   return true;
  }
 };
}

function supabaseHeaders(key){
 const headers={apikey:key,accept:"application/json"};
 if(!String(key).startsWith("sb_secret_"))headers.Authorization="Bearer "+key;
 return headers;
}

async function queryRows(table,filters,{url,key,fetcher}){
 const endpoint=new URL("/rest/v1/"+table,url);
 for(const [name,value] of Object.entries({...filters,limit:"2"}))
  endpoint.searchParams.set(name,value);
 const response=await fetcher(endpoint,{
  headers:supabaseHeaders(key),cache:"no-store",signal:AbortSignal.timeout(1500)
 });
 if(!response.ok)return null;
 const rows=await response.json();
 return Array.isArray(rows)&&rows.length===1?rows[0]:null;
}

export async function lookupInviteFromDatabase(code,{url,key,fetcher=fetch}={}){
 const invite=normalizeInviteLookupInput(code);
 if(!invite||!url||!key)return null;
 const options={url,key,fetcher};
 try{
  if(!isValidPupFriendCode(invite)&&USERNAME_PATTERN.test(invite)){
   const byName=await queryRows("pup_accounts",{
    select:"username",username:"ilike."+escapeUsernameIlike(invite),status:"eq.active"
   },options);
   if(typeof byName?.username==="string"&&USERNAME_PATTERN.test(byName.username))
    return byName.username;
  }
  const player=await queryRows("pupeye_players",{
   select:"id",friend_code:"eq."+invite,status:"eq.active"
  },options);
  if(!player?.id||!PLAYER_ID_PATTERN.test(player.id))return null;
  const account=await queryRows("pup_accounts",{
   select:"username",player_uuid:"eq."+player.id,status:"eq.active"
  },options);
  return typeof account?.username==="string"&&USERNAME_PATTERN.test(account.username)
   ?account.username:null;
 }catch{
  return null;
 }
}

export function inviteLookupBackend(){
 const url=process.env.SUPABASE_URL;
 const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 return url&&key?{url,key}:null;
}
