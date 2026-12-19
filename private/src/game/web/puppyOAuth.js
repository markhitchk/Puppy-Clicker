// Website OAuth must return to an HTTPS route in this browser.
import {puppyService} from '../../lib/supabaseConfig.js';
import {getActivitySessionId,reportWebActivity} from '../../lib/webActivity.js';
import {readInviteCode} from '../../lib/friendInvite.js';
import {normalizeSessionChoice,setPublicSessionMode,rememberSessionChoice,isPublicSessionMode,
 markPendingSessionChoice,clearPendingSessionChoice} from '../../lib/sessionDuration.js';
import {AUTH_ERRORS,authErrorHelp} from './auth-errors.js';
// Android retains its own app-only redirect; never use it for browser login.
export const PUPPY_DISCORD_CLIENT_ID="1547982688898777118";
export const PUPPY_DISCORD_REDIRECT_URI="https://puppy-clicker.vercel.app/auth/discord/callback";
export const PUPPY_ANDROID_DISCORD_REDIRECT_URI="discord-1547982688898777118:/authorize/callback";
const AUTH_URL=puppyService.url+"/functions/v1/pup-web-auth";
const PUBLISHABLE_KEY=puppyService.key;
const PENDING_KEY="puppy-web-discord-pkce-pending-v3";
const SIGNUP_KEY="puppy-web-discord-signup-v1";
export function getPendingDiscordSignup(){
 try{
  const raw=globalThis.sessionStorage?.getItem(SIGNUP_KEY);
  if(!raw)return null;
  const obj=JSON.parse(raw);
  if(!obj?.ticket||!obj.profile?.id||!Number.isFinite(obj.at)||
   Date.now()-obj.at>9*60*1000){clearPendingDiscordSignup();return null;}
  return obj;
 }catch{return null;}
}
export function clearPendingDiscordSignup(){
 try{globalThis.sessionStorage?.removeItem(SIGNUP_KEY);}catch{}
}
let callbackAttempts=new WeakMap();
const ALLOWED_WEB_ORIGINS=new Set([
 "https://puppy-clicker.vercel.app",
 "http://localhost:5173",
 "http://127.0.0.1:4173"
]);
const base64url=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)))
 .replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
const digest=text=>crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
async function post(url,body,accessToken=null){
 const response=await fetch(url,{method:"POST",headers:{
  "Content-Type":"application/json","apikey":PUBLISHABLE_KEY,
  "x-pup-session-id":getActivitySessionId()||'',"x-pup-path":globalThis.location?.pathname||'/account',
  ...(accessToken?{Authorization:"Bearer "+accessToken}:{})
 },cache:"no-store",body:JSON.stringify(body)});
 let result={};try{result=await response.json()}catch{}
 if(!response.ok||result.error)throw new Error(result.error||"PUP_WEB_AUTH_UNAVAILABLE");
 return result;
}
export const requestPuppyAuth=(action,payload={},accessToken=null)=>post(AUTH_URL,{action,...payload},accessToken);

function callbackUri(){
 const origin=globalThis.location?.origin;
 if(!ALLOWED_WEB_ORIGINS.has(origin))throw new Error("PUP_WEB_ORIGIN_NOT_ALLOWED");
 return origin+"/auth/discord/callback";
}
export function hasPuppyDiscordCallback(){
 return globalThis.location?.pathname==="/auth/discord/callback";
}
export function getPendingDiscord(){
 let record=null;
 try{record=JSON.parse(localStorage.getItem(PENDING_KEY)||"null");}catch{}
 if(!record||!/^pcw1_[A-Za-z0-9_-]{32,64}$/.test(record.state||"")||
  !/^[A-Za-z0-9_-]{43,128}$/.test(record.verifier||"")||
  !Number.isFinite(record.at))return null;
 return record;
}
export function clearPendingDiscord(){globalThis.localStorage?.removeItem(PENDING_KEY);}

