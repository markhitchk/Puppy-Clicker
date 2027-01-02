// paw-id-auth/web.ts: the former pup-web-auth handler, verbatim
// except exports and CORS (unknown origins get no ACAO header; the
// router in index.ts 403s them before dispatch). All 24 actions
// preserved: register, discord-register, password-login,
// discord-exchange, discord-link, status, sessions-*, credential-*,
// notifications-*, referral-*, fairplay-*, and the crossPlay group
// (cloud-save-read, gameplay, account-update,
// parental-settings-update, preferences-*), plus username-exists
// (2027-01-01, sign-in existence check; see usernameExists.ts).
// Kitty Tap origin (exact https://kittytap.vercel.app) routes the
// game-scoped actions (crossPlay group, notifications-*,
// referral-*, fairplay-*, status save/player reads) to Kitty
// tables/RPCs via kittyCrossPlay.ts + KITTY_GAME below, so a Kitty
// session never reads or writes the Puppy save. Identity actions
// (register/login/Discord/passkey/sessions/credentials) stay shared
// Paw ID on both origins.
// Helper modules are
// copies of pup-web-auth's, kept beside this file so the dashboard
// bundle is self-contained apart from ../_shared imports.
import {createClient} from "npm:@supabase/supabase-js@2.117.1";
import {crossPlay,CrossPlayError} from "./crossPlay.ts";
import {kittyCrossPlay,CrossPlayError as KittyCrossPlayError}
 from "./kittyCrossPlay.ts";
import {newBetaKotlinSave} from "../_shared/beta-economy.ts";
import {createHash} from "node:crypto";
import {offerDiscordRegistration,registerDiscordWebAccount} from "./discordRegistration.ts";
import {sanitizeDiscordIdentity} from "./discordSignup.ts";
import {auditAuthResponse} from "../_shared/web-activity.ts";
import {clientIp,notifyAuthResponse} from "../_shared/auth-discord-webhook.ts";
import {DM_CHALLENGE_TTL_MS,DM_RATE_WINDOW_MS,DM_SIGNUP_TOKEN_TTL_MS,
 dmChallengeState,dmIpHash,dmRateLimitExceeded,dmStartResponse,
 dmSubjectHash,dmTokenHash,dmTokenMatches,newBrowserToken}
 from "./discordDm.ts";
import {parseJoinSource,recordJoinSource} from "./joinSource.ts";
import {createUsernameExistsRateLimiter,escapeUsernameIlike,
 normalizeUsernameExistsInput} from "./usernameExists.ts";
import {isReservedName,isReservedNameChange} from "../_shared/reserved-names.js";
import {exchangeDiscordCode,fetchDiscordProfile}
 from "../_shared/discord-exchange.ts";
