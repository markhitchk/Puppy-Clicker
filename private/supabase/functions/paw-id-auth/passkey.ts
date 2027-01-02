// paw-id-passkey: custom WebAuthn verifier for Paw ID passkeys on
// BOTH Puppy Clicker (puppy-clicker.vercel.app) and Kitty Tap
// (kittytap.vercel.app).
//
// Supabase Auth passkeys support a single RP ID
// (puppy-clicker.vercel.app) and reject RP origins outside that
// domain, so Kitty Tap got this custom relying party first
// (2026-12-31); Puppy Clicker now uses it too, so both sites share
// one verifier, one credential table, and per-site passkeys: a
// passkey registered on one site cannot sign in on the other
// (different RP IDs), and players register one per site for the
// same Paw ID. Old Supabase-native Puppy Clicker passkeys cannot be
// migrated (Supabase never exposes their public keys); the Puppy
// client lists them as legacy so players can remove them and add a
// new Puppy Clicker passkey here.
//
// The site (RP ID + expected origin) is derived ONLY from the
// request Origin header, matched against the allowlist below --
// never from the request body -- and every ceremony, credential
// lookup, and challenge is scoped to that RP. The one exception:
// an authenticated "list" with scope:"all" returns the caller's
// own passkeys for both sites (labelled by rp_id/source), and
// "remove" may delete any of the caller's own custom passkeys, so
// either site's Account page can show/manage both. The live Kitty
// client sends no scope, so its list stays Kitty-only.
//
// Deployed as part of paw-id-auth (see index.ts); the standalone
// paw-id-passkey function stays deployed as rollback.
// Env (auto-provided by Supabase): SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY (or publishable keys).
import {createClient} from "npm:@supabase/supabase-js@2.117.1";
import {clientIp,notifyAuthEvent,pupAvatarUrl,siteForOrigin,
 summarizeUserAgent} from "../_shared/auth-discord-webhook.ts";
import {pawIdSiteForOrigin,authSessionIdFromToken}
 from "../_shared/session-policy.ts";
import {generateRegistrationOptions,verifyRegistrationResponse,
 generateAuthenticationOptions,verifyAuthenticationResponse}
 from "jsr:@simplewebauthn/server@13";

// Origin -> site. RP ID is the origin hostname for both sites.
export const SITES={
 "https://puppy-clicker.vercel.app":{rpId:"puppy-clicker.vercel.app",
  origin:"https://puppy-clicker.vercel.app",source:"puppy",
  name:"Puppy Clicker",defaultName:"Puppy Clicker passkey",
  logo:"https://puppy-clicker.vercel.app/assets/logos/puppy_clicker.png"},
 "https://kittytap.vercel.app":{rpId:"kittytap.vercel.app",
  origin:"https://kittytap.vercel.app",source:"kitty",
  name:"Kitty Tap",defaultName:"Kitty Tap passkey",
  logo:"https://kittytap.vercel.app/assets/logos/kitty_clicker.png"}
};
const sourceForRp=rpId=>rpId==="puppy-clicker.vercel.app"?"puppy":"kitty";
const CHALLENGE_TTL_MS=5*60*1000;
const MAX_PASSKEYS=10;
// CORS echoes only a validated allowlisted origin. An unknown
// origin gets no access-control-allow-origin header at all, so a
// browser on any other site cannot read responses (and the handler
// 403s it before doing any work).
const json=(status,body,site=null)=>new Response(JSON.stringify(body),{
 status,headers:{"content-type":"application/json","cache-control":"no-store",
  ...(site?{"access-control-allow-origin":site.origin}:{}),
  "access-control-allow-headers":"authorization,apikey,content-type,x-client-info,x-pup-session-id,x-pup-path",
  "access-control-allow-methods":"POST,OPTIONS","vary":"Origin"}});
