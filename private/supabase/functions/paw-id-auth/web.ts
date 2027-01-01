// paw-id-auth/web.ts: the former pup-web-auth handler, verbatim
// except exports and CORS (unknown origins get no ACAO header; the
// router in index.ts 403s them before dispatch). All 24 actions
// preserved: register, discord-register, password-login,
// discord-exchange, discord-link, status, sessions-*, credential-*,
// notifications-*, referral-*, fairplay-*, and the crossPlay group
// (cloud-save-read, gameplay, account-update,
// parental-settings-update, preferences-*). Helper modules are
// copies of pup-web-auth's, kept beside this file so the dashboard
// bundle is self-contained apart from ../_shared imports.
import {createClient} from "npm:@supabase/supabase-js@2.117.1";
import {crossPlay,CrossPlayError} from "./crossPlay.ts";
import {newBetaKotlinSave} from "../_shared/beta-economy.ts";
import {createHash} from "node:crypto";
import {offerDiscordRegistration,registerDiscordWebAccount} from "./discordRegistration.ts";
import {sanitizeDiscordIdentity} from "./discordSignup.ts";
import {auditAuthResponse} from "../_shared/web-activity.ts";
import {clientIp,notifyAuthResponse,notifyAuthEvent,pupAvatarUrl,
 siteForOrigin,summarizeUserAgent} from "../_shared/auth-discord-webhook.ts";
import {DM_CHALLENGE_TTL_MS,DM_RATE_WINDOW_MS,DM_SIGNUP_TOKEN_TTL_MS,
 dmChallengeState,dmIpHash,dmRateLimitExceeded,dmStartResponse,
 dmSubjectHash,dmTokenHash,dmTokenMatches,newBrowserToken}
 from "./discordDm.ts";
import {parseJoinSource,recordJoinSource} from "./joinSource.ts";
import {isReservedName,isReservedNameChange} from "../_shared/reserved-names.js";
import {normalizeParentalSettings} from "../_shared/parental-settings.ts";
import {parseSessionChoice,persistSessionPolicy,markPublicSessionClosing,
 PUBLIC_CLOSE_GRACE_MS,SessionPolicyUnavailableError}
 from "../_shared/session-policy.ts";

// This is Puppy Clicker's own public OAuth2 application (same client ID as
// the Android DiscordSignupAuth). Do not use shared Supabase Discord OAuth.
export const PUPPY_DISCORD_CLIENT_ID = "1547982688898777118";
export const PUPPY_WEB_REDIRECT_URI =
  "https://puppy-clicker.vercel.app/auth/discord/callback";
// Preserve the Android relay callback for any already-started sessions.
// Only exact, preapproved website origins may supply browser OAuth codes.
// Paw ID is shared across games: Kitty Tap authenticates against this
// same function, so its exact production origin/callback are allowlisted
// alongside Puppy Clicker's. No wildcards or preview domains.
const ALLOWED_DISCORD_REDIRECTS = new Set([
  PUPPY_WEB_REDIRECT_URI,
  "https://kittytap.vercel.app/auth/discord/callback",
  "discord-1547982688898777118:/authorize/callback",
  "http://localhost:5173/auth/discord/callback",
  "http://127.0.0.1:4173/auth/discord/callback"
]);
export const SAFE_ORIGINS = new Set(["https://puppy-clicker.vercel.app",
  "https://kittytap.vercel.app",
  "http://127.0.0.1:4173","http://localhost:5173"]);
// Stored friend codes are shared Paw ID identity (PUP-…). Puppy Clicker
// displays them as stored; Kitty Tap displays the KITTY- form of the same
// suffix. Translate only for the Kitty Tap origin so Puppy payloads are
// unchanged.
const KITTY_ORIGIN="https://kittytap.vercel.app";
const friendCodeForOrigin=(value,origin)=>{
 if(origin!==KITTY_ORIGIN||typeof value!=="string")return value||null;
 const code=value.trim().toUpperCase();
 return code.startsWith("PUP-")?"KITTY-"+code.slice(4):value;
};
const json=(status,body,origin)=>new Response(JSON.stringify(body),{
 status,headers:{"content-type":"application/json","cache-control":"no-store",
  ...(SAFE_ORIGINS.has(origin)?{"access-control-allow-origin":origin}:{}),
  "access-control-allow-headers":"authorization,apikey,content-type,x-client-info,x-pup-session-id,x-pup-path",
  "access-control-allow-methods":"POST,OPTIONS",
  "vary":"Origin"}
});
class PublicError extends Error{
 constructor(status,code){super(code);this.status=status;this.code=code;}
}
function required(value,pattern,code){
 if(typeof value!=="string"||!pattern.test(value))throw new PublicError(400,code);
 return value;
}

// Site direct line to the Paw ID Discord bot (fastest path): this Edge
// Function is the only caller; browsers never see PAW_BOT_API_SECRET or
// supply a Discord ID — it comes from the signed-in account's link.
async function callPawBot(path,init={}){
 const base=(Deno.env.get("PAW_BOT_API_URL")||"").replace(/\/$/,"");
 const secret=Deno.env.get("PAW_BOT_API_SECRET")||"";
 if(!base.startsWith("https://")||!secret)
  throw new PublicError(503,"PAW_BOT_NOT_CONFIGURED");
 let response;
 try{
  response=await fetch(base+path,{
   ...init,
   headers:{"x-paw-secret":secret,"content-type":"application/json",
    ...(init.headers||{})},
   signal:AbortSignal.timeout(10000)
  });
 }catch{throw new PublicError(503,"PAW_BOT_UNAVAILABLE");}
 const data=await response.json().catch(()=>null);
 if(!response.ok||!data?.ok){
  const code=typeof data?.code==="string"?data.code:"PAW_BOT_UNAVAILABLE";
  throw new PublicError(response.status===429?429:503,code);
 }
 return data;
}

const url=Deno.env.get("SUPABASE_URL");
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const publicKey=Deno.env.get("SUPABASE_ANON_KEY") ||
  Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}")).find(v=>typeof v==="string");
if(!url||!key||!publicKey)throw Error("Puppy Clicker Auth server configuration missing");
export const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const auth=createClient(url,publicKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});