import {normalizeParentalSettings} from "../_shared/parental-settings.ts";
import {parseSessionChoice,persistSessionPolicy,markPublicSessionClosing,
 pawIdSiteForOrigin,authSessionIdFromToken,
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
  "discord-1547982688898777118:/authorize/callback"
]);
export const SAFE_ORIGINS = new Set(["https://puppy-clicker.vercel.app",
  "https://kittytap.vercel.app"]);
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
// Game-scoped backend selection, derived ONLY from the exact Origin
// allowlist above (never the body). Puppy values are the original
// pup-*/pupeye_* names verbatim; Kitty values are the cat-*/cateye_*
// names from Kitty Tap's cat-web-auth, which is not deployed.
const PUPPY_GAME={
 gateRpc:"pupeye_web_gate",gateUnavailable:"PUPEYE_WEB_ENFORCEMENT_UNAVAILABLE",
 gateRateLimit:"PUPEYE_WEB_RATE_LIMIT",
 referralClaimRpc:"pup_referral_claim",referralStatusRpc:"pup_referral_status",
 strictScanRpc:"pupeye_web_strict_scan",referralsUnavailable:"PUP_REFERRALS_UNAVAILABLE",
 notificationsTable:"pup_system_notifications",
 notificationsUnavailable:"PUP_NOTIFICATIONS_UNAVAILABLE",
 notificationActionInvalid:"PUP_NOTIFICATION_ACTION_INVALID",
 notificationIdInvalid:"PUP_NOTIFICATION_ID_INVALID",
 giftSyncRpc:"pup_player_gift_inbox_sync",rewardInboxRpc:"pup_reward_inbox",
 rewardInboxReadRpc:"pup_reward_inbox_read",
 fairplayStatusRpc:"pupeye_web_fairplay_status",
 fairplayRecordRpc:"pupeye_web_fairplay_record",
 fairplayUnavailable:"PUPEYE_FAIRPLAY_UNAVAILABLE",signalInvalid:"PUPEYE_SIGNAL_INVALID",
 playersTable:"pupeye_players",installationsTable:"pupeye_installations",
 savesTable:"pup_account_saves",credentialLinksTable:"pup_credential_links",
 detailsUnavailable:"PUP_ACCOUNT_DETAILS_UNAVAILABLE",
 recoveryEmailSyncUnavailable:"PUP_RECOVERY_EMAIL_SYNC_UNAVAILABLE",
 syntheticEmailSuffix:"@accounts.puppyclicker.invalid"};
const KITTY_GAME={
 gateRpc:"cateye_web_gate",gateUnavailable:"CATEYE_WEB_ENFORCEMENT_UNAVAILABLE",
 gateRateLimit:"CATEYE_WEB_RATE_LIMIT",
 referralClaimRpc:"cat_referral_claim",referralStatusRpc:"cat_referral_status",
 strictScanRpc:"cateye_web_strict_scan",referralsUnavailable:"CAT_REFERRALS_UNAVAILABLE",
 notificationsTable:"cat_system_notifications",
 notificationsUnavailable:"CAT_NOTIFICATIONS_UNAVAILABLE",
 notificationActionInvalid:"CAT_NOTIFICATION_ACTION_INVALID",
 notificationIdInvalid:"CAT_NOTIFICATION_ID_INVALID",
 giftSyncRpc:"cat_player_gift_inbox_sync",rewardInboxRpc:"cat_reward_inbox",
 rewardInboxReadRpc:"cat_reward_inbox_read",
 fairplayStatusRpc:"cateye_web_fairplay_status",
 fairplayRecordRpc:"cateye_web_fairplay_record",
 fairplayUnavailable:"CATEYE_FAIRPLAY_UNAVAILABLE",signalInvalid:"CATEYE_SIGNAL_INVALID",
 playersTable:"cateye_players",installationsTable:"cateye_installations",
 savesTable:"paw_id_saves",credentialLinksTable:"cat_credential_links",
 detailsUnavailable:"PAW_ID_DETAILS_UNAVAILABLE",
 recoveryEmailSyncUnavailable:"CAT_RECOVERY_EMAIL_SYNC_UNAVAILABLE",
 syntheticEmailSuffix:"@accounts.kittyclicker.invalid"};
const gameForOrigin=origin=>origin===KITTY_ORIGIN?KITTY_GAME:PUPPY_GAME;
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
async function enforceWebPupEye(account,action,game=PUPPY_GAME){
 const {data,error}=await admin.rpc(game.gateRpc,{
  p_account_uuid:account.id,p_action:action
 });
 if(error)throw new PublicError(503,game.gateUnavailable);
 if(data!==true)throw new PublicError(429,game.gateRateLimit);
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
 // One session per site: claim this auth session for the site in the
 // Origin (covers Discord/passkey/email-link sign-ins, whose sessions
 // the browser creates, plus legacy sessions on their first call).
 // Best-effort bookkeeping; never fails the request.
 const site=pawIdSiteForOrigin(req.headers.get("origin")||"");
 await claimSiteSession(req,account.id,data.user.id,token);
 // User-chosen session duration: an expired chosen window (or a public
 // session whose tab closed past the reload grace) ends the sign-in,
 // even though the underlying Auth refresh token would still work.
 const policy=await currentSessionPolicy(account.id,browserSessionId(req),site);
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
   // Expiry ends THIS site's session only, never the other site's.
   await revokeAuthSessionIds(data.user.id,{authSessionId:authSessionIdFromToken(token)});
   throw new PublicError(401,"PUP_AUTH_REQUIRED");
  }
 }
 return {account,user:data.user,sanction,token,sessionPolicy:policy?{
  public:policy.session_public===true,
  days:policy.session_duration_days,
  expiresAt:policy.session_expires_at
 }:null};
}