class PublicError extends Error{
 constructor(status,code){super(code);this.status=status;this.code=code;}
}
const url=Deno.env.get("SUPABASE_URL");
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const publicKey=Deno.env.get("SUPABASE_ANON_KEY")||
 Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}"))
  .find(v=>typeof v==="string");
if(!url||!key||!publicKey)throw Error("Paw ID passkey server configuration missing");
const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const auth=createClient(url,publicKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});

const b64urlEncode=bytes=>btoa(String.fromCharCode(...bytes))
 .replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
function b64urlDecode(text){
 const pad="=".repeat((4-text.length%4)%4);
 const raw=atob(text.replace(/-/g,"+").replace(/_/g,"/")+pad);
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
function uuidBytes(uuid){
 return Uint8Array.from(uuid.replace(/-/g,"").match(/../g),
  h=>parseInt(h,16));
}
async function ipHash(req){
 const ip=req.headers.get("cf-connecting-ip")||req.headers.get("x-real-ip")||
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown";
 const digest=await crypto.subtle.digest("SHA-256",
  new TextEncoder().encode("paw-id-passkey:"+ip));
 return b64urlEncode(new Uint8Array(digest));
}
// Basic abuse brake: challenge issuance is the unauthenticated surface.
async function rateLimit(req,purpose,limit){
 const hash=await ipHash(req);
 const since=new Date(Date.now()-10*60*1000).toISOString();
 const {count,error}=await admin.from("paw_id_passkey_challenges")
  .select("id",{count:"exact",head:true})
  .eq("ip_hash",hash).eq("purpose",purpose).gte("created_at",since);
 if(error)throw new PublicError(503,"PASSKEY_UNAVAILABLE");
 if((count||0)>=limit)throw new PublicError(429,"PASSKEY_RATE_LIMIT");
 return hash;
}
async function issueChallenge({purpose,challenge,rpId,authUserId=null,accountUuid=null,hash}){
 // Opportunistic cleanup keeps the table tiny without pg_cron.
 await admin.from("paw_id_passkey_challenges").delete()
  .lt("expires_at",new Date().toISOString());
 const {data,error}=await admin.from("paw_id_passkey_challenges").insert({
  purpose,challenge,rp_id:rpId,auth_user_id:authUserId,account_uuid:accountUuid,
  ip_hash:hash,expires_at:new Date(Date.now()+CHALLENGE_TTL_MS).toISOString()
 }).select("id").single();
 if(error||!data)throw new PublicError(503,"PASSKEY_UNAVAILABLE");
 return data.id;
}
// Single-use: the UPDATE only matches an unused, unexpired row, so a
// replayed challengeId can never verify twice even concurrently.
async function consumeChallenge(id,purpose,rpId,authUserId=null){
 if(typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id))
  throw new PublicError(400,"PASSKEY_CHALLENGE_EXPIRED");
 let query=admin.from("paw_id_passkey_challenges")
  .update({used_at:new Date().toISOString()})
  .eq("id",id).eq("purpose",purpose).eq("rp_id",rpId).is("used_at",null)
  .gt("expires_at",new Date().toISOString());
 if(authUserId)query=query.eq("auth_user_id",authUserId);
 const {data,error}=await query.select("challenge,auth_user_id,account_uuid").maybeSingle();
 if(error)throw new PublicError(503,"PASSKEY_UNAVAILABLE");
 if(!data)throw new PublicError(400,"PASSKEY_CHALLENGE_EXPIRED");
 return data;
}
async function accountGate(account,allowSanctioned){
 if(!account||account.is_protected===true)
  throw new PublicError(401,"PASSKEY_SIGNIN_INVALID");
 if(!["active","blocked","review"].includes(account.status))
  throw new PublicError(403,"PASSKEY_ACCOUNT_NOT_AVAILABLE");
 if(!allowSanctioned&&account.status!=="active")
  throw new PublicError(403,"PASSKEY_ACCOUNT_NOT_AVAILABLE");
 if(Number(account.terms_version)<1||Number(account.privacy_version)<1
    ||!account.terms_accepted_at||!account.privacy_accepted_at)
  throw new PublicError(403,"PASSKEY_LEGAL_REQUIRED");
}
// Same session validation as pup-web-auth currentSession (trimmed):
// bearer -> Auth user -> pup_web_auth_links -> pup_accounts.
async function currentSession(req){
 const bearer=req.headers.get("Authorization")||"";
 if(!/^Bearer\s+\S+$/.test(bearer))throw new PublicError(401,"PASSKEY_AUTH_REQUIRED");
 const token=bearer.replace(/^Bearer\s+/,"");
 const {data,error}=await auth.auth.getUser(token);
 if(error||!data?.user)throw new PublicError(401,"PASSKEY_AUTH_REQUIRED");
 const {data:link,error:le}=await admin.from("pup_web_auth_links")
  .select("account_uuid").eq("auth_user_id",data.user.id).maybeSingle();
 if(le)throw new PublicError(503,"PASSKEY_UNAVAILABLE");
 if(!link)throw new PublicError(403,"PASSKEY_AUTH_REQUIRED");
 const {data:account,error:ae}=await admin.from("pup_accounts").select(
  "id,username,display_name,status,terms_version,privacy_version,terms_accepted_at,privacy_accepted_at,is_protected"
 ).eq("id",link.account_uuid).maybeSingle();
 if(ae)throw new PublicError(503,"PASSKEY_UNAVAILABLE");
 await accountGate(account,false);
 // One session per site: claim this auth session for the Origin's
 // site (best-effort; revokes that site's older session only).
 const site=pawIdSiteForOrigin(req.headers.get("origin")||"");
 const authSessionId=authSessionIdFromToken(token);
 if(site&&authSessionId){
  try{
   const {error:claimError}=await admin.rpc("paw_id_claim_site_session",{
    p_account_uuid:account.id,p_auth_user_id:data.user.id,
    p_auth_session_id:authSessionId,p_site:site,
    p_browser_session_id:browserSessionId(req)});
   if(claimError)console.error("Paw ID site session claim unavailable");
  }catch{console.error("Paw ID site session claim unavailable");}
 }
 return {account,user:data.user,token};
}
function browserSessionId(req){
 const sid=req.headers.get("x-pup-session-id")||"";
 return /^[0-9a-f-]{36}$/i.test(sid)?sid:null;
}