// Banned users may authenticate to view a restricted standing notice;
// all gameplay and account mutations still fail closed on the server.
async function accountAllowed(account,allowSanctioned=false){
 // Protected official accounts (@system) can never sign in or act.
 // Sign-in/status callers get the indistinguishable invalid-sign-in
 // error; signed-in mutation paths get the explicit protected code.
 if(account?.is_protected===true)
  throw new PublicError(allowSanctioned?401:403,
   allowSanctioned?"PUP_SIGNIN_INVALID":"SYSTEM_ACCOUNT_PROTECTED");
 if(!account || !["active","blocked","review"].includes(account.status))
  throw new PublicError(403,"PUP_ACCOUNT_NOT_AVAILABLE");
 if(Number(account.terms_version)<1||Number(account.privacy_version)<1
   ||!account.terms_accepted_at||!account.privacy_accepted_at)
  throw new PublicError(403,"PUP_ACCOUNT_LEGAL_REQUIRED");
 const playerId=required(account.player_uuid,/^[0-9a-f-]{36}$/i,"PUP_ID_INVALID");
 const predicates=["player_uuid.eq."+playerId];
 if(account.discord_user_id)predicates.push("discord_user_id.eq."+
   required(account.discord_user_id,/^\d{15,22}$/,"DISCORD_ID_INVALID"));
 const {data:targets,error:te}=await admin.from("pupeye_ban_targets")
  .select("ban_uuid").or(predicates.join(","));
 if(te)throw new PublicError(503,"PUP_ENFORCEMENT_UNAVAILABLE");
 const ids=[...new Set((targets||[]).map(t=>t.ban_uuid).filter(Boolean))];
 let active=[];
 if(ids.length){
  const {data:bans,error:be}=await admin.from("pupeye_global_bans")
   .select("id,public_ban_id,kind,public_reason,issued_at,status,expires_at,revoked_at")
   .in("id",ids).eq("status","active");
  if(be)throw new PublicError(503,"PUP_ENFORCEMENT_UNAVAILABLE");
  active=(bans||[]).filter(b=>!b.revoked_at&&(!b.expires_at||Date.parse(b.expires_at)>Date.now()));
 }
 if(account.status!=="blocked"&&!active.length){
  // Under-review accounts are a distinct standing, not "unavailable":
  // sanctioned-tolerant callers (login, status) get the review state so the
  // client can show the review notice; everything else fails closed.
  if(account.status==="review"){
   if(!allowSanctioned)throw new PublicError(403,"PUP_ACCOUNT_REVIEW_REQUIRED");
   return {review:true,
    reason:"PupEye requires Support review before Puppy Clicker can continue.",
    since:account.updated_at||null};
  }
  return null;
 }
 // Match the PupEye path (selectEffectiveBan): a permanent ban outranks a
 // temporary one; within a kind, the most recently issued wins.
 const ban=active.sort((a,b)=>{
  const ap=a.kind==="permanent"||!a.expires_at?0:1;
  const bp=b.kind==="permanent"||!b.expires_at?0:1;
  return ap-bp||Date.parse(b.issued_at||0)-Date.parse(a.issued_at||0);
 })[0];
 if(!allowSanctioned)throw new PublicError(403,"PUP_ACCOUNT_BLOCKED");
 return {
  id:ban?.public_ban_id||null,
  kind:ban?.kind||(ban?.expires_at?"temporary":"permanent"),
  reason:ban?.public_reason||"Your Paw ID has been restricted.",
  issuedAt:ban?.issued_at||null,
  expiresAt:ban?.expires_at||null,
  permanent:!ban?.expires_at
 };
}
async function accountForDiscord(discordId){
 const {data,error}=await admin.from("pup_accounts").select(
   "id,player_uuid,active_installation_uuid,discord_user_id,username,display_name,status,terms_version,privacy_version,terms_accepted_at,privacy_accepted_at,updated_at,is_protected"
 ).eq("discord_user_id",discordId).maybeSingle();
 if(error)throw new PublicError(503,"PUP_ACCOUNT_LOOKUP_FAILED");
 if(!data)throw new PublicError(403,"PUP_ACCOUNT_LINK_REQUIRED");
 data.sanction=await accountAllowed(data,true);
 return data;
}
async function accountForCredentials(login,detail){
 const {data,error}=await admin.from("pup_accounts").select(
  "id,player_uuid,active_installation_uuid,discord_user_id,username,display_name,status,terms_version,privacy_version,terms_accepted_at,privacy_accepted_at,updated_at,is_protected"
 ).ilike("username",login).maybeSingle();
 if(error)throw new PublicError(503,"PUP_ACCOUNT_LOOKUP_FAILED");
 if(!data){if(detail)detail.signinDetail="no_such_account";throw new PublicError(401,"PUP_SIGNIN_INVALID");}
 data.sanction=await accountAllowed(data,true);
 return data;
}
async function linkedAuthUser(account){
 const [{data:existing,error:ee},{data:credential,error:ce}]=await Promise.all([
  admin.from("pup_web_auth_links").select("auth_user_id,discord_user_id")
   .eq("account_uuid",account.id).maybeSingle(),
  admin.from("pup_credential_links").select("auth_user_id,email")
   .eq("account_uuid",account.id).maybeSingle()
 ]);
 if(ee||ce)throw new PublicError(503,"PUP_ACCOUNT_LOOKUP_FAILED");
 if(existing&&credential&&existing.auth_user_id!==credential.auth_user_id)
  throw new PublicError(409,"PUP_ACCOUNT_AUTH_LINK_CONFLICT");
 if(existing&&existing.discord_user_id&&account.discord_user_id
    &&existing.discord_user_id!==account.discord_user_id)
  throw new PublicError(409,"PUP_ACCOUNT_IDENTITY_CONFLICT");
 if(existing)return existing.auth_user_id;
 let targetId=credential?.auth_user_id||null;
 let created=false;
 let email=credential?.email||null;
 if(!targetId){
  email="pup-web-"+crypto.randomUUID()+"@accounts.puppyclicker.invalid";
  const {data:newUser,error:createError}=await admin.auth.admin.createUser({
   email,email_confirm:true,app_metadata:{puppy_clicker_web:true}
  });
  if(createError||!newUser?.user)throw new PublicError(503,"PUP_WEB_ACCOUNT_SETUP_FAILED");
  targetId=newUser.user.id;created=true;
 }
 const {error:linkError}=await admin.from("pup_web_auth_links").insert({
  account_uuid:account.id,auth_user_id:targetId,discord_user_id:account.discord_user_id||null
 });
 if(linkError){
  if(created)await admin.auth.admin.deleteUser(targetId).catch(()=>{});
  throw new PublicError(409,"PUP_WEB_AUTH_LINK_CONFLICT");
 }
 return targetId;
}
// PupEye Web: verified-account rate limiting for server-authoritative actions.
// Browser telemetry is never treated as Android Keystore/device attestation.
async function enforceWebPupEye(account,action){
 const {data,error}=await admin.rpc('pupeye_web_gate',{
  p_account_uuid:account.id,p_action:action
 });
 if(error)throw new PublicError(503,'PUPEYE_WEB_ENFORCEMENT_UNAVAILABLE');
 if(data!==true)throw new PublicError(429,'PUPEYE_WEB_RATE_LIMIT');
}
// IP bans stop a banned player minting a fresh account, signing in to an
// existing alt, or playing from the banned address. Uses the same clientIp
// derivation the auth webhook records, so the ban matches the address staff
// saw. Fail closed if the ban list cannot be read.
async function assertIpAllowed(req){
 const ip=clientIp(req);
 if(!ip)return;
 const {data,error}=await admin.from("pup_web_ip_bans")
  .select("id").eq("ip_address",ip).is("revoked_at",null)
  .or("expires_at.is.null,expires_at.gt."+new Date().toISOString()).limit(1);
 if(error)throw new PublicError(503,"PUPEYE_WEB_ENFORCEMENT_UNAVAILABLE");
 if(data?.length)throw new PublicError(403,"PUPEYE_WEB_IP_BANNED");
}
async function currentSession(req,allowSanctioned=false){
 const bearer=req.headers.get("Authorization")||"";
 if(!/^Bearer\s+\S+$/.test(bearer))throw new PublicError(401,"PUP_AUTH_REQUIRED");
 const token=bearer.replace(/^Bearer\s+/,"");
 const {data,error}=await auth.auth.getUser(token);
 if(error||!data?.user)throw new PublicError(401,"PUP_AUTH_REQUIRED");
 const {data:link,error:le}=await admin.from("pup_web_auth_links")
  .select("account_uuid").eq("auth_user_id",data.user.id).maybeSingle();
 if(le)throw new PublicError(503,"PUP_ACCOUNT_LOOKUP_FAILED");
 if(!link)throw new PublicError(403,"PUP_ACCOUNT_SESSION_REQUIRED");
 const {data:account,error:ae}=await admin.from("pup_accounts").select(
  "id,player_uuid,active_installation_uuid,discord_user_id,username,display_name,contact_email,status,terms_version,privacy_version,terms_accepted_at,privacy_accepted_at,origin_platform,updated_at,parental_settings,parental_pin,is_protected,discord_dm_verified_at,discord_dm_verified_method,discord_dm_verified_discord_user_id"
 ).eq("id",link.account_uuid).maybeSingle();
 if(ae)throw new PublicError(503,"PUP_ACCOUNT_LOOKUP_FAILED");
 const sanction=await accountAllowed(account,allowSanctioned);
 // Status reads (allowSanctioned) stay available so a banned player can
 // still see their standing notice; every other signed-in action is
 // blocked from an IP-banned address.
 if(!allowSanctioned)await assertIpAllowed(req);
 // User-chosen session duration: an expired chosen window (or a public
 // session whose tab closed past the reload grace) ends the sign-in,
 // even though the underlying Auth refresh token would still work.
 const policy=await currentSessionPolicy(account.id);
 if(policy){
  const sid=browserSessionId(req);
  const now=Date.now();
  const closePending=policy.session_close_pending_at
   ?Date.parse(policy.session_close_pending_at):0;
  if(closePending&&sid&&sid===policy.browser_session_id){
   // Same tab came back (reload): cancel the pending public close.
   const {error:clearError}=await admin.from("pup_web_sessions")
    .update({session_close_pending_at:null}).eq("id",policy.id);
   if(clearError)console.error("Pup public close cancel unavailable");
   else policy.session_close_pending_at=null;
  }
  const expired=Date.parse(policy.session_expires_at)<=now
   ||(closePending&&now-closePending>PUBLIC_CLOSE_GRACE_MS);
  if(expired){
   const {error:endError}=await admin.from("pup_web_sessions")
    .update({ended_at:new Date().toISOString()}).eq("id",policy.id);
   if(endError)console.error("Pup expired session end unavailable");
   await revokeAuthSessions(token,"global");
   throw new PublicError(401,"PUP_AUTH_REQUIRED");
  }
 }
 return {account,user:data.user,sanction,token,sessionPolicy:policy?{
  public:policy.session_public===true,
  days:policy.session_duration_days,
  expiresAt:policy.session_expires_at
 }:null};
}