// --- One session per site per account -----------------------------------
// A Paw ID may stay signed in on Puppy Clicker and Kitty Tap at the same
// time; each site keeps exactly one session. Migration
// 20270102010000 dropped the old account-wide auth.sessions trigger and
// added paw_id_claim_site_session: claiming a session for a site (from
// the exact Origin, never the body) revokes only that site's older
// classified sessions. Unclassified sessions (legacy web, Android /
// Pup Clinker) are never revoked by a web sign-in. The helpers below
// handle claiming, website presence rows (pup_web_sessions) and
// best-effort Auth revocation. Revocation is bookkeeping: a failure
// here must never fail the login or change that triggered it.
async function claimSiteSession(req,accountId,authUserId,token){
 const site=pawIdSiteForOrigin(req.headers.get("origin")||"");
 const authSessionId=authSessionIdFromToken(token);
 if(!site||!authSessionId||!authUserId)return false;
 try{
  const {error}=await admin.rpc("paw_id_claim_site_session",{
   p_account_uuid:accountId||null,p_auth_user_id:authUserId,
   p_auth_session_id:authSessionId,p_site:site,
   p_browser_session_id:browserSessionId(req)});
  if(error){console.error("Paw ID site session claim unavailable");return false;}
  return true;
 }catch{console.error("Paw ID site session claim unavailable");return false;}
}
// Targeted revocation via paw_id_revoke_auth_sessions: exact session,
// one site (keeping one), or all (keeping one). Site mode never
// touches the other site or unclassified sessions.
async function revokeAuthSessionIds(authUserId,{site=null,keepAuthSessionId=null,authSessionId=null}={}){
 if(!authUserId)return false;
 try{
  const {error}=await admin.rpc("paw_id_revoke_auth_sessions",{
   p_auth_user_id:authUserId,p_site:site,
   p_keep_auth_session_id:keepAuthSessionId,
   p_auth_session_id:authSessionId});
  if(error){console.error("Paw ID auth session revocation unavailable");return false;}
  return true;
 }catch{console.error("Paw ID auth session revocation unavailable");return false;}
}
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
async function applySessionPolicy(req,accountId,authUserId,choice,required=false,token=null){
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
   choice,
   site:pawIdSiteForOrigin(req.headers.get("origin")||""),
   authSessionId:authSessionIdFromToken(token)
  });
 }catch(e){
  console.error("Pup session policy unavailable");
  if(required)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
  return null;
 }
}
async function currentSessionPolicy(accountId,browserSid=null,site=null){
 // This browser's policy row for THIS site; a legacy row (site null)
 // for the same browser still counts so pre-migration choices keep
 // being enforced. Another site's or browser's policy never applies.
 let query=admin.from("pup_web_sessions")
  .select("id,browser_session_id,site,session_public,session_duration_days,session_expires_at,session_close_pending_at")
  .eq("account_uuid",accountId).is("ended_at",null)
  .not("session_expires_at","is",null);
 if(browserSid)query=query.eq("browser_session_id",browserSid);
 if(site)query=query.or("site.eq."+site+",site.is.null");
 const {data,error}=await query
  .order("last_seen_at",{ascending:false}).limit(1).maybeSingle();
 if(error)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
 return data||null;
}
async function endOtherWebSessions(accountId,keepSid,site=null){
 try{
  let query=admin.from("pup_web_sessions")
   .update({ended_at:new Date().toISOString()})
   .eq("account_uuid",accountId).is("ended_at",null);
  // Site-scoped when given: signing in on one site ends only that
  // site's older presence/policy rows. Legacy rows (site null) are
  // left alone; null site here means every site (revoke-all paths).
  if(site)query=query.eq("site",site);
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
// When account details change, other sessions are cleared: the session
// making the change stays signed in. Credential/password/Discord-link
// changes clear BOTH sites (security); a profile update clears only
// this site's other session, so editing a display name on Puppy does
// not sign the player out of Kitty Tap.
async function clearSessionsOnChange(req,account,token,scope="all"){
 const site=pawIdSiteForOrigin(req.headers.get("origin")||"");
 if(scope==="site"&&site){
  await endOtherWebSessions(account.id,browserSessionId(req),site);
  const {data:link}=await admin.from("pup_web_auth_links")
   .select("auth_user_id").eq("account_uuid",account.id).maybeSingle();
  if(link?.auth_user_id)await revokeAuthSessionIds(link.auth_user_id,
   {site,keepAuthSessionId:authSessionIdFromToken(token)});
  return;
 }
 await endOtherWebSessions(account.id,browserSessionId(req));
 await revokeAuthSessions(token,"others");
}


// --- Discord DM create-account verification (verify-only) ---------------
// Unauthenticated actions discord-dm-signup-start/status only.
// Discord DM is verification-only: no DM sign-in action exists.
// The browser asks for a DM; the Paw ID bot DMs the Discord account a "Yes, this is me" confirm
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
// required and the challenge is claimed atomically (single-use)
// before the one-time signup link token is minted. No session is
// ever minted from a Discord DM.
const DM_TABLE="paw_id_dm_signin_challenges";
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
// Discord ID; best-effort for signup (never fail it), the
// account-verify status path reports the persisted timestamp.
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

// --- Sign-in username existence check (Mark, 2027-01-01) ---------------
// Unauthenticated action username-exists {username} -> {exists:boolean},
// called (debounced) while a Paw ID username is typed on either site's
// sign-in tab so a missing username can offer Create account instead of
// failing sign-in first. Origin is already restricted to the two
// production sites by handleWebAuthRequest/index.ts. The reply is the
// boolean only — no account fields or status. Reserved names answer
// exists:true: register refuses them as taken, so offering to create
// one would be a dead end. Rate-limited per IP (usernameExists.ts);
// over-limit and lookup failures are errors the clients treat as
// "unknown" and stay silent. This action never posts to #auth-log and
// never writes an activity row: index.ts skips notify/audit for it.
const usernameExistsLimiter=createUsernameExistsRateLimiter();
async function usernameExists(req,body,origin){
 if(!usernameExistsLimiter.allow(clientIp(req)))
  throw new PublicError(429,"USERNAME_EXISTS_RATE_LIMITED");
 const username=normalizeUsernameExistsInput(body.username);
 if(!username)return json(200,{exists:false},origin);
 if(isReservedName(username))return json(200,{exists:true},origin);
 const {data,error}=await admin.from("pup_accounts").select("id")
  .ilike("username",escapeUsernameIlike(username)).limit(1)
  .maybeSingle();
 if(error)throw new PublicError(503,"PUP_ACCOUNT_LOOKUP_FAILED");
 return json(200,{exists:!!data},origin);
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
 if(regAccount)await claimSiteSession(req,regAccount.id,created.user.id,
  signed.session.access_token);
 const session=regAccount?await applySessionPolicy(req,regAccount.id,created.user.id,
  parseSessionChoice(body.sessionChoice)||{public:false,days:30},false,
  signed.session.access_token):null;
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
  if(body.action==="username-exists")
   return await usernameExists(req,body,origin);
  // Discord DM is verification-only: there are deliberately NO
  // discord-dm-signin-* actions. Unknown actions fall through to the
  // generic rejection below.
  if(body.action==="discord-dm-signup-start")
   return await discordDmSignupStart(req,body,origin);
  if(body.action==="discord-dm-signup-status")
   return await discordDmSignupStatus(req,body,origin);
   if(body.action==="discord-register")return await registerDiscordWebAccount({
    req,body,origin,admin,json,PublicError,key,newBetaKotlinSave,
    assertIpAllowed
   });
   if(body.action==="referral-status"||body.action==="referral-claim"){
    const game=gameForOrigin(origin);
    const {account}=await currentSession(req);
    await enforceWebPupEye(account,'profile',game);
    // Refresh also queues the next verified referral, never deposits currency.
    const queued=await admin.rpc(game.referralClaimRpc,{p_inviter:account.id});
    if(queued.data?.queued>0){const scan=await admin.rpc(game.strictScanRpc,{p_account:account.id,p_kind:"reward"});if(scan.error)console.error("PupEye referral review unavailable");}
    if(queued.error)throw new PublicError(503,game.referralsUnavailable);
    const {data,error}=await admin.rpc(game.referralStatusRpc,{p_inviter:account.id});
    if(error)throw new PublicError(503,game.referralsUnavailable);
    return json(200,{referrals:data},origin);
   }
   if(body.action==="notifications-read"){
    // Derive recipient exclusively from the verified Supabase Auth session.
    // A browser cannot select another player's inbox by supplying an ID.
    const game=gameForOrigin(origin);
    const {account}=await currentSession(req);
    await enforceWebPupEye(account,'notifications',game);
    const {data,error}=await admin.from(game.notificationsTable)
     .select("id,kind,title,body,created_at,read_at")
     .eq("player_uuid",account.player_uuid)
     .is("dismissed_at",null)
     .order("created_at",{ascending:false}).limit(100);
    if(error)throw new PublicError(503,game.notificationsUnavailable);
    const queued=await admin.rpc(game.referralClaimRpc,{p_inviter:account.id});
    if(queued.data?.queued>0){const scan=await admin.rpc(game.strictScanRpc,{p_account:account.id,p_kind:"reward"});if(scan.error)console.error("PupEye referral review unavailable");}
    if(queued.error)console.error("Could not queue referral reward");
    const playerGifts=await admin.rpc(game.giftSyncRpc,{p_account:account.id});
    if(playerGifts.error)throw new PublicError(503,game.notificationsUnavailable);
    const rewards=await admin.rpc(game.rewardInboxRpc,{p_account:account.id});
    if(rewards.error||!Array.isArray(rewards.data))throw new PublicError(503,game.notificationsUnavailable);
    return json(200,{notifications:[...rewards.data,...(data||[]).map(row=>({
     id:row.id,kind:row.kind,title:row.title,body:row.body,
     createdAt:row.created_at,read:row.read_at!==null
    }))].slice(0,100)},origin);
   }
   if(body.action==="notifications-mark"){
    const game=gameForOrigin(origin);
    const {account}=await currentSession(req);
    await enforceWebPupEye(account,'notifications',game);
    const mode=body.mode;
    if(!["read-one","read-all","clear-read"].includes(mode))
     throw new PublicError(400,game.notificationActionInvalid);
    const now=new Date().toISOString();
    let update=admin.from(game.notificationsTable)
     .update(mode==="clear-read"?{dismissed_at:now}:{read_at:now})
     .eq("player_uuid",account.player_uuid).is("dismissed_at",null);
    if(mode==="read-one"){
     if(typeof body.id!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.id))
      throw new PublicError(400,game.notificationIdInvalid);
     update=update.eq("id",body.id).is("read_at",null);
    }else if(mode==="read-all")update=update.is("read_at",null);
    else update=update.not("read_at","is",null);
    const {error}=await update;
    if(error)throw new PublicError(503,game.notificationsUnavailable);
    if(mode!=="clear-read"){
     const rewardRead=await admin.rpc(game.rewardInboxReadRpc,{p_account:account.id,p_id:mode==="read-one"?body.id:null});
     if(rewardRead.error)throw new PublicError(503,game.notificationsUnavailable);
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
   const game=gameForOrigin(origin);
   const [{data:player,error:pe},{data:installation,error:ie},
    {data:save,error:se},{data:credentials,error:ce}]=await Promise.all([
    admin.from(game.playersTable).select("friend_code,guild_role,discord_username,discord_global_name,discord_avatar_hash,discord_email")
     .eq("id",account.player_uuid).maybeSingle(),
    account.active_installation_uuid
     ? admin.from(game.installationsTable).select("player_uuid,active,revoked_at")
       .eq("id",account.active_installation_uuid).maybeSingle()
     : Promise.resolve({data:null,error:null}),
    admin.from(game.savesTable).select("account_uuid,origin_platform,installation_uuid")
     .eq("player_uuid",account.player_uuid).maybeSingle(),
    admin.from(game.credentialLinksTable).select("auth_user_id,email")
     .eq("account_uuid",account.id).maybeSingle()
   ]);
   if(pe||ie||se||ce)throw new PublicError(503,game.detailsUnavailable);
   // A support contact is NOT a recovery email. Only the email verified
   // directly by Supabase Auth can receive a real password reset link.
   const confirmedEmail=typeof user.email==="string"&&user.email_confirmed_at
    &&!user.email.toLowerCase().endsWith(game.syntheticEmailSuffix)
    &&!user.email.toLowerCase().endsWith("@accounts.puppyclicker.invalid")
    &&!user.email.toLowerCase().endsWith("@accounts.kittyclicker.invalid")
    ?user.email.toLowerCase():null;
   // A confirmed Auth email change must also update the native/web username
   // credential mapping. Otherwise Android password sign-in would still try
   // the previous synthetic email and stop working after email verification.
   if(confirmedEmail&&credentials?.auth_user_id===user.id
      &&credentials.email?.toLowerCase()!==confirmedEmail){
    const {error:syncError}=await admin.from(game.credentialLinksTable)
     .update({email:confirmedEmail}).eq("account_uuid",account.id)
     .eq("auth_user_id",user.id);
    if(syncError)throw new PublicError(503,game.recoveryEmailSyncUnavailable);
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
    ...(origin===KITTY_ORIGIN?{cateyeWeb:{mode:"server-verified",deviceAttestation:false}}:{}),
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
   const {account,token}=await currentSession(req);
   if(body.action==="session-close-beacon"){
    // Public-computer tab closing: mark the row; currentSession revokes
    // after the reload grace unless the same tab returns first.
    const sid=browserSessionId(req);
    if(!sid)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    try{
     await markPublicSessionClosing(admin,
      {accountId:account.id,browserSessionId:sid,
       site:pawIdSiteForOrigin(origin)});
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
   const session=await applySessionPolicy(req,account.id,link?.auth_user_id||null,choice,true,token);
   if(!session)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
   return json(200,{updated:true,session},origin);
  }
  if(body.action==="sessions-list"||body.action==="sessions-revoke"){
   // Own account only: the account is resolved from the verified session,
   // never from an ID sent by the browser, so a player can only ever see or
   // remove their own sessions.
   const {account,token,user}=await currentSession(req);
   await enforceWebPupEye(account,'profile');
   const keepSid=browserSessionId(req);
   const site=pawIdSiteForOrigin(origin);
   if(body.action==="sessions-list"){
    const {data,error}=await admin.from("pup_web_sessions")
     .select("id,browser_session_id,identity_key,ip_address,user_agent,path,started_at,last_seen_at,ended_at,session_public,session_duration_days,session_expires_at,site,auth_session_id")
     .eq("account_uuid",account.id)
     .order("last_seen_at",{ascending:false}).limit(60);
    if(error)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    // Presence heartbeat rows and the pup_account policy row share one
    // browser_session_id; merge them so a device never appears twice
    // (Mark, 2026-12-28: duplicate "This device · Current" rows).
    const byBrowserSession=new Map();
    for(const s of data||[]){
     const key=s.browser_session_id+"|"+(s.site||"");
     const prev=byBrowserSession.get(key);
     if(!prev){byBrowserSession.set(key,{...s});continue;}
     const policy=String(s.identity_key||"").startsWith("pup_account:")?s:prev;
     const merged={...prev,...s};
     merged.id=policy.id;
     merged.session_public=prev.session_public||s.session_public;
     merged.session_duration_days=prev.session_duration_days??s.session_duration_days;
     merged.session_expires_at=prev.session_expires_at??s.session_expires_at;
     merged.last_seen_at=[prev.last_seen_at,s.last_seen_at].filter(Boolean).sort().at(-1)||null;
     merged.ended_at=prev.ended_at&&s.ended_at?[prev.ended_at,s.ended_at].sort().at(-1):null;
     merged.site=prev.site||s.site||null;
     merged.auth_session_id=prev.auth_session_id||s.auth_session_id||null;
     byBrowserSession.set(key,merged);
    }
    const deduped=[...byBrowserSession.values()].sort((a,b)=>
     String(b.last_seen_at||"").localeCompare(String(a.last_seen_at||""))).slice(0,20);
    return json(200,{sessions:deduped.map(s=>({
     id:s.id,ref:String(s.browser_session_id).slice(0,8),
     ip:s.ip_address||null,userAgent:s.user_agent||"",path:s.path,
     startedAt:s.started_at,lastSeenAt:s.last_seen_at,endedAt:s.ended_at,
     sessionPublic:s.session_public===true,sessionDays:s.session_duration_days,
     sessionExpiresAt:s.session_expires_at,site:s.site||null,
     current:keepSid!==null&&keepSid===s.browser_session_id&&
      (!s.site||s.site===site)
    }))},origin);
   }
   if(body.scope==="others"){
    // Other sessions on THIS site only; the other site stays signed in.
    if(!await endOtherWebSessions(account.id,keepSid,site))
     throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    if(!await revokeAuthSessionIds(user.id,
      {site,keepAuthSessionId:authSessionIdFromToken(token)}))
     throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    return json(200,{revoked:true,scope:"others"},origin);
   }
   if(body.scope==="site"){
    // Sign out of this site only (public-computer token removal).
    if(!await endOtherWebSessions(account.id,null,site))
     throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    if(!await revokeAuthSessionIds(user.id,{site}))
     throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
    return json(200,{revoked:true,scope:"site",current:true},origin);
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
    .select("id,browser_session_id,ended_at,site,auth_session_id")
    .eq("id",rowId).eq("account_uuid",account.id).maybeSingle();
   if(rowError)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
   if(!row)throw new PublicError(404,"PUP_SESSION_NOT_FOUND");
   const isCurrent=keepSid!==null&&keepSid===row.browser_session_id&&
    (!row.site||row.site===site);
   if(!row.ended_at){
    const {error:endError}=await admin.from("pup_web_sessions")
     .update({ended_at:new Date().toISOString()}).eq("id",row.id);
    if(endError)throw new PublicError(503,"PUP_SESSIONS_UNAVAILABLE");
   }
   // Revoke exactly that session's auth session when it is classified.
   // A legacy row without an auth_session_id is inactive presence only
   // (any live web session claims itself on its next call), so ending
   // the row is enough and nothing else is touched.
   if(row.auth_session_id&&!await revokeAuthSessionIds(user.id,
     {authSessionId:row.auth_session_id}))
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
   const game=gameForOrigin(origin);
   const {account}=await currentSession(req);
   await enforceWebPupEye(account,"profile",game);
   if(body.action==="fairplay-status"){
    const {data,error}=await admin.rpc(game.fairplayStatusRpc,{p_account_uuid:account.id});
    if(error||!data)throw new PublicError(503,game.fairplayUnavailable);
    return json(200,{fairplay:data},origin);
   }
   const sampleCount=Number(body.sampleCount),windowMs=Number(body.windowMs),
    coefficientVariation=Number(body.coefficientVariation);
   if(!Number.isInteger(sampleCount)||sampleCount<80||sampleCount>2000||
      !Number.isInteger(windowMs)||windowMs<15000||windowMs>120000||
      !Number.isFinite(coefficientVariation)||coefficientVariation<0||coefficientVariation>10)
    throw new PublicError(400,game.signalInvalid);
   const {data,error}=await admin.rpc(game.fairplayRecordRpc,{
    p_account_uuid:account.id,p_signal:"client_regular_timing",
    p_observation:{sampleCount,windowMs,coefficientVariation}
   });
   if(error||!data)throw new PublicError(503,game.fairplayUnavailable);
   return json(200,{accepted:true,fairplay:data},origin);
  }
  if(["cloud-save-read","gameplay","account-update","parental-settings-update","preferences-read","preferences-update"].includes(body.action)){
   const {account,token,sessionPolicy}=await currentSession(req);
   await enforceWebPupEye(account,body.action==='gameplay'?'gameplay':'profile',
    gameForOrigin(origin));
   // Exact-origin routing: Kitty Tap sessions only ever touch Kitty
   // save/preference tables; Puppy sessions only Puppy tables.
   const outcome=origin===KITTY_ORIGIN
    ?await kittyCrossPlay(admin,account,body,sessionPolicy)
    :await crossPlay(admin,account,body,sessionPolicy);
   // A profile change clears this site's other session; the other
   // site stays signed in (credential changes still clear both).
   if(body.action==="account-update"&&outcome?.updated)
    await clearSessionsOnChange(req,account,token,"site");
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
   // One session per site: claim this session for the Origin's site
   // (revokes that site's older session only) and end that site's
   // older presence rows. The other site stays signed in.
   await claimSiteSession(req,account.id,signed.user.id,
    signed.session.access_token);
   await endOtherWebSessions(account.id,browserSessionId(req),
    pawIdSiteForOrigin(origin));
   const session=await applySessionPolicy(req,account.id,signed.user.id,
    parseSessionChoice(body.sessionChoice)||{public:false,days:30},false,
    signed.session.access_token);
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
  // Optional secret: without it Discord requires the app's Public
  // Client setting; with it (Supabase secrets only) both are sent.
  const exchanged=await exchangeDiscordCode({fetchImpl:fetch,
   clientId:PUPPY_DISCORD_CLIENT_ID,code,redirectUri,verifier,
   clientSecret:Deno.env.get("DISCORD_CLIENT_SECRET")||null});
  if(!exchanged.ok)throw new PublicError(exchanged.status,exchanged.errorCode);
  const fetched=await fetchDiscordProfile({fetchImpl:fetch,
   accessToken:exchanged.token.access_token});
  if(!fetched.ok)throw new PublicError(fetched.status,fetched.errorCode);
  const profile=fetched.profile;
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
  // One session per site: end this site's older presence rows now;
  // the auth session the browser creates by verifying the link is
  // claimed for this site on its first authenticated call (status),
  // which revokes this site's older auth session only.
  await endOtherWebSessions(account.id,browserSessionId(req),
   pawIdSiteForOrigin(origin));
  const session=await applySessionPolicy(req,account.id,authId,
   parseSessionChoice(body.sessionChoice)||{public:false,days:30});
  auditContext.accountUuid=account.id;auditContext.authUserId=authId;
  return json(200,{token_hash:hashed,otp_type:"magiclink",session},origin);
 }catch(e){
  if(!(e instanceof PublicError)){
   console.error("Pup web auth request failed (details withheld from client)");
  }
  const known=e instanceof PublicError||e instanceof CrossPlayError||
   e instanceof KittyCrossPlayError;
  return json(known?e.status:503,{
   error:known?e.code:origin===KITTY_ORIGIN?"CAT_WEB_AUTH_UNAVAILABLE"
    :"PUP_WEB_AUTH_UNAVAILABLE"
  },origin);
 }
}