// --- #auth-log notify (shared path) ---
// Passkey sign-ins post through the ONE shared notify module
// (_shared/auth-discord-webhook.ts), same embed builder, Vault RPC,
// and attempt logging as password/Discord/register. Best-effort
// background only: notification can never delay, fail, or change a
// sign-in. Only successes and failures tied to a known
// credential/account notify; unknown-credential, expired-challenge
// and rate-limit failures are an unauthenticated spam surface and
// stay silent. Register/list/remove are not sign-ins: no post.
const PASSKEY_NOTIFY_REASONS={
 verification_failed:"PASSKEY_SIGNIN_INVALID",
 clone_counter:"PASSKEY_SIGNIN_INVALID",
 account_gate:"PASSKEY_ACCOUNT_NOT_AVAILABLE",
 server_error:"PASSKEY_UNAVAILABLE"
};
function schedulePasskeyAuthNotify({site,req,status,reason=null,
 reasonDetail=null,accountUuid=null,username=null}){
 const n={
  event:"login",status,username:username||null,provider:"passkey",
  site:siteForOrigin(site.origin),ip:clientIp(req),
  timestamp:new Date().toISOString(),
  reason:status==="failure"?(reasonDetail||PASSKEY_NOTIFY_REASONS[reason]||"PASSKEY_SIGNIN_INVALID"):null,
  serverError:reason==="server_error",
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
     if(!n.username&&typeof data.username==="string")n.username=data.username;
     n.displayName=data.display_name;
     n.discordUserId=/^\d{5,25}$/.test(data.discord_user_id||"")?data.discord_user_id:null;
     n.accountStatus=data.status;
     n.platform=data.origin_platform;
     n.accountId=typeof data.player_uuid==="string"&&data.player_uuid?data.player_uuid:null;
     n.accountCreatedAt=typeof data.created_at==="string"?data.created_at.slice(0,10):null;
     n.avatarUrl=pupAvatarUrl(admin,data);
    }
   }catch{/* Enrichment is optional; post the basic embed anyway. */}
   console.log("auth-log notify: scheduled site="+n.site.id+
    " method=passkey status="+status);
   await notifyAuthEvent(n,{db:admin});
   console.log("auth-log notify: done site="+n.site.id+
    " method=passkey status="+status);
  }catch(e){
   console.error("auth-log notify: passkey background task failed: "+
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
// --- end #auth-log notify ---

export async function handlePasskeyRequest(req){
 const origin=req.headers.get("origin")||"";
 const site=SITES[origin]||null;
 if(req.method==="OPTIONS")
  return site?json(200,{},site):json(403,{error:"ORIGIN_NOT_ALLOWED"});
 if(req.method!=="POST")return json(405,{error:"METHOD_NOT_ALLOWED"},site);
 if(!site)return json(403,{error:"ORIGIN_NOT_ALLOWED"});
 const RP_ID=site.rpId,ORIGIN=site.origin;
 try{
  const body=await req.json();
  if(!body||typeof body!=="object")throw new PublicError(400,"PASSKEY_REQUEST_INVALID");

  if(body.action==="auth-options"){
   const hash=await rateLimit(req,"auth",30);
   const options=await generateAuthenticationOptions({
    rpID:RP_ID,userVerification:"required",allowCredentials:[]});
   const challengeId=await issueChallenge(
    {purpose:"auth",challenge:options.challenge,rpId:RP_ID,hash});
   return json(200,{options,challengeId},site);
  }
  if(body.action==="auth-verify"){
   const response=body.response;
   if(!response||typeof response.id!=="string")
    throw new PublicError(400,"PASSKEY_SIGNIN_INVALID");
   const challenge=await consumeChallenge(body.challengeId,"auth",RP_ID);
   const {data:cred,error:ce}=await admin.from("paw_id_passkeys")
    .select("*").eq("credential_id",response.id).eq("rp_id",RP_ID).maybeSingle();
   if(ce)throw new PublicError(503,"PASSKEY_UNAVAILABLE");
   if(!cred)throw new PublicError(401,"PASSKEY_SIGNIN_INVALID");
   let verification;
   try{
    verification=await verifyAuthenticationResponse({
     response,expectedChallenge:challenge.challenge,
     expectedOrigin:ORIGIN,expectedRPID:RP_ID,
     credential:{id:cred.credential_id,
      publicKey:b64urlDecode(cred.public_key),
      counter:Number(cred.counter)||0,transports:cred.transports||[]},
     requireUserVerification:true});
   }catch{
    schedulePasskeyAuthNotify({site,req,status:"failure",
     reason:"verification_failed",accountUuid:cred.account_uuid});
    throw new PublicError(401,"PASSKEY_SIGNIN_INVALID");}
   if(!verification.verified){
    schedulePasskeyAuthNotify({site,req,status:"failure",
     reason:"verification_failed",accountUuid:cred.account_uuid});
    throw new PublicError(401,"PASSKEY_SIGNIN_INVALID");}
   const newCounter=verification.authenticationInfo.newCounter;
   // Clone detection: a nonzero counter must strictly increase.
   if(newCounter>0&&Number(cred.counter)>0&&newCounter<=Number(cred.counter)){
    schedulePasskeyAuthNotify({site,req,status:"failure",
     reason:"clone_counter",accountUuid:cred.account_uuid});
    throw new PublicError(401,"PASSKEY_SIGNIN_INVALID");}
   const {data:account,error:ae}=await admin.from("pup_accounts").select(
    "id,username,status,terms_version,privacy_version,terms_accepted_at,privacy_accepted_at,is_protected"
   ).eq("id",cred.account_uuid).maybeSingle();
   if(ae){
    schedulePasskeyAuthNotify({site,req,status:"failure",
     reason:"server_error",accountUuid:cred.account_uuid});
    throw new PublicError(503,"PASSKEY_UNAVAILABLE");}
   // Sanctioned accounts may sign in to view their standing, matching
   // password/Discord sign-in; status gate runs again client-side.
   try{await accountGate(account,true);}catch(e){
    schedulePasskeyAuthNotify({site,req,status:"failure",
     reason:"account_gate",
     reasonDetail:e instanceof PublicError?e.code:null,
     accountUuid:cred.account_uuid,username:account?.username||null});
    throw e;}
   await admin.from("paw_id_passkeys").update({
    counter:newCounter,last_used_at:new Date().toISOString(),
    credential_backed_up:verification.authenticationInfo.credentialBackedUp===true,
    credential_device_type:verification.authenticationInfo.credentialDeviceType||cred.credential_device_type
   }).eq("id",cred.id);
   const {data:user,error:ue}=await admin.auth.admin.getUserById(cred.auth_user_id);
   if(ue||!user?.user?.email){
    schedulePasskeyAuthNotify({site,req,status:"failure",
     reason:"server_error",accountUuid:account.id,
     username:account.username});
    throw new PublicError(503,"PASSKEY_UNAVAILABLE");}
   const {data:link,error:ge}=await admin.auth.admin.generateLink({
    type:"magiclink",email:user.user.email});
   const hashed=link?.properties?.hashed_token;
   if(ge||typeof hashed!=="string"||!hashed){
    schedulePasskeyAuthNotify({site,req,status:"failure",
     reason:"server_error",accountUuid:account.id,
     username:account.username});
    throw new PublicError(503,"PASSKEY_UNAVAILABLE");}
   // One session per site: end this site's older website presence
   // rows; the auth session created on verifyOtp is claimed for this
   // site on its first authenticated call, revoking this site's older
   // auth session only. The other site stays signed in.
   const sid=browserSessionId(req);
   let end=admin.from("pup_web_sessions")
    .update({ended_at:new Date().toISOString()})
    .eq("account_uuid",account.id).is("ended_at",null)
    .eq("site",site.source);
   if(sid)end=end.neq("browser_session_id",sid);
   await end;
   schedulePasskeyAuthNotify({site,req,status:"success",
    accountUuid:account.id,username:account.username});
   return json(200,{token_hash:hashed,otp_type:"magiclink"},site);
  }

  if(body.action==="register-options"){
   const {account,user}=await currentSession(req);
   const hash=await rateLimit(req,"register",10);
   const {data:existing,error:ee}=await admin.from("paw_id_passkeys")
    .select("credential_id,transports").eq("auth_user_id",user.id).eq("rp_id",RP_ID);
   if(ee)throw new PublicError(503,"PASSKEY_UNAVAILABLE");
   if((existing||[]).length>=MAX_PASSKEYS)
    throw new PublicError(409,"PASSKEY_LIMIT_REACHED");
   const options=await generateRegistrationOptions({
    rpName:"Paw ID",rpID:RP_ID,
    userName:account.username,
    userDisplayName:account.display_name||account.username,
    userID:uuidBytes(user.id),
    attestationType:"none",
    authenticatorSelection:{residentKey:"required",userVerification:"required"},
    excludeCredentials:(existing||[]).map(c=>({id:c.credential_id,transports:c.transports||[]}))
   });
   const challengeId=await issueChallenge({purpose:"register",
    challenge:options.challenge,rpId:RP_ID,
    authUserId:user.id,accountUuid:account.id,hash});
   return json(200,{options,challengeId},site);
  }
  if(body.action==="register-verify"){
   const {account,user}=await currentSession(req);
   const response=body.response;
   if(!response||typeof response.id!=="string")
    throw new PublicError(400,"PASSKEY_REGISTER_INVALID");
   const challenge=await consumeChallenge(body.challengeId,"register",RP_ID,user.id);
   let verification;
   try{
    verification=await verifyRegistrationResponse({
     response,expectedChallenge:challenge.challenge,
     expectedOrigin:ORIGIN,expectedRPID:RP_ID,
     requireUserVerification:true});
   }catch{throw new PublicError(400,"PASSKEY_REGISTER_INVALID");}
   if(!verification.verified)throw new PublicError(400,"PASSKEY_REGISTER_INVALID");
   const info=verification.registrationInfo;
   const name=typeof body.name==="string"&&body.name.trim()
    ?body.name.trim().slice(0,60):site.defaultName;
   const {data:row,error:ie}=await admin.from("paw_id_passkeys").insert({
    credential_id:info.credential.id,
    public_key:b64urlEncode(info.credential.publicKey),
    counter:info.credential.counter||0,
    transports:info.credential.transports||response.response?.transports||[],
    rp_id:RP_ID,auth_user_id:user.id,account_uuid:account.id,name,
    credential_device_type:info.credentialDeviceType||null,
    credential_backed_up:info.credentialBackedUp===true
   }).select("id,name,created_at,rp_id").single();
   if(ie){
    if(ie.code==="23505")throw new PublicError(409,"PASSKEY_ALREADY_REGISTERED");
    throw new PublicError(503,"PASSKEY_UNAVAILABLE");
   }
   return json(201,{passkey:{id:row.id,friendly_name:row.name,
    created_at:row.created_at,last_used_at:null,rp_id:row.rp_id,source:sourceForRp(row.rp_id)}},site);
  }
  if(body.action==="list"){
   const {user}=await currentSession(req);
   // Default: caller-RP only (live Kitty client unchanged).
   // scope:"all": the caller's own passkeys on both sites, so the
   // Puppy Clicker Account page can label/manage both. Authenticated
   // and filtered to this user either way -- no enumeration.
   let query=admin.from("paw_id_passkeys")
    .select("id,name,created_at,last_used_at,rp_id,credential_device_type,credential_backed_up")
    .eq("auth_user_id",user.id);
   if(body.scope!=="all")query=query.eq("rp_id",RP_ID);
   const {data,error}=await query.order("created_at",{ascending:true});
   if(error)throw new PublicError(503,"PASSKEY_UNAVAILABLE");
   return json(200,{passkeys:(data||[]).map(p=>({id:p.id,
    friendly_name:p.name,created_at:p.created_at,last_used_at:p.last_used_at,
    rp_id:p.rp_id,source:sourceForRp(p.rp_id),
    credential_device_type:p.credential_device_type,
    credential_backed_up:p.credential_backed_up}))},site);
  }
  if(body.action==="remove"){
   const {user}=await currentSession(req);
   if(typeof body.passkeyId!=="string"||!/^[0-9a-f-]{36}$/i.test(body.passkeyId))
    throw new PublicError(400,"PASSKEY_REQUEST_INVALID");
   // Any of the caller's OWN custom passkeys, either site: the
   // auth_user_id filter is the authorization, so this cannot
   // delete another player's credential.
   const {data,error}=await admin.from("paw_id_passkeys").delete()
    .eq("id",body.passkeyId).eq("auth_user_id",user.id)
    .select("id").maybeSingle();
   if(error)throw new PublicError(503,"PASSKEY_UNAVAILABLE");
   if(!data)throw new PublicError(404,"PASSKEY_NOT_FOUND");
   return json(200,{removed:true},site);
  }
  throw new PublicError(400,"PASSKEY_ACTION_INVALID");
 }catch(e){
  if(!(e instanceof PublicError))
   console.error("Paw ID passkey request failed (details withheld from client)");
  return json(e instanceof PublicError?e.status:503,
   {error:e instanceof PublicError?e.code:"PASSKEY_UNAVAILABLE"},site);
 }
}