// --- One session per account ---------------------------------------------
// A Paw ID has exactly one sign-in at a time. The database trigger
// pup_one_session_per_user (migration 20261203160000) enforces this for
// Supabase Auth sessions on every login path; the helpers below handle the
// website presence rows (pup_web_sessions) and best-effort Auth revocation
// for the flows that run through this function. Revocation is bookkeeping:
// a failure here must never fail the login or change that triggered it.
function browserSessionId(req){
 const sid=req.headers.get("x-pup-session-id")||"";
 return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sid)?sid:null;
}
// --- User-chosen session duration ---------------------------------------
// At sign-in the player picks how long this web session may last:
// "public" (library/shared computer: token only in sessionStorage on the
// client, 4-hour server cap, revoked shortly after the tab closes),
// 1, 7, 30 or 365 days. The choice + absolute expiry live on the
// pup_web_sessions presence row and are enforced in currentSession() on
// every signed-in action. Rows without an expiry (sessions from before
// this shipped) keep the old behavior until the next sign-in or until
// the player changes the setting in Account > Sessions.
// Record the chosen policy on this browser's policy row (see
// _shared/session-policy.ts for why it is a separate row from the
// activity presence rows). Sign-in paths stay best-effort: a persistence
// failure must not fail the sign-in itself, and the dedicated confirm
// call (sessions-duration, required=true) right after sign-in surfaces
// it honestly with retry/continue/sign-out instead of updated:true.
async function applySessionPolicy(req,accountId,authUserId,choice,required=false){
 const sid=browserSessionId(req);
 if(!sid||!choice){
  if(required)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
  return null;
 }
 try{
  return await persistSessionPolicy(admin,{
   browserSessionId:sid,accountId,authUserId:authUserId||null,
   userAgent:req.headers.get("user-agent")||"",
   ipAddress:clientIp(req),
   path:req.headers.get("x-pup-path")||"/account",
   choice
  });
 }catch(e){
  console.error("Pup session policy unavailable");
  if(required)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
  return null;
 }
}
async function currentSessionPolicy(accountId){
 const {data,error}=await admin.from("pup_web_sessions")
  .select("id,browser_session_id,session_public,session_duration_days,session_expires_at,session_close_pending_at")
  .eq("account_uuid",accountId).is("ended_at",null)
  .not("session_expires_at","is",null)
  .order("last_seen_at",{ascending:false}).limit(1).maybeSingle();
 if(error)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
 return data||null;
}
async function endOtherWebSessions(accountId,keepSid){
 try{
  let query=admin.from("pup_web_sessions")
   .update({ended_at:new Date().toISOString()})
   .eq("account_uuid",accountId).is("ended_at",null);
  if(keepSid)query=query.neq("browser_session_id",keepSid);
  const {error}=await query;
  if(error){console.error("Pup web session cleanup unavailable");return false;}
  return true;
 }catch{console.error("Pup web session cleanup unavailable");return false;}
}
async function revokeAuthSessions(token,scope){
 if(!token)return false;
 try{
  const {error}=await admin.auth.admin.signOut(token,scope);
  if(error){console.error("Pup auth session revocation unavailable");return false;}
  return true;
 }catch{console.error("Pup auth session revocation unavailable");return false;}
}
// When account details change, every other session is cleared: the session
// making the change stays signed in, all others must sign in again.
async function clearSessionsOnChange(req,account,token){
 await endOtherWebSessions(account.id,browserSessionId(req));
 await revokeAuthSessions(token,"others");
}


// --- Discord DM sign-in / create-account verification --------------------
// Unauthenticated actions discord-dm-signin-start/status and
// discord-dm-signup-start/status. The browser asks for a DM; the Paw
// ID bot DMs the linked Discord account a "Yes, this is me" confirm
// card (bot API via callPawBot, secret stays server-side); the
// browser polls status bound to a one-time browser token whose hash
// only is stored (paw_id_dm_signin_challenges, migration
// 20261231180000). Pure shape/token/rate-limit helpers: discordDm.ts.
//
// Anti-enumeration: start ALWAYS returns the same generic 200 shape
// {verificationId,browserToken,expiresAt,message}. No such account,
// no Discord link, protected account, DM undeliverable, and (for
// signup) Discord ID already linked all produce a decoy row that
// simply expires; nobody is DM'd and status stays "pending" until
// expiry, then the same generic "expired" as every other failure
// (unknown id, wrong browser token, replay). verificationId is our
// challenge UUID for real and decoy rows alike; the bot's own
// verification id never leaves the server.
//
// Confirming in Discord proves control of the Discord account; the
// browser token proves this browser started the flow. Both are
// required, the challenge is claimed atomically (single-use) before
// any session/token is minted, and sign-in then runs the exact same
// gates and magiclink mint as password/Discord/passkey sign-in.
const DM_TABLE="paw_id_dm_signin_challenges";
const DM_ACCOUNT_COLUMNS=
 "id,player_uuid,active_installation_uuid,discord_user_id,username,display_name,status,terms_version,privacy_version,terms_accepted_at,privacy_accepted_at,updated_at,is_protected";