export async function beginPuppyDiscord({mode="login",authUserId=null,sessionChoice=null}={}){
 if(!["login","link"].includes(mode))throw new Error("DISCORD_LOGIN_MODE_INVALID");
 if(mode==="link"&&(!authUserId||typeof authUserId!=="string"))
  throw new Error("PUP_ACCOUNT_SESSION_REQUIRED");
 callbackAttempts=new WeakMap();
 if(!globalThis.crypto?.subtle||!globalThis.crypto?.getRandomValues||!globalThis.localStorage)
  throw new Error("SECURE_BROWSER_REQUIRED");
 clearPendingDiscordSignup();
 const redirectUri=callbackUri();
 const state="pcw1_"+base64url(crypto.getRandomValues(new Uint8Array(32)));
 const verifier=base64url(crypto.getRandomValues(new Uint8Array(48)));
 const challenge=base64url(await digest(verifier));
 // Store verifier only in the original browser and never send it to Discord.
 // Fresh sign-ins start provisional-public: the token lands tab-only and
 // the dedicated "Stay signed in for" screen after auth applies the real
 // choice, so a public-computer token never touches localStorage. No
 // sessionChoice is sent; the server policy defaults until confirm.
 // Linking Discord must not touch the current session's storage mode or
 // remembered choice, and never runs the choice screen.
 if(mode!=="link"){
  setPublicSessionMode(true);
  markPendingSessionChoice("discord");
 }
 localStorage.setItem(PENDING_KEY,JSON.stringify({state,verifier,at:Date.now(),mode,authUserId,inviteCode:readInviteCode(),sessionChoice:null}));
 const url=new URL("https://discord.com/oauth2/authorize");
 for(const [key,value] of Object.entries({
  client_id:PUPPY_DISCORD_CLIENT_ID,response_type:"code",
  redirect_uri:redirectUri,scope:"identify email",
  state,code_challenge:challenge,code_challenge_method:"S256"
 }))url.searchParams.set(key,value);
 return url.toString();
}

export function completePuppyDiscordCallback(client){
 // React Strict Mode and auth events can revisit the same one-use callback.
 // Share the entire attempt, including failure, until an explicit new login.
 if(callbackAttempts.has(client))return callbackAttempts.get(client);
 if(!hasPuppyDiscordCallback())return Promise.resolve({status:"none"});
 const attempt=finishPuppyDiscordCallback(client).catch(error=>{
  void reportWebActivity('auth_error',{provider:'discord',
   errorCode:/^[A-Z][A-Z0-9_]{2,79}$/.test(error?.message||'')?error.message:'PUP_WEB_AUTH_UNAVAILABLE'});
  throw error;
 });
 callbackAttempts.set(client,attempt);
 return attempt;
}
async function finishPuppyDiscordCallback(client){
 if(!hasPuppyDiscordCallback())return {status:"none"};
 const params=new URLSearchParams(globalThis.location.search);
 const pending=getPendingDiscord();
 const code=params.get("code"),state=params.get("state");
 const denied=params.has("error");
 // Remove the OAuth code from browser history before making any network call.
 // Only these fixed destinations are eligible after a browser OAuth callback.
 // Clear the authorization code from history before any network request.
 let next="/play";
 try{
  const previous=globalThis.sessionStorage?.getItem("puppy-web-discord-return-v1");
  if(previous==="/account"||previous==="/recovery"||previous==="/account/admin"||previous==="/pupeye/status"||previous==="/26xmas")next=previous;
  globalThis.sessionStorage?.removeItem("puppy-web-discord-return-v1");
 }catch{}
 globalThis.history.replaceState(globalThis.history.state,"","/auth/discord/callback");
 clearPendingDiscord();
 if(denied)throw new Error("DISCORD_LOGIN_CANCELLED");
 if(!pending||!state||state!==pending.state)
  throw new Error("DISCORD_LOGIN_STATE_INVALID");
 if(Date.now()-pending.at>5*60*1000)
  throw new Error("DISCORD_LOGIN_EXPIRED");
 if(!/^[A-Za-z0-9_-]{8,2048}$/.test(code||""))
  throw new Error("DISCORD_CODE_INVALID");
 // Linking never exchanges a magic login link or changes Pup Account ownership.
 if(pending.mode==="link"){
  const {data:userData,error:userError}=await client.auth.getUser();
  if(userError||!userData?.user||userData.user.id!==pending.authUserId)
   throw new Error("PUP_ACCOUNT_SESSION_REQUIRED");
  const {data:sessionData,error:sessionError}=await client.auth.getSession();
  const accessToken=sessionData?.session?.access_token;
  if(sessionError||!accessToken)throw new Error("PUP_ACCOUNT_SESSION_REQUIRED");
  const linked=await requestPuppyAuth("discord-link",{
   code,verifier:pending.verifier,redirectUri:callbackUri()
  },accessToken);
  if(linked?.linked!==true)throw new Error("PUP_DISCORD_LINK_UNAVAILABLE");
  await verifyPuppySession(client,{force:true});
  globalThis.location.replace("/account?discord=linked");
  return {status:"linked"};
 }
 const data=await requestPuppyAuth("discord-exchange",{
  code,verifier:pending.verifier,redirectUri:callbackUri()
 });
 if(data.registration_required===true&&data.ticket&&data.profile?.id){
  try{
   globalThis.sessionStorage?.setItem(SIGNUP_KEY,JSON.stringify({
    ticket:data.ticket,profile:data.profile,at:Date.now(),inviteCode:pending.inviteCode||null
   }));
  }catch{throw new Error("SECURE_BROWSER_REQUIRED");}
  globalThis.location.replace("/account?mode=register&provider=discord");
  return {status:"registration_required"};
 }
 if(!data.token_hash||data.otp_type!=="magiclink")
  throw new Error("PUP_WEB_SESSION_INVALID");
 const {error}=await client.auth.verifyOtp({token_hash:data.token_hash,type:"magiclink"});
 if(error)throw new Error("PUP_WEB_SESSION_INVALID");
 await verifyPuppySession(client,{force:true});
 // Refresh the selected protected page after Supabase installs the session.
 if(typeof globalThis.location?.replace==="function")globalThis.location.replace(next);
 return {status:"complete"};
}