// ilike treats _ as a wildcard; usernames may contain it literally.
const escapeIlike=value=>value.replace(/[\\%_]/g,"\\$&");
async function dmRateLimit(req,purpose,subject){
 const ipHash=dmIpHash(clientIp(req));
 const subjectHash=dmSubjectHash(purpose,subject);
 const since=new Date(Date.now()-DM_RATE_WINDOW_MS).toISOString();
 const [ipRes,subjectRes]=await Promise.all([
  admin.from(DM_TABLE).select("id",{count:"exact",head:true})
   .eq("ip_hash",ipHash).gte("created_at",since),
  admin.from(DM_TABLE).select("id",{count:"exact",head:true})
   .eq("purpose",purpose).eq("subject_hash",subjectHash)
   .gte("created_at",since)
 ]);
 if(ipRes.error||subjectRes.error)
  throw new PublicError(503,"PAW_BOT_UNAVAILABLE");
 // 5 starts/10min per IP, 3/10min per username or Discord ID,
 // decoys included. Generic code the client already maps.
 if(dmRateLimitExceeded({ipCount:ipRes.count,subjectCount:subjectRes.count}))
  throw new PublicError(429,"VERIFY_RATE_LIMITED");
 return {ipHash,subjectHash};
}
async function startBotDm(discordId,purposes){
 for(const purpose of purposes){
  try{
   const data=await callPawBot("/v1/dm-verify/start",{method:"POST",
    body:JSON.stringify({discord_id:discordId,purpose})});
   return Number.isSafeInteger(data.verification_id)
    ?data.verification_id:null;
  }catch(e){
   // Bot builds before the sign-in/signup purposes only allow
   // website/support/recovery/link; fall through to the legacy
   // purpose so this works today and picks up the specific DM copy
   // once the bot allowlists the new purposes. Any other failure
   // (DMs closed, bot down) is a silent decoy-shaped pending row:
   // surfacing it would tell a prober the account/ID is real.
   if(e?.code==="PURPOSE_INVALID")continue;
   return null;
  }
 }
 return null;
}
async function createDmChallenge({purpose,accountUuid,discordId,
 botVerificationId,ipHash,subjectHash,origin}){
 const browserToken=newBrowserToken();
 const expiresAt=new Date(Date.now()+DM_CHALLENGE_TTL_MS).toISOString();
 // Opportunistic cleanup keeps the table tiny without pg_cron. The
 // 2h horizon is past every challenge (10m) and signup token (+10m)
 // lifetime and past the rate-limit window.
 await admin.from(DM_TABLE).delete()
  .lt("created_at",new Date(Date.now()-2*60*60*1000).toISOString());
 const {data,error}=await admin.from(DM_TABLE).insert({
  purpose,account_uuid:accountUuid||null,
  discord_user_id:discordId||null,
  bot_verification_id:botVerificationId||null,
  browser_token_hash:dmTokenHash(browserToken),
  ip_hash:ipHash,subject_hash:subjectHash,origin,expires_at:expiresAt
 }).select("id").single();
 if(error||!data)throw new PublicError(503,"PAW_BOT_UNAVAILABLE");
 return dmStartResponse({purpose,verificationId:data.id,
  browserToken,expiresAt});
}
async function loadDmChallenge(body,purpose){
 const id=body.verificationId;
 if(typeof id!=="string"||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))
  return null;
 const {data,error}=await admin.from(DM_TABLE).select("*")
  .eq("id",id).eq("purpose",purpose).maybeSingle();
 if(error||!data)return null;
 // Bound to the browser that started the flow, constant-time hash
 // compare; a mismatch is indistinguishable from an unknown id.
 if(!dmTokenMatches(body.browserToken,data.browser_token_hash))
  return null;
 return data;
}
async function botDmConfirmed(row){
 if(!row.bot_verification_id||!row.discord_user_id)return false;
 try{
  const data=await callPawBot("/v1/dm-verify/status?id="+
   encodeURIComponent(row.bot_verification_id),{method:"GET"});
  return data.status==="confirmed"&&
   String(data.discord_id)===String(row.discord_user_id);
 }catch{return false;}
}
// Single-use: the UPDATE only matches an unused, unexpired row, so
// concurrent/replayed status calls can never mint twice.
async function claimDmChallenge(row){
 const {data,error}=await admin.from(DM_TABLE)
  .update({used_at:new Date().toISOString()})
  .eq("id",row.id).is("used_at",null)
  .gt("expires_at",new Date().toISOString())
  .select("id").maybeSingle();
 return !error&&!!data;
}
// Persist the DM verification on the account so Account/Security
// shows "Verified via Discord DM" + date across sessions and both
// sites (migration 20261231190000). Guarded on the still-linked
// Discord ID; best-effort for sign-in/signup (never fail those),
// the account-verify status path reports the persisted timestamp.
async function recordDiscordDmVerified(accountId,discordId,method,verifiedAt){
 const at=typeof verifiedAt==="string"&&Number.isFinite(Date.parse(verifiedAt))
  ?new Date(verifiedAt).toISOString():new Date().toISOString();
 const {data,error}=await admin.from("pup_accounts").update({
  discord_dm_verified_at:at,
  discord_dm_verified_method:method,
  discord_dm_verified_discord_user_id:String(discordId)
 }).eq("id",accountId).eq("discord_user_id",String(discordId))
  .select("discord_dm_verified_at").maybeSingle();
 if(error||!data){
  console.error("discord dm verified persist failed method="+method);
  return null;
 }
 return data.discord_dm_verified_at||at;
}
// #auth-log via the ONE shared notify module, Method "Discord DM".
// Only confirmed-flow outcomes notify (success, and failures after a
// real account's Discord user confirmed); start probes, decoys,
// wrong tokens and expiries are an unauthenticated spam surface and
// stay silent. Best-effort background, never delays sign-in.
function scheduleDmAuthNotify({req,origin,status,reason=null,
 accountUuid=null,username=null}){
 const n={
  event:"login",status,username:username||null,provider:"discord_dm",
  site:siteForOrigin(origin),ip:clientIp(req),
  timestamp:new Date().toISOString(),
  reason:status==="failure"?(reason||"DISCORD_DM_SIGNIN_FAILED"):null,
  serverError:status==="failure"&&
   /UNAVAILABLE|FAILED/.test(reason||"DISCORD_DM_SIGNIN_FAILED"),
  device:summarizeUserAgent(req.headers.get("user-agent")),
  sessionId:(()=>{const sid=browserSessionId(req);
   return sid?sid.slice(0,8):null;})()
 };
 const task=(async()=>{
  try{
   if(accountUuid)try{
    const {data}=await admin.from("pup_accounts").select(
     "username,display_name,discord_user_id,status,origin_platform,player_uuid,created_at,profile_avatar_url,profile_avatar_path,updated_at"
    ).eq("id",accountUuid).maybeSingle();
    if(data){
     if(!n.username&&typeof data.username==="string")
      n.username=data.username;
     n.displayName=data.display_name;
     n.discordUserId=/^\d{5,25}$/.test(data.discord_user_id||"")
      ?data.discord_user_id:null;
     n.accountStatus=data.status;
     n.platform=data.origin_platform;
     n.accountId=typeof data.player_uuid==="string"&&data.player_uuid
      ?data.player_uuid:null;
     n.accountCreatedAt=typeof data.created_at==="string"
      ?data.created_at.slice(0,10):null;
     n.avatarUrl=pupAvatarUrl(admin,data);
    }
   }catch{/* Enrichment is optional; post the basic embed anyway. */}
   console.log("auth-log notify: scheduled site="+n.site.id+
    " method=discord_dm status="+status);
   await notifyAuthEvent(n,{db:admin});
   console.log("auth-log notify: done site="+n.site.id+
    " method=discord_dm status="+status);
  }catch(e){
   console.error("auth-log notify: discord_dm background task failed: "+
    (e instanceof Error?e.message:String(e)));
  }
 })();
 try{
  const runtime=globalThis.EdgeRuntime;
  if(typeof runtime?.waitUntil==="function")runtime.waitUntil(task);
  else console.error("auth-log notify: EdgeRuntime.waitUntil unavailable, task may be dropped");
 }catch{/* Background task still runs; it never throws. */}
 return task;
}
async function discordDmSigninStart(req,body,origin){
 const username=typeof body.username==="string"?body.username.trim():"";
 if(!username||username.length>64)
  throw new PublicError(400,"PUP_REQUEST_INVALID");
 const {ipHash,subjectHash}=await dmRateLimit(req,"signin",username);
 let account=null;
 if(/^[A-Za-z0-9_-]{3,20}$/.test(username)){
  const {data,error}=await admin.from("pup_accounts")
   .select(DM_ACCOUNT_COLUMNS)
   .ilike("username",escapeIlike(username)).maybeSingle();
  if(!error&&data&&/^\d{15,22}$/.test(data.discord_user_id||"")){
   // Same sanctioned-tolerant gate as other sign-ins (banned/review
   // accounts may sign in to see their standing); protected,
   // unavailable or legal-incomplete accounts get a decoy, exactly
   // like a nonexistent username.
   try{data.sanction=await accountAllowed(data,true);account=data;}
   catch{account=null;}
  }
 }
 const botVerificationId=account
  ?await startBotDm(account.discord_user_id,
    ["website-signin","website"])
  :null;
 return json(200,await createDmChallenge({purpose:"signin",
  accountUuid:account?.id||null,
  discordId:account?account.discord_user_id:null,
  botVerificationId,ipHash,subjectHash,origin}),origin);
}
async function discordDmSigninStatus(req,body,origin,auditContext){
 const expired=()=>json(200,{status:"expired"},origin);
 const row=await loadDmChallenge(body,"signin");
 if(!row||dmChallengeState(row)!=="pending")return expired();
 if(!await botDmConfirmed(row))
  return json(200,{status:"pending",expiresAt:row.expires_at},origin);
 // The linked Discord user confirmed AND this browser holds the
 // token. Claim before minting so a replay can never get a second
 // token_hash, even if minting then fails (user just restarts).
 if(!await claimDmChallenge(row))return expired();
 const fail=reason=>{
  scheduleDmAuthNotify({req,origin,status:"failure",reason,
   accountUuid:row.account_uuid});
  return expired();
 };
 const {data:account,error:ae}=await admin.from("pup_accounts")
  .select(DM_ACCOUNT_COLUMNS).eq("id",row.account_uuid).maybeSingle();
 // The link must still point at the Discord account that confirmed.
 if(ae||!account||account.discord_user_id!==row.discord_user_id)
  return fail("DISCORD_DM_SIGNIN_FAILED");
 try{
  account.sanction=await accountAllowed(account,true);
  if(!account.sanction)await assertIpAllowed(req);
 }catch(e){
  return fail(e instanceof PublicError?e.code:"DISCORD_DM_SIGNIN_FAILED");
 }
 let authId,hashed;
 try{
  // Identical session mint to passkey auth-verify / Discord OAuth:
  // linked Auth user -> magiclink token_hash for verifyOtp.
  authId=await linkedAuthUser(account);
  const {data:user,error:ue}=await admin.auth.admin.getUserById(authId);
  if(ue||!user?.user?.email)
   throw new PublicError(503,"PUP_WEB_ACCOUNT_SETUP_FAILED");
  const {data:link,error:ge}=await admin.auth.admin.generateLink({
   type:"magiclink",email:user.user.email});
  hashed=link?.properties?.hashed_token;
  if(ge||typeof hashed!=="string"||!hashed)
   throw new PublicError(503,"PUP_WEB_SESSION_UNAVAILABLE");
 }catch(e){
  return fail(e instanceof PublicError?e.code:"PUP_WEB_SESSION_UNAVAILABLE");
 }
 // One session per Paw ID: end older website sessions except this
 // browser's; the Auth trigger removes older Auth sessions on
 // verifyOtp, same as passkey/Discord sign-in.
 await endOtherWebSessions(account.id,browserSessionId(req));
 const session=await applySessionPolicy(req,account.id,authId,
  parseSessionChoice(body.sessionChoice)||{public:false,days:30});
 if(auditContext){
  auditContext.accountUuid=account.id;auditContext.authUserId=authId;
 }
 const discordDmVerifiedAt=await recordDiscordDmVerified(
  account.id,account.discord_user_id,"signin");
 scheduleDmAuthNotify({req,origin,status:"success",
  accountUuid:account.id,username:account.username});
 return json(200,{status:"confirmed",token_hash:hashed,
  otp_type:"magiclink",session,
  discordDmVerifiedAt:discordDmVerifiedAt||new Date().toISOString()},origin);
}
async function discordDmSignupStart(req,body,origin){
 // The bot can only DM by Discord user ID; a username cannot be
 // resolved reliably, so create-account verification takes the ID
 // (the client explains Developer Mode > Copy User ID) and stays
 // optional: normal username/password signup is unchanged.
 const discordId=typeof body.discordId==="string"
  ?body.discordId.trim():"";
 if(!/^\d{15,22}$/.test(discordId))
  throw new PublicError(400,"DISCORD_ID_INVALID");
 const {ipHash,subjectHash}=await dmRateLimit(req,"signup",discordId);
 const [{data:linkedAccount},{data:linkedPlayer}]=await Promise.all([
  admin.from("pup_accounts").select("id")
   .eq("discord_user_id",discordId).maybeSingle(),
  admin.from("pupeye_players").select("id")
   .eq("discord_user_id",discordId).maybeSingle()
 ]);
 // Already linked to a Paw ID: decoy (no DM, no oracle); linking at
 // register would be refused anyway.
 const alreadyLinked=!!linkedAccount||!!linkedPlayer;
 const botVerificationId=alreadyLinked?null
  :await startBotDm(discordId,["website-signup","link"]);
 return json(200,await createDmChallenge({purpose:"signup",
  accountUuid:null,discordId:alreadyLinked?null:discordId,
  botVerificationId,ipHash,subjectHash,origin}),origin);
}
async function discordDmSignupStatus(req,body,origin){
 const expired=()=>json(200,{status:"expired"},origin);
 const row=await loadDmChallenge(body,"signup");
 if(!row||dmChallengeState(row)!=="pending")return expired();
 if(!await botDmConfirmed(row))
  return json(200,{status:"pending",expiresAt:row.expires_at},origin);
 if(!await claimDmChallenge(row))return expired();
 // One-time signup token (hash only stored, 10 minutes) that the
 // register action redeems to link this Discord ID. Returned once;
 // a replayed status call is the generic "expired".
 const discordDmToken=newBrowserToken();
 const expiresAt=new Date(Date.now()+DM_SIGNUP_TOKEN_TTL_MS).toISOString();
 const {error}=await admin.from(DM_TABLE).update({
  signup_token_hash:dmTokenHash(discordDmToken),
  signup_token_expires_at:expiresAt
 }).eq("id",row.id);
 if(error)return expired();
 return json(200,{status:"confirmed",discordDmToken,expiresAt,
  discordDmVerifiedAt:new Date().toISOString()},origin);
}
// Validate an optional register discordDmToken BEFORE the account is
// created, so a bad/expired/used token fails loudly instead of
// silently registering without the link the player verified for.
async function validateDiscordDmSignupToken(token){
 if(typeof token!=="string"||!token||token.length>200)
  throw new PublicError(400,"DISCORD_DM_TOKEN_INVALID");
 const {data:challenge,error}=await admin.from(DM_TABLE)
  .select("discord_user_id,signup_token_expires_at,signup_token_used_at")
  .eq("purpose","signup")
  .eq("signup_token_hash",dmTokenHash(token)).maybeSingle();
 if(error)throw new PublicError(503,"PAW_BOT_UNAVAILABLE");
 if(!challenge||!challenge.discord_user_id||
    challenge.signup_token_used_at||
    !(Date.parse(challenge.signup_token_expires_at)>Date.now()))
  throw new PublicError(400,"DISCORD_DM_TOKEN_INVALID");
 const [{data:linkedAccount},{data:linkedPlayer}]=await Promise.all([
  admin.from("pup_accounts").select("id")
   .eq("discord_user_id",challenge.discord_user_id).maybeSingle(),
  admin.from("pupeye_players").select("id")
   .eq("discord_user_id",challenge.discord_user_id).maybeSingle()
 ]);
 if(linkedAccount||linkedPlayer)
  throw new PublicError(409,"PUP_DISCORD_ALREADY_LINKED");
 return challenge.discord_user_id;
}
// Redeem the token against the just-created account. The claim is
// atomic (single-use); the three identity rows register created
// (pup_accounts, pup_web_auth_links, pupeye_players) are pointed at
// the verified Discord ID only while still unlinked, with rollback
// on any failure. pup_accounts' unique discord_user_id is the final
// guard against linking an ID another account holds. Unlike the
// OAuth link RPC this writes no Discord username/avatar (DM confirm
// proves control of the ID but yields no profile); those fill in on
// the next Discord OAuth sign-in, which syncs the profile.
// Registration itself never fails here: the account exists either
// way and the response reports discordLinked honestly.
async function redeemDiscordDmSignupToken(token,accountId){
 const {data:claimed,error:claimError}=await admin.from(DM_TABLE)
  .update({signup_token_used_at:new Date().toISOString()})
  .eq("purpose","signup")
  .eq("signup_token_hash",dmTokenHash(token))
  .is("signup_token_used_at",null)
  .gt("signup_token_expires_at",new Date().toISOString())
  .select("discord_user_id").maybeSingle();
 if(claimError||!claimed?.discord_user_id||!accountId)return false;
 const discordId=claimed.discord_user_id;
 const {data:account}=await admin.from("pup_accounts")
  .select("id,player_uuid,discord_user_id")
  .eq("id",accountId).maybeSingle();
 if(!account||account.discord_user_id)return false;
 const steps=[
  ["pup_accounts","id",account.id],
  ["pup_web_auth_links","account_uuid",account.id],
  ["pupeye_players","id",account.player_uuid]
 ];
 const done=[];
 for(const [table,column,value] of steps){
  const {data,error}=await admin.from(table)
   .update({discord_user_id:discordId})
   .eq(column,value).is("discord_user_id",null)
   .select(column).maybeSingle();
  if(error||!data){
   for(const [t,c,v] of done)
    await admin.from(t).update({discord_user_id:null})
     .eq(c,v).eq("discord_user_id",discordId);
   return false;
  }
  done.push([table,column,value]);
 }
 await recordDiscordDmVerified(account.id,discordId,"signup");
 return true;
}

// Web signup is for NEW identities only: never claim Android installations.
async function registerWebAccount(req,body,origin){
 await assertIpAllowed(req);
 const username=required(body.username,/^[A-Za-z0-9_-]{3,20}$/,"PUP_USERNAME_INVALID");
 if(isReservedName(username))throw new PublicError(409,"PUP_USERNAME_TAKEN");
 const password=required(body.password,/^[\s\S]{8,128}$/,"PUP_PASSWORD_INVALID");
 if(body.termsAccepted!==true||body.privacyAccepted!==true)
  throw new PublicError(400,"PUP_LEGAL_ACCEPTANCE_REQUIRED");
 const contactEmail=body.contactEmail==null?"":typeof body.contactEmail==="string"?
  body.contactEmail.trim().toLowerCase():null;
 if(contactEmail===null||contactEmail.length>254||
    (contactEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)))
  throw new PublicError(400,"PUP_CONTACT_EMAIL_INVALID");
 const joinSource=parseJoinSource(body,PublicError);
 // Optional Discord DM verification (discord-dm-signup-*): only a
 // confirmed, unused, unexpired token links Discord at creation.
 const discordDmToken=body.discordDmToken==null
  ?null:body.discordDmToken;
 if(discordDmToken!==null)
  await validateDiscordDmSignupToken(discordDmToken);
 const network=req.headers.get("cf-connecting-ip")||
  req.headers.get("x-real-ip")||
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown";
 const ipHash=createHash("sha256").update("pup-web-signup:"+network).digest("hex");
 const {data:admitted,error:budgetError}=await admin.rpc("consume_pup_web_signup_budget",
  {p_ip_hash:ipHash});
 if(budgetError)throw new PublicError(503,"PUP_SIGNUP_LIMIT_UNAVAILABLE");
 if(admitted!==true)throw new PublicError(429,"PUP_SIGNUP_RATE_LIMIT");
 const internalEmail="pup-web-"+crypto.randomUUID()+"@accounts.puppyclicker.invalid";
 const {data:created,error:creationError}=await admin.auth.admin.createUser({
  email:internalEmail,email_confirm:true,password,
  app_metadata:{puppy_clicker_web:true}
 });
 if(creationError){
  // Give a useful public validation error, never raw Supabase Auth diagnostics.
  if(creationError.code==="weak_password"||
     (creationError.status===422&&/password/i.test(creationError.message||"")))
   throw new PublicError(422,"PUP_PASSWORD_COMPLEXITY_REQUIRED");
  throw new PublicError(503,"PUP_SIGNUP_UNAVAILABLE");
 }
 if(!created?.user)throw new PublicError(503,"PUP_SIGNUP_UNAVAILABLE");
 const save=newBetaKotlinSave();
 const saveHash=createHash("sha256").update(JSON.stringify(save)).digest("hex");
 const {data:newAccountId,error:registrationError}=await admin.rpc("register_pup_web_account",{
  p_auth_user_id:created.user.id,p_username:username,
  p_contact_email:contactEmail||null,p_email:internalEmail,
  p_save_data:save,p_payload_hash:saveHash
 });
 if(registrationError){
  await admin.auth.admin.deleteUser(created.user.id).catch(()=>{});
  if(registrationError.code==="23505"||
     /PUP_USERNAME_TAKEN/.test(registrationError.message||""))
   throw new PublicError(409,"PUP_USERNAME_TAKEN");
  throw new PublicError(503,"PUP_SIGNUP_UNAVAILABLE");
 }
 await recordJoinSource(admin,created.user.id,joinSource,"password",body.inviteCode);
 const discordLinked=discordDmToken===null?null
  :await redeemDiscordDmSignupToken(discordDmToken,newAccountId);
 const discordLinkField=discordLinked===null?{}:{discordLinked};
 // The new account remains usable via password login if auto-sign-in fails.
 const {data:signed,error:signError}=await auth.auth.signInWithPassword({
  email:internalEmail,password
 });
 if(signError||!signed?.session)
  return json(201,{registered:true,signInRequired:true,
   ...discordLinkField},origin);
 const {data:regAccount}=await admin.from("pup_accounts").select("id")
  .ilike("username",username).maybeSingle();
 const session=regAccount?await applySessionPolicy(req,regAccount.id,created.user.id,
  parseSessionChoice(body.sessionChoice)||{public:false,days:30}):null;
 return json(201,{registered:true,...discordLinkField,
  access_token:signed.session.access_token,
  refresh_token:signed.session.refresh_token,session},origin);
}