// Signed-in pages used to invoke the status function once per component
// (gate, header menu, banner, account page) on top of a separate network
// getUser() validation, which stacked into a 10+ second "Verifying your
// Pup Account" hang. One verification is shared per access token for a
// short window; a new sign-in always carries a new token, so it can never
// serve a previous session's result. Standing is still re-checked against
// the server within 30s, and every gameplay/account mutation continues to
// be enforced server-side on each call.
let sessionVerification=null;
export async function verifyPuppySession(client,{force=false}={}){
 let token=null;
 try{
  const {data}=await client.auth.getSession();
  token=data?.session?.access_token||null;
 }catch{}
 if(!force&&token&&sessionVerification&&sessionVerification.token===token
  &&sessionVerification.expiresAt>Date.now())return sessionVerification.promise;
 const promise=(async()=>{
  const data=await requestPuppyAuth("status",{},token);
  if(!data?.verified||!data?.account?.id)
   throw new Error(data?.error||"PUP_ACCOUNT_SESSION_REQUIRED");
  return data.account;
 })();
 if(token){
  sessionVerification={token,promise,expiresAt:Date.now()+30000};
  promise.catch(()=>{if(sessionVerification?.promise===promise)sessionVerification=null;});
 }
 return promise;
}
export function clearPuppySessionVerification(){sessionVerification=null;}