export async function handleWebAuthRequest(req,auditContext){
 const origin=req.headers.get("origin")||"";
 if(req.method==="OPTIONS")return json(200,{},origin);
 if(req.method!=="POST")return json(405,{error:"METHOD_NOT_ALLOWED"},origin);
 if(!SAFE_ORIGINS.has(origin))return json(403,{error:"ORIGIN_NOT_ALLOWED"},origin);
 try{
  const body=await req.json();
  if(!body||typeof body!=="object")throw new PublicError(400,"PUP_REQUEST_INVALID");
  if(body.action==="register")return await registerWebAccount(req,body,origin);
  if(body.action==="discord-dm-signin-start")
   return await discordDmSigninStart(req,body,origin);
  if(body.action==="discord-dm-signin-status")
   return await discordDmSigninStatus(req,body,origin,auditContext);
  if(body.action==="discord-dm-signup-start")
   return await discordDmSignupStart(req,body,origin);
  if(body.action==="discord-dm-signup-status")
   return await discordDmSignupStatus(req,body,origin);
   if(body.action==="discord-register")return await registerDiscordWebAccount({
    req,body,origin,admin,json,PublicError,key,newBetaKotlinSave,
    assertIpAllowed
   });
   if(body.action==="referral-status"||body.action==="referral-claim"){
    const {account}=await currentSession(req);
    await enforceWebPupEye(account,'profile');
    // Refresh also queues the next verified referral, never deposits currency.
    const queued=await admin.rpc("pup_referral_claim",{p_inviter:account.id});
    if(queued.data?.queued>0){const scan=await admin.rpc("pupeye_web_strict_scan",{p_account:account.id,p_kind:"reward"});if(scan.error)console.error("PupEye referral review unavailable");}
    if(queued.error)throw new PublicError(503,"PUP_REFERRALS_UNAVAILABLE");
    const {data,error}=await admin.rpc("pup_referral_status",{p_inviter:account.id});
    if(error)throw new PublicError(503,"PUP_REFERRALS_UNAVAILABLE");
    return json(200,{referrals:data},origin);
   }
   if(body.action==="notifications-read"){
    // Derive recipient exclusively from the verified Supabase Auth session.
    // A browser cannot select another player's inbox by supplying an ID.
    const {account}=await currentSession(req);
    await enforceWebPupEye(account,'notifications');
    const {data,error}=await admin.from("pup_system_notifications")
     .select("id,kind,title,body,created_at,read_at")
     .eq("player_uuid",account.player_uuid)
     .is("dismissed_at",null)
     .order("created_at",{ascending:false}).limit(100);
    if(error)throw new PublicError(503,"PUP_NOTIFICATIONS_UNAVAILABLE");
    const queued=await admin.rpc("pup_referral_claim",{p_inviter:account.id});
    if(queued.data?.queued>0){const scan=await admin.rpc("pupeye_web_strict_scan",{p_account:account.id,p_kind:"reward"});if(scan.error)console.error("PupEye referral review unavailable");}
    if(queued.error)console.error("Could not queue referral reward");
    const playerGifts=await admin.rpc("pup_player_gift_inbox_sync",{p_account:account.id});
    if(playerGifts.error)throw new PublicError(503,"PUP_NOTIFICATIONS_UNAVAILABLE");
    const rewards=await admin.rpc("pup_reward_inbox",{p_account:account.id});
    if(rewards.error||!Array.isArray(rewards.data))throw new PublicError(503,"PUP_NOTIFICATIONS_UNAVAILABLE");
    return json(200,{notifications:[...rewards.data,...(data||[]).map(row=>({
     id:row.id,kind:row.kind,title:row.title,body:row.body,
     createdAt:row.created_at,read:row.read_at!==null
    }))].slice(0,100)},origin);
   }
   if(body.action==="notifications-mark"){
    const {account}=await currentSession(req);
    await enforceWebPupEye(account,'notifications');
    const mode=body.mode;
    if(!["read-one","read-all","clear-read"].includes(mode))
     throw new PublicError(400,"PUP_NOTIFICATION_ACTION_INVALID");
    const now=new Date().toISOString();
    let update=admin.from("pup_system_notifications")
     .update(mode==="clear-read"?{dismissed_at:now}:{read_at:now})
     .eq("player_uuid",account.player_uuid).is("dismissed_at",null);
    if(mode==="read-one"){
     if(typeof body.id!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.id))
      throw new PublicError(400,"PUP_NOTIFICATION_ID_INVALID");
     update=update.eq("id",body.id).is("read_at",null);
    }else if(mode==="read-all")update=update.is("read_at",null);
    else update=update.not("read_at","is",null);
    const {error}=await update;
    if(error)throw new PublicError(503,"PUP_NOTIFICATIONS_UNAVAILABLE");
    if(mode!=="clear-read"){
     const rewardRead=await admin.rpc("pup_reward_inbox_read",{p_account:account.id,p_id:mode==="read-one"?body.id:null});
     if(rewardRead.error)throw new PublicError(503,"PUP_NOTIFICATIONS_UNAVAILABLE");
    }
    return json(200,{updated:true},origin);
   }

   if(body.action==="discord-dm-verify-start"||
      body.action==="discord-dm-verify-status"){
    const {account}=await currentSession(req);
    if(!account.discord_user_id)
     throw new PublicError(409,"DISCORD_NOT_LINKED");
    if(body.action==="discord-dm-verify-start"){
     const data=await callPawBot("/v1/dm-verify/start",{
      method:"POST",
      body:JSON.stringify({discord_id:account.discord_user_id,
       purpose:"website"})
     });
     return json(201,{verificationId:data.verification_id,
      status:data.status,expiresAt:data.expires_at},origin);
    }
    const verificationId=body.verificationId;
    if(!Number.isSafeInteger(verificationId)||verificationId<=0)
     throw new PublicError(400,"VERIFICATION_ID_INVALID");
    const data=await callPawBot(
     "/v1/dm-verify/status?id="+encodeURIComponent(verificationId),
     {method:"GET"});
    // A verification only counts for the account that started it.
    if(String(data.discord_id)!==String(account.discord_user_id))
     throw new PublicError(403,"VERIFICATION_MISMATCH");
    // Persist on confirm so the verified state survives reloads;
    // polling again is idempotent (same bot verification).
    let verifiedAt=data.verified_at||null;
    if(String(data.status).toLowerCase()==="confirmed")
     verifiedAt=await recordDiscordDmVerified(account.id,
      account.discord_user_id,"account",verifiedAt)||verifiedAt;
    return json(200,{verificationId:data.verification_id,
     status:data.status,expiresAt:data.expires_at,
     verifiedAt},origin);
   }
   if(body.action==="status"){
    const {account,user,sanction,sessionPolicy}=await currentSession(req,true);
    if(sanction&&sanction.review)return json(200,{verified:true,account:{
      id:account.id,username:account.username,displayName:account.display_name||account.username,
      status:"REVIEW",review:sanction,gameplayWritable:false
    }},origin);
    if(sanction)return json(200,{verified:true,account:{
      id:account.id,username:account.username,displayName:account.display_name||account.username,
      status:"BANNED",ban:sanction,gameplayWritable:false
    }},origin);
   // These public-facing details are read only from the authenticated owner's
   // authoritative player and save records, never from browser-supplied IDs.
   const [{data:player,error:pe},{data:installation,error:ie},
    {data:save,error:se},{data:credentials,error:ce}]=await Promise.all([
    admin.from("pupeye_players").select("friend_code,guild_role,discord_username,discord_global_name,discord_avatar_hash,discord_email")
     .eq("id",account.player_uuid).maybeSingle(),
    account.active_installation_uuid
     ? admin.from("pupeye_installations").select("player_uuid,active,revoked_at")
       .eq("id",account.active_installation_uuid).maybeSingle()
     : Promise.resolve({data:null,error:null}),
    admin.from("pup_account_saves").select("account_uuid,origin_platform,installation_uuid")
     .eq("player_uuid",account.player_uuid).maybeSingle(),
    admin.from("pup_credential_links").select("auth_user_id,email")
     .eq("account_uuid",account.id).maybeSingle()
   ]);
   if(pe||ie||se||ce)throw new PublicError(503,"PUP_ACCOUNT_DETAILS_UNAVAILABLE");
   // A support contact is NOT a recovery email. Only the email verified
   // directly by Supabase Auth can receive a real password reset link.
   const confirmedEmail=typeof user.email==="string"&&user.email_confirmed_at
    &&!user.email.toLowerCase().endsWith("@accounts.puppyclicker.invalid")
    ?user.email.toLowerCase():null;
   // A confirmed Auth email change must also update the native/web username
   // credential mapping. Otherwise Android password sign-in would still try
   // the previous synthetic email and stop working after email verification.
   if(confirmedEmail&&credentials?.auth_user_id===user.id
      &&credentials.email?.toLowerCase()!==confirmedEmail){
    const {error:syncError}=await admin.from("pup_credential_links")
     .update({email:confirmedEmail}).eq("account_uuid",account.id)
     .eq("auth_user_id",user.id);
    if(syncError)throw new PublicError(503,"PUP_RECOVERY_EMAIL_SYNC_UNAVAILABLE");
   }
   const owned=!!installation&&installation.player_uuid===account.player_uuid
    &&installation.active===true&&!installation.revoked_at;
   const connected=owned&&save?.account_uuid===account.id;
   const webOnly=account.origin_platform==="web"&&!account.active_installation_uuid&&
    save?.account_uuid===account.id&&save?.origin_platform==="web"&&
    save?.installation_uuid===null;
   return json(200,{verified:true,account:{
    id:account.id,username:account.username,
    displayName:account.display_name||account.username,
    discordUserId:account.discord_user_id||null,
    // Only while the verified Discord ID is still the linked one.
    discordDmVerifiedAt:account.discord_user_id&&
     String(account.discord_dm_verified_discord_user_id||"")===
      String(account.discord_user_id)
     ?account.discord_dm_verified_at||null:null,
    discordDmVerifiedMethod:account.discord_user_id&&
     String(account.discord_dm_verified_discord_user_id||"")===
      String(account.discord_user_id)
     ?account.discord_dm_verified_method||null:null,
    friendCode:friendCodeForOrigin(player?.friend_code,origin),
    guildRole:player?.guild_role||null,
    status:"VERIFIED",
    pupeyeWeb:{mode:"server-verified",deviceAttestation:false},
    linkedFromPlay:webOnly?null:connected,
    webOnly,
    gameplayWritable:webOnly||connected,
    passwordLoginEnabled:credentials?.auth_user_id===user.id,
    recoveryEmail:confirmedEmail,
    contactEmail:account.contact_email||null,
    // Parental Settings are account state; only the sanitized settings and
    // a boolean PIN flag are exposed — the PIN hash never leaves the server.
    session:sessionPolicy,
    parentalSettings:normalizeParentalSettings(account.parental_settings),
    parentalPinSet:typeof account.parental_pin==="string"&&!!account.parental_pin,
    discordProfile:account.discord_user_id?{
     id:account.discord_user_id,
     username:player?.discord_username||null,
     displayName:player?.discord_global_name||player?.discord_username||null,
     avatarUrl:player?.discord_avatar_hash
      ?"https://cdn.discordapp.com/avatars/"+account.discord_user_id+
       "/"+player.discord_avatar_hash+".png":null,
     email:player?.discord_email||null
    }:null
   }},origin);
  }

  if(body.action==="sessions-duration"||body.action==="session-close-beacon"){
   const {account}=await currentSession(req);
   if(body.action==="session-close-beacon"){
    // Public-computer tab closing: mark the row; currentSession revokes
    // after the reload grace unless the same tab returns first.
    const sid=browserSessionId(req);
    if(!sid)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    try{
     await markPublicSessionClosing(admin,
      {accountId:account.id,browserSessionId:sid});
    }catch(e){
     if(e instanceof SessionPolicyUnavailableError)
      throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
     throw e;
    }
    return json(200,{closing:true},origin);
   }
   await enforceWebPupEye(account,'profile');
   const choice=parseSessionChoice(body.sessionChoice);
   if(!choice)throw new PublicError(400,"PUP_REQUEST_INVALID");
   const {data:link}=await admin.from("pup_web_auth_links")
    .select("auth_user_id").eq("account_uuid",account.id).maybeSingle();
   const session=await applySessionPolicy(req,account.id,link?.auth_user_id||null,choice,true);
   if(!session)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
   return json(200,{updated:true,session},origin);
  }
  if(body.action==="sessions-list"||body.action==="sessions-revoke"){
   // Own account only: the account is resolved from the verified session,
   // never from an ID sent by the browser, so a player can only ever see or
   // remove their own sessions.
   const {account,token}=await currentSession(req);
   await enforceWebPupEye(account,'profile');
   const keepSid=browserSessionId(req);
   if(body.action==="sessions-list"){
    const {data,error}=await admin.from("pup_web_sessions")
     .select("id,browser_session_id,identity_key,ip_address,user_agent,path,started_at,last_seen_at,ended_at,session_public,session_duration_days,session_expires_at")
     .eq("account_uuid",account.id)
     .order("last_seen_at",{ascending:false}).limit(60);
    if(error)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    // Presence heartbeat rows and the pup_account policy row share one
    // browser_session_id; merge them so a device never appears twice
    // (Mark, 2026-12-28: duplicate "This device · Current" rows).
    const byBrowserSession=new Map();
    for(const s of data||[]){
     const prev=byBrowserSession.get(s.browser_session_id);
     if(!prev){byBrowserSession.set(s.browser_session_id,{...s});continue;}
     const policy=String(s.identity_key||"").startsWith("pup_account:")?s:prev;
     const merged={...prev,...s};
     merged.id=policy.id;
     merged.session_public=prev.session_public||s.session_public;
     merged.session_duration_days=prev.session_duration_days??s.session_duration_days;
     merged.session_expires_at=prev.session_expires_at??s.session_expires_at;
     merged.last_seen_at=[prev.last_seen_at,s.last_seen_at].filter(Boolean).sort().at(-1)||null;
     merged.ended_at=prev.ended_at&&s.ended_at?[prev.ended_at,s.ended_at].sort().at(-1):null;
     byBrowserSession.set(s.browser_session_id,merged);
    }
    const deduped=[...byBrowserSession.values()].sort((a,b)=>
     String(b.last_seen_at||"").localeCompare(String(a.last_seen_at||""))).slice(0,20);
    return json(200,{sessions:deduped.map(s=>({
     id:s.id,ref:String(s.browser_session_id).slice(0,8),
     ip:s.ip_address||null,userAgent:s.user_agent||"",path:s.path,
     startedAt:s.started_at,lastSeenAt:s.last_seen_at,endedAt:s.ended_at,
     sessionPublic:s.session_public===true,sessionDays:s.session_duration_days,
     sessionExpiresAt:s.session_expires_at,
     current:keepSid!==null&&keepSid===s.browser_session_id
    }))},origin);
   }
   if(body.scope==="others"){
    if(!await endOtherWebSessions(account.id,keepSid))
     throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    if(!await revokeAuthSessions(token,"others"))
     throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    return json(200,{revoked:true,scope:"others"},origin);
   }
   if(body.scope==="all"){
    if(!await endOtherWebSessions(account.id,null))
     throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    if(!await revokeAuthSessions(token,"global"))
     throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    return json(200,{revoked:true,scope:"all"},origin);
   }
   const rowId=required(body.sessionId,/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i,"PUP_SESSION_ID_INVALID");
   const {data:row,error:rowError}=await admin.from("pup_web_sessions")
    .select("id,browser_session_id,ended_at")
    .eq("id",rowId).eq("account_uuid",account.id).maybeSingle();
   if(rowError)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
   if(!row)throw new PublicError(404,"PUP_SESSION_NOT_FOUND");
   const isCurrent=keepSid!==null&&keepSid===row.browser_session_id;
   if(!row.ended_at){
    const {error:endError}=await admin.from("pup_web_sessions")
     .update({ended_at:new Date().toISOString()}).eq("id",row.id);
    if(endError)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
   }
   // Presence rows and Auth sessions do not map 1:1, and the account rule
   // is one session anyway: removing the current session revokes every
   // sign-in, removing any other session revokes the other sign-ins.
   if(!await revokeAuthSessions(token,isCurrent?"global":"others"))
    throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
   return json(200,{revoked:true,current:isCurrent},origin);
  }
  if(body.action==="credential-check"||body.action==="credential-link"){
   // Account ownership is resolved ONLY from the current verified session.
   // No username, user ID or account ID sent by the browser is used to select
   // another account. The password itself is changed through the signed-in
   // Supabase Auth client, not through this endpoint or a SQL statement.
   const {account,user,token}=await currentSession(req);
   await enforceWebPupEye(account,'profile');
   const username=required(body.username,/^[A-Za-z0-9_-]{3,20}$/,"PUP_USERNAME_INVALID");
   if(isReservedNameChange(username,account.username))
    throw new PublicError(409,"PUP_USERNAME_TAKEN");
 if(isReservedName(username))throw new PublicError(409,"PUP_USERNAME_TAKEN");
   const [{data:taken,error:te},{data:pending,error:pe},
    {data:credential,error:ce},{data:identityLink,error:ie}]=await Promise.all([
    admin.from("pup_accounts").select("id").ilike("username",username).maybeSingle(),
    admin.from("pup_credential_pending").select("username").ilike("username",username).maybeSingle(),
    admin.from("pup_credential_links").select("auth_user_id,email")
     .eq("account_uuid",account.id).maybeSingle(),
    admin.from("pup_credential_links").select("account_uuid")
     .eq("auth_user_id",user.id).maybeSingle()
   ]);
   if(te||pe||ce||ie)throw new PublicError(503,"PUP_CREDENTIAL_LOOKUP_FAILED");
   if((taken&&taken.id!==account.id)||pending)
    throw new PublicError(409,"PUP_USERNAME_TAKEN");
   if((credential&&credential.auth_user_id!==user.id)
      ||(identityLink&&identityLink.account_uuid!==account.id))
    throw new PublicError(409,"PUP_ACCOUNT_AUTH_LINK_CONFLICT");
   if(body.action==="credential-check")
    return json(200,{available:true,username},origin);
   if(!user.email)throw new PublicError(503,"PUP_CREDENTIAL_EMAIL_MISSING");
   if(account.username!==username){
    const {error:ue}=await admin.from("pup_accounts")
     .update({username,updated_at:new Date().toISOString()})
     .eq("id",account.id).eq("status","active");
    if(ue)throw new PublicError(409,"PUP_USERNAME_TAKEN");
   }
   if(!credential){
    const {error:le}=await admin.from("pup_credential_links").insert({
     auth_user_id:user.id,account_uuid:account.id,email:user.email
    });
    if(le)throw new PublicError(409,"PUP_CREDENTIAL_LINK_FAILED");
   }
   // Keep Android's public player name in sync, without altering ownership,
   // installation IDs, Discord identities, save balances or inventory.
   if(account.username!==username){
    const {error:playerError}=await admin.from("pupeye_players")
     .update({username,updated_at:new Date().toISOString()})
     .eq("id",account.player_uuid);
    if(playerError)console.error("Pup player name sync unavailable");
   }
   // Username/password login was just set up or changed: every other
   // session for this account is cleared and must sign in again.
   await clearSessionsOnChange(req,account,token);
   return json(200,{updated:true,username,passwordLoginEnabled:true},origin);
  }
  if(body.action==="fairplay-status"||body.action==="fairplay-signal"){
   // Logged-in, own-account only. Client timing is advisory, never authoritative.
   const {account}=await currentSession(req);
   await enforceWebPupEye(account,"profile");
   if(body.action==="fairplay-status"){
    const {data,error}=await admin.rpc("pupeye_web_fairplay_status",{p_account_uuid:account.id});
    if(error||!data)throw new PublicError(503,"PUPEYE_FAIRPLAY_UNAVAILABLE");
    return json(200,{fairplay:data},origin);
   }
   const sampleCount=Number(body.sampleCount),windowMs=Number(body.windowMs),
    coefficientVariation=Number(body.coefficientVariation);
   if(!Number.isInteger(sampleCount)||sampleCount<80||sampleCount>2000||
      !Number.isInteger(windowMs)||windowMs<15000||windowMs>120000||
      !Number.isFinite(coefficientVariation)||coefficientVariation<0||coefficientVariation>10)
    throw new PublicError(400,"PUPEYE_SIGNAL_INVALID");
   const {data,error}=await admin.rpc("pupeye_web_fairplay_record",{
    p_account_uuid:account.id,p_signal:"client_regular_timing",
    p_observation:{sampleCount,windowMs,coefficientVariation}
   });
   if(error||!data)throw new PublicError(503,"PUPEYE_FAIRPLAY_UNAVAILABLE");
   return json(200,{accepted:true,fairplay:data},origin);
  }
  if(["cloud-save-read","gameplay","account-update","parental-settings-update","preferences-read","preferences-update"].includes(body.action)){
   const {account,token,sessionPolicy}=await currentSession(req);
   await enforceWebPupEye(account,body.action==='gameplay'?'gameplay':'profile');
   const outcome=await crossPlay(admin,account,body,sessionPolicy);
   // A profile change clears every other session for the account.
   if(body.action==="account-update"&&outcome?.updated)
    await clearSessionsOnChange(req,account,token);
   return json(200,outcome,origin);
  }
  if(body.action==="password-login"){
   const login=required(body.login,/^[A-Za-z0-9_-]{3,20}$/,"PUP_SIGNIN_INVALID");
   const password=required(body.password,/^[\s\S]{1,128}$/,"PUP_SIGNIN_INVALID");
   const account=await accountForCredentials(login,auditContext);
   // Sanctioned accounts may still sign in to read their standing notice;
   // clean accounts cannot sign in from an IP-banned address.
   if(!account.sanction)await assertIpAllowed(req);
   const {data:link,error:le}=await admin.from("pup_credential_links")
    .select("auth_user_id,email").eq("account_uuid",account.id).maybeSingle();
   if(le||!link){auditContext.signinDetail="no_password_login";throw new PublicError(401,"PUP_SIGNIN_INVALID");}
   const {data:signed,error:se}=await auth.auth.signInWithPassword({
    email:link.email,password
   });
   if(se||!signed?.session||signed.user?.id!==link.auth_user_id)
    {auditContext.signinDetail="wrong_password";throw new PublicError(401,"PUP_SIGNIN_INVALID");}
   const uid=await linkedAuthUser(account);
   if(uid!==signed.user.id)throw new PublicError(403,"PUP_ACCOUNT_AUTH_LINK_CONFLICT");
   // One session per account: this new sign-in ends the older website
   // sessions (the Auth trigger already removed the older Auth sessions
   // when this session was created).
   await endOtherWebSessions(account.id,browserSessionId(req));
   const session=await applySessionPolicy(req,account.id,signed.user.id,
    parseSessionChoice(body.sessionChoice)||{public:false,days:30});
   auditContext.accountUuid=account.id;auditContext.authUserId=signed.user.id;
   return json(200,{access_token:signed.session.access_token,
    refresh_token:signed.session.refresh_token,session},origin);
  }
  // Discord linking requires an existing, verified Paw ID bearer session.
  // Linking never creates a new Paw ID or switches Supabase Auth users.
  const linkingDiscord=body.action==="discord-link";
  if(!linkingDiscord&&body.action!=="discord-exchange")
   throw new PublicError(400,"PUP_ACTION_INVALID");
  const linkingOwner=linkingDiscord?await currentSession(req):null;
  if(linkingOwner){
   if(linkingOwner.account.discord_user_id)
    throw new PublicError(409,"PUP_ACCOUNT_DISCORD_ALREADY_LINKED");
   await enforceWebPupEye(linkingOwner.account,"profile");
  }
  const redirectUri=body.redirectUri;
  if(typeof redirectUri!=="string"||!ALLOWED_DISCORD_REDIRECTS.has(redirectUri))
    throw new PublicError(400,"DISCORD_REDIRECT_INVALID");
  const code=required(body.code,/^[\w-]{8,2048}$/,"DISCORD_CODE_INVALID");
  const verifier=required(body.verifier,/^[A-Za-z0-9_.~-]{43,128}$/,"DISCORD_PKCE_INVALID");
  const form=new URLSearchParams({
   client_id:PUPPY_DISCORD_CLIENT_ID,grant_type:"authorization_code",
   code,redirect_uri:redirectUri,code_verifier:verifier
  });
  const exchanged=await fetch("https://discord.com/api/oauth2/token",{
   method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
   body:form.toString()
  });
  if(!exchanged.ok)throw new PublicError(401,"PUP_DISCORD_EXCHANGE_FAILED");
  const token=await exchanged.json();
  if(typeof token.access_token!=="string")
   throw new PublicError(401,"PUP_DISCORD_EXCHANGE_FAILED");
  const response=await fetch("https://discord.com/api/v10/users/@me",{
   headers:{Authorization:"Bearer "+token.access_token}
  });
  if(!response.ok)throw new PublicError(401,"PUP_DISCORD_PROFILE_FAILED");
  const profile=await response.json();
  const discordId=required(profile.id,/^\d{15,22}$/,"DISCORD_ID_INVALID");
  if(linkingOwner){
   // Only identity data obtained from Discord's verified /users/@me response.
   let identity;
   try{identity=sanitizeDiscordIdentity(profile);}
   catch{throw new PublicError(401,"PUP_DISCORD_PROFILE_FAILED");}
   const {data:result,error:linkError}=await admin.rpc("pup_web_link_discord_identity",{
    p_account_uuid:linkingOwner.account.id,
    p_discord_user_id:identity.id,
    p_discord_username:identity.username,
    p_discord_global_name:identity.globalName,
    p_discord_avatar_hash:identity.avatarHash,
    p_discord_email:identity.email
   });
   if(linkError){
    if(/PUP_DISCORD_ALREADY_LINKED/.test(linkError.message||""))
     throw new PublicError(409,"PUP_DISCORD_ALREADY_LINKED");
    if(/PUP_ACCOUNT_DISCORD_ALREADY_LINKED/.test(linkError.message||""))
     throw new PublicError(409,"PUP_ACCOUNT_DISCORD_ALREADY_LINKED");
    if(/PUP_ACCOUNT_LINK_UNAVAILABLE/.test(linkError.message||""))
     throw new PublicError(409,"PUP_ACCOUNT_LINK_UNAVAILABLE");
    throw new PublicError(503,"PUP_DISCORD_LINK_UNAVAILABLE");
   }
   if(result!=="linked"&&result!=="already_linked")
    throw new PublicError(503,"PUP_DISCORD_LINK_UNAVAILABLE");
   auditContext.accountUuid=linkingOwner.account.id;
   auditContext.authUserId=linkingOwner.user.id;
   // Linking Discord changes the account: clear every other session.
   await clearSessionsOnChange(req,linkingOwner.account,linkingOwner.token);
   return json(200,{linked:true,discordProfile:{
    id:identity.id,username:identity.username,displayName:identity.globalName,
    avatarUrl:identity.avatarHash
     ?"https://cdn.discordapp.com/avatars/"+identity.id+"/"+identity.avatarHash+".png":null
   }},origin);
  }
  const offer=await offerDiscordRegistration({
   profile,origin,admin,json,PublicError,key
  });
  if(offer)return offer;
  const account=await accountForDiscord(discordId);
  if(!account.sanction)await assertIpAllowed(req);
  const authId=await linkedAuthUser(account);
  const {data:user,error:ue}=await admin.auth.admin.getUserById(authId);
  if(ue||!user?.user?.email)throw new PublicError(503,"PUP_WEB_ACCOUNT_SETUP_FAILED");
  const {data:link,error:ge}=await admin.auth.admin.generateLink({
   type:"magiclink",email:user.user.email
  });
  const hashed=link?.properties?.hashed_token;
  if(ge||typeof hashed!=="string"||!hashed)
   throw new PublicError(503,"PUP_WEB_SESSION_UNAVAILABLE");
  // One session per account: this Discord sign-in ends the older website
  // sessions; the Auth session created when the browser verifies the link
  // removes the older Auth sessions via the database trigger.
  await endOtherWebSessions(account.id,browserSessionId(req));
  const session=await applySessionPolicy(req,account.id,authId,
   parseSessionChoice(body.sessionChoice)||{public:false,days:30});
  auditContext.accountUuid=account.id;auditContext.authUserId=authId;
  return json(200,{token_hash:hashed,otp_type:"magiclink",session},origin);
 }catch(e){
  if(!(e instanceof PublicError)){
   console.error("Pup web auth request failed (details withheld from client)");
  }
  return json(e instanceof PublicError||e instanceof CrossPlayError?e.status:503,{
   error:e instanceof PublicError||e instanceof CrossPlayError?e.code:"PUP_WEB_AUTH_UNAVAILABLE"
  },origin);
 }
}