export async function puppyFunctionError(error,fallback="PUP_CLOUD_UNAVAILABLE"){
 try{
  const body=await (error?.context?.clone?.()||error?.context)?.json?.();
  if(/^[A-Z0-9_]{3,80}$/.test(body?.error||""))return body.error;
 }catch{}
 return fallback;
}
export function puppyAuthHelp(error){
 const code=error?.message||error;
 return authErrorHelp(typeof code==='string'?code:'');
}
export function puppyAuthMessage(error){
 const code=error?.message||error;
 if(typeof code==='string'&&AUTH_ERRORS[code])return AUTH_ERRORS[code].user;
 return ({
  DISCORD_LOGIN_CANCELLED:"Discord sign-in was cancelled. Choose Continue with Puppy Clicker Discord to try again.",
  DISCORD_LOGIN_STATE_INVALID:"This sign-in link does not match this browser. Start Discord sign-in again here; keep the same browser open.",
  DISCORD_LOGIN_EXPIRED:"Discord sign-in expired. Start sign-in again and complete it within five minutes.",
  PUP_ACCOUNT_LINK_REQUIRED:"This Discord identity belongs to a previous player record. Use account recovery to link the original Pup Account; a new account cannot claim its data.",
  PUP_DISCORD_ALREADY_LINKED:"This Discord account is already linked to another Pup Account. Sign in with the original account or contact support; no data was changed.",
  PUP_ACCOUNT_DISCORD_ALREADY_LINKED:"Your Pup Account already has a Discord account linked. No changes were made.",
  PUP_ACCOUNT_LINK_UNAVAILABLE:"This Pup Account is not ready for Discord linking. Refresh the account page and retry.",
  PUP_DISCORD_LINK_UNAVAILABLE:"Discord linking is temporarily unavailable. Your existing Pup Account and progress are unchanged.",
  PUP_ACCOUNT_SESSION_REQUIRED:"Sign in to your existing Pup Account before linking Discord. Your progress was not changed.",
  PUP_DISCORD_SIGNUP_EXPIRED:"Discord registration expired. Choose Create Account and reconnect Discord to start again.",
  PUP_DISCORD_EMAIL_UNAVAILABLE:"Discord did not supply a verified email address. Uncheck Import Discord email and continue.",
  PUP_DISCORD_PROFILE_SYNC_FAILED:"Discord profile sync is temporarily unavailable. Retry sign-in.",
  PUP_ACCOUNT_LEGAL_REQUIRED:"Open Puppy Clicker on Android and accept the current terms and privacy policy, then retry here.",
  PUP_OWNER_DEVICE_UNAVAILABLE:"Your Android PupEye owner installation is unavailable. Open the registered Android app or use account recovery.",
  PUP_ACCOUNT_BLOCKED:"Your Pup Account is restricted. Keep this session signed in and open your account to view the ban notice.",
  PUP_ACCOUNT_NOT_AVAILABLE:"Your Pup Account is unavailable. Contact Puppy Clicker support.",
  PUP_WEB_ORIGIN_NOT_ALLOWED:"Sign in at https://puppy-clicker.vercel.app. This website address is not approved for Discord sign-in.",
  PUP_USERNAME_TAKEN:"That Pup Account username is already registered.",
  PUP_SIGNUP_RATE_LIMIT:"Too many registrations right now. Try again later.",
  PUP_SIGNUP_UNAVAILABLE:"Pup Account registration is temporarily unavailable.",
  PUP_PASSWORD_COMPLEXITY_REQUIRED:"Password must contain an uppercase letter, a lowercase letter, a number and a special character (8–128 characters).",
  PUP_CONTACT_EMAIL_INVALID:"Enter a valid optional support contact email.",
  PUP_LEGAL_ACCEPTANCE_REQUIRED:"Accept both legal documents to register.",
  PUP_PASSWORD_INVALID:"Password must contain 8–128 characters.",
  PUP_USERNAME_INVALID:"Username must contain 3–20 letters, digits, underscores or hyphens.",
  PUP_SIGNIN_INVALID:"Wrong username or password.",
  PUP_WEB_SESSION_INVALID:"The sign-in session could not be saved. Allow website storage and start sign-in again in the same browser."
 })[code]||"Pup Account verification could not complete. Retry sign-in in this browser. If it keeps failing, use Account recovery or contact support.";
}
export async function signInPupUsername(client,login,password){
 // Provisional-public until the dedicated "Stay signed in for" screen
 // confirms a choice: token tab-only, server policy defaults for now.
 const wasPublic=isPublicSessionMode();
 setPublicSessionMode(true);
 markPendingSessionChoice("signin");
 try{
  const data=await requestPuppyAuth("password-login",{login,password});
  if(!data.access_token||!data.refresh_token)throw new Error("PUP_WEB_SESSION_INVALID");
  const {error}=await client.auth.setSession({
   access_token:data.access_token,refresh_token:data.refresh_token
  });
  if(error)throw new Error("PUP_WEB_SESSION_INVALID");
  return await verifyPuppySession(client,{force:true});
 }catch(e){
  // A failed attempt must not flip an existing session's storage mode
  // or leave the choice screen armed for a later restored session.
  clearPendingSessionChoice();
  setPublicSessionMode(wasPublic);
  throw e;
 }
}

// Apply the choice from the dedicated post-auth screen (or Account ->
// Sessions): convert the server policy, flip storage mode, remember the
// choice, then refresh so the token is rewritten into the now-active
// storage — localStorage only from this moment for non-public choices.
export async function applySessionChoice(client,sessionChoice){
 const choice=normalizeSessionChoice(sessionChoice);
 const wasPublic=isPublicSessionMode();
 const {data:sessionData}=await client.auth.getSession();
 const token=sessionData?.session?.access_token;
 // Capture the refresh token BEFORE flipping storage mode. The auth
 // storage adapter routes reads by the current mode, so a bare
 // refreshSession() after the flip looks for the session in the target
 // storage — which is still empty — and fails with session-missing on
 // every mode-changing conversion (provisional-public sign-in choosing
 // 1/7/30/365, or Account -> Sessions switching public<->persistent).
 // Passing the token explicitly skips that storage read; the refreshed
 // session is then written into the now-active target storage.
 let refreshToken=sessionData?.session?.refresh_token;
 if(!token||!refreshToken)throw new Error("PUP_ACCOUNT_SESSION_REQUIRED");
 const result=await requestPuppyAuth("sessions-duration",{sessionChoice:choice},token);
 // On a mode change, drop any stale session in the TARGET storage
 // first: gotrue loads storage before using the explicit token, and a
 // stale/expired copy there could trigger a doomed refresh/revocation
 // side-effect or be mistaken for the converted session. The live
 // session copy stays untouched in the source storage until verified.
 if(wasPublic!==(choice==="public")){
  try{
   const target=choice==="public"?globalThis.sessionStorage:globalThis.localStorage;
   if(target)for(let i=target.length-1;i>=0;i--){
    const key=target.key(i);
    if(key&&key.includes("auth-token"))target.removeItem(key);
   }
  }catch{}
 }
 setPublicSessionMode(choice==="public");
 rememberSessionChoice(choice);
 let saved=false;
 for(let attempt=0;attempt<2&&!saved;attempt++){
  const {data,error}=await client.auth.refreshSession({refresh_token:refreshToken});
  if(error||!data?.session)break;
  // Rotation: a retry must use the newest refresh token, never replay
  // the one just consumed.
  refreshToken=data.session.refresh_token||refreshToken;
  // Write-then-verify against the RAW target storage, not just
  // getSession(): the encrypted vault falls back to an in-memory copy
  // when a write fails, which would fake success here and then sign
  // the player out on reload after the old copy is cleaned up.
  const {data:check}=await client.auth.getSession();
  let rawSaved=false;
  try{
   const target=choice==="public"?globalThis.sessionStorage:globalThis.localStorage;
   if(target)for(let i=0;i<target.length;i++){
    const key=target.key(i);
    if(key&&key.includes("auth-token")&&target.getItem(key)){rawSaved=true;break;}
   }
  }catch{}
  saved=Boolean(check?.session?.access_token)&&rawSaved;
 }
 if(!saved){
  // Restore the previous mode so the still-valid copy in the old
  // storage stays readable and the player can retry confirm instead
  // of appearing signed out. Cause is unproven here (network, server
  // or storage), so use the honest catalog wording, not storage blame.
  setPublicSessionMode(wasPublic);
  throw new Error("PUP_WEB_SESSION_UNAVAILABLE");
 }
 // Drop the stale copy in the other storage now the target copy is
 // verified: tab-only copy for persistent choices, persistent copy
 // for public (public must leave nothing in localStorage).
 try{
  const store=choice==="public"?globalThis.localStorage:globalThis.sessionStorage;
  if(store)for(let i=store.length-1;i>=0;i--){
   const key=store.key(i);
   if(key&&key.includes("auth-token"))store.removeItem(key);
  }
 }catch{}
 clearPendingSessionChoice();
 return result.session||{public:choice==="public",days:choice==="public"?null:Number(choice),expiresAt:null};
}
