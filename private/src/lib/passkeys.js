// Puppy Clicker passkeys via the custom paw-id-passkey Edge
// Function -- the same verifier Kitty Tap uses (Mark approved
// moving Puppy Clicker onto it 2026-12-31).
//
// Passkeys are per-site: this site's RP ID is
// puppy-clicker.vercel.app, Kitty Tap's is kittytap.vercel.app,
// and a passkey for one cannot sign in on the other. Players
// register one per site for the same Paw ID. The function verifies
// ceremonies server-side (SimpleWebAuthn), stores credentials in
// paw_id_passkeys, and mints the same magic-link token_hash shape
// Discord sign-in returns, so session gates are identical.
//
// Old Supabase-native Puppy Clicker passkeys cannot be migrated
// (Supabase never exposes their public keys), so they no longer
// sign anyone in. They are still listed (source:"legacy", via the
// experimental client API kept in lib/supabase.js) purely so
// players can see and remove them, then add a new Puppy Clicker
// passkey here.
import {isPublicSessionMode,setPublicSessionMode,
 markPendingSessionChoice,clearPendingSessionChoice} from "./sessionDuration.js";
import {puppyService} from "./supabaseConfig.js";
import {getActivitySessionId} from "./webActivity.js";

export const PASSKEY_ORIGIN="https://puppy-clicker.vercel.app";
export const PASSKEY_RP_ID="puppy-clicker.vercel.app";
const PASSKEY_URL=puppyService.url+"/functions/v1/paw-id-passkey";

async function passkeyRequest(action,payload={},accessToken=null){
 let response;
 try{
  response=await fetch(PASSKEY_URL,{method:"POST",headers:{
   "Content-Type":"application/json","apikey":puppyService.key,
   "x-pup-session-id":getActivitySessionId()||"",
   "x-pup-path":globalThis.location?.pathname||"/account",
   ...(accessToken?{Authorization:"Bearer "+accessToken}:{})
  },cache:"no-store",body:JSON.stringify({action,...payload})});
 }catch{throw passkeyError({code:"PASSKEY_UNAVAILABLE"});}
 let result={};try{result=await response.json();}catch{}
 if(!response.ok||result.error)
  throw passkeyError({code:result.error||"PASSKEY_UNAVAILABLE"});
 return result;
}
async function sessionToken(client){
 const {data}=await client.auth.getSession();
 const token=data?.session?.access_token;
 if(!token)throw passkeyError({code:"PASSKEY_AUTH_REQUIRED"});
 return token;
}
// base64url <-> ArrayBuffer for the native WebAuthn API (no extra
// browser dependency; options/response shapes match SimpleWebAuthn).
export function b64urlToBuffer(text){
 const pad="=".repeat((4-text.length%4)%4);
 const raw=atob(text.replace(/-/g,"+").replace(/_/g,"/")+pad);
 return Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer;
}
export function bufferToB64url(buffer){
 return btoa(String.fromCharCode(...new Uint8Array(buffer)))
  .replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
export function creationOptionsToNative(options){
 return {...options,challenge:b64urlToBuffer(options.challenge),
  user:{...options.user,id:b64urlToBuffer(options.user.id)},
  excludeCredentials:(options.excludeCredentials||[]).map(c=>
   ({...c,id:b64urlToBuffer(c.id)}))};
}
export function requestOptionsToNative(options){
 return {...options,challenge:b64urlToBuffer(options.challenge),
  allowCredentials:(options.allowCredentials||[]).map(c=>
   ({...c,id:b64urlToBuffer(c.id)}))};
}
export function credentialToJSON(credential){
 const response=credential.response;
 const json={id:credential.id,rawId:bufferToB64url(credential.rawId),
  type:credential.type,
  clientExtensionResults:credential.getClientExtensionResults?.()||{},
  response:{clientDataJSON:bufferToB64url(response.clientDataJSON)}};
 if(response.attestationObject)
  json.response.attestationObject=bufferToB64url(response.attestationObject);
 if(response.authenticatorData)
  json.response.authenticatorData=bufferToB64url(response.authenticatorData);
 if(response.signature)json.response.signature=bufferToB64url(response.signature);
 if(response.userHandle)json.response.userHandle=bufferToB64url(response.userHandle);
 if(typeof response.getTransports==="function")
  json.response.transports=response.getTransports();
 if(typeof credential.getClientExtensionResults==="function")
  json.authenticatorAttachment=credential.authenticatorAttachment||undefined;
 return json;
}

// Pure support check (injectable for tests). reason is one of
// "ok" | "wrong-origin" | "unsupported".
export function passkeySupport({origin,secureContext,hasPublicKeyCredential,hasCredentials}={}){
 if(origin!==PASSKEY_ORIGIN)return {supported:false,reason:"wrong-origin"};
 if(!secureContext||!hasPublicKeyCredential||!hasCredentials)
  return {supported:false,reason:"unsupported"};
 return {supported:true,reason:"ok"};
}
export function currentPasskeySupport(){
 return passkeySupport({
  origin:globalThis.location?.origin,
  secureContext:globalThis.isSecureContext===true,
  hasPublicKeyCredential:typeof globalThis.PublicKeyCredential!=="undefined",
  hasCredentials:typeof globalThis.navigator?.credentials?.get==="function"
   &&typeof globalThis.navigator?.credentials?.create==="function"
 });
}
export function passkeySupportMessage(support){
 if(support?.reason==="wrong-origin")
  return "Puppy Clicker passkeys work at puppy-clicker.vercel.app. Sign in there to use or add a passkey, or use your password or Discord here. (Kitty Tap has its own passkeys at kittytap.vercel.app.)";
 if(support?.reason==="unsupported")
  return "This browser does not support passkeys. Use your Paw ID username and password, or Discord, instead.";
 return "";
}

// Supabase returns machine codes (error.code); the browser ceremony
// itself rejects with DOMException names (NotAllowedError when the
// player cancels or no matching passkey exists). @supabase/auth-js
// wraps ceremony rejections in a WebAuthnError whose code is an
// ERROR_* string and whose name keeps the original DOMException name
// (cause holds the DOMException). Map all three shapes to one
// player-readable message. Ceremony failures also carry a short
// diagnostic suffix (error name + code only — never tokens, credential
// IDs, or raw payloads) so a player can report exactly what their
// device said; server-code messages stay clean.
const PASSKEY_MESSAGES={
 passkey_disabled:"Old Puppy Clicker passkeys are no longer used for sign-in. Sign in with your Paw ID username and password, or Discord, then add a new passkey in Account → Security.",
 webauthn_credential_not_found:"No passkey for this Paw ID was found on this device. Sign in with your password or Discord, then add a passkey in Account → Security.",
 webauthn_credential_exists:"This device already has a passkey for your Paw ID.",
 webauthn_challenge_expired:"That passkey request expired. Try again.",
 webauthn_challenge_not_found:"That passkey request expired. Try again.",
 webauthn_verification_failed:"That passkey could not be verified. Try again, or sign in with your password or Discord.",
 too_many_passkeys:"This Paw ID already has the maximum number of passkeys. Remove one below before adding another.",
 email_not_confirmed:"This account's email is not confirmed, so passkeys are unavailable for it. Use your password or Discord, or contact support.",
 phone_not_confirmed:"This account's phone is not confirmed, so passkeys are unavailable for it. Use your password or Discord, or contact support.",
 user_banned:"This Paw ID is restricted. Sign in with your password or Discord to view your account standing.",
 NotAllowedError:"Passkey sign-in was cancelled, or no Puppy Clicker passkey was found on this device. If you added a passkey before they moved, sign in with your password or Discord and add a new one in Account → Security. Try again, or use your password or Discord.",
 AbortError:"Passkey sign-in was cancelled. Try again, or use your password or Discord.",
 InvalidStateError:"This device already has a passkey for your Paw ID.",
 SecurityError:"This browser could not use your Paw ID passkey on Puppy Clicker. Update Chrome (128 or newer), or sign in with your password or Discord. Your Kitty Tap passkey still works at kittytap.vercel.app.",
 ConstraintError:"This device could not create a passkey that meets Puppy Clicker's requirements. Make sure a fingerprint, face, or PIN screen lock is set up, then try again in an up-to-date Chrome.",
 NotSupportedError:"This browser or device does not support the kind of passkey Puppy Clicker needs. Try an up-to-date Chrome, or use your password or Discord.",
 UnknownError:"Your device could not finish creating the passkey. Try again, and if it keeps happening, update Chrome and Google Play services, or save the passkey to Google Password Manager.",
 // @supabase/auth-js WebAuthnError codes (ceremony failures).
 ERROR_CEREMONY_ABORTED:"Passkey sign-in was cancelled. Try again, or use your password or Discord.",
 ERROR_INVALID_DOMAIN:"This browser could not use your Paw ID passkey on Puppy Clicker. Update Chrome (128 or newer), or sign in with your password or Discord. Your Kitty Tap passkey still works at kittytap.vercel.app.",
 ERROR_INVALID_RP_ID:"This browser could not use your Paw ID passkey on Puppy Clicker. Update Chrome (128 or newer), or sign in with your password or Discord. Your Kitty Tap passkey still works at kittytap.vercel.app.",
 ERROR_INVALID_USER_ID_LENGTH:"Something is wrong with this Paw ID's passkey setup. Use your password or Discord, or contact support.",
 ERROR_MALFORMED_PUBKEYCREDPARAMS:"Something is wrong with Puppy Clicker's passkey setup. Use your password or Discord, or contact support.",
 ERROR_AUTHENTICATOR_GENERAL_ERROR:"Your device could not finish creating the passkey. Try again, and if it keeps happening, update Chrome and Google Play services, or save the passkey to Google Password Manager.",
 ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT:"This device or browser can't create the kind of passkey Puppy Clicker needs for sign-in. Try an up-to-date Chrome with Google Password Manager, or use your password or Discord.",
 ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT:"Puppy Clicker passkeys need fingerprint, face, or PIN verification. Set up a screen lock on this device, then try again.",
 ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED:"This device already has a passkey for your Paw ID.",
 ERROR_AUTHENTICATOR_NO_SUPPORTED_PUBKEYCREDPARAMS_ALG:"This browser or device does not support the kind of passkey Puppy Clicker needs. Try an up-to-date Chrome, or use your password or Discord.",
 ERROR_AUTO_REGISTER_USER_VERIFICATION_FAILURE:"Your device could not verify you with fingerprint, face, or PIN. Try again, or use your password or Discord.",
 ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY:"Passkey sign-in was cancelled, or no Puppy Clicker passkey was found on this device. If you added a passkey before they moved, sign in with your password or Discord and add a new one in Account → Security. Try again, or use your password or Discord.",
 PUP_PASSKEY_WRONG_ORIGIN:"Paw ID passkeys work at puppy-clicker.vercel.app and kittytap.vercel.app. Sign in on one of those sites to use or add a passkey.",
 PUP_PASSKEY_UNSUPPORTED:"This browser does not support passkeys. Use your Paw ID username and password, or Discord, instead.",
 PASSKEY_UNAVAILABLE:"Puppy Clicker passkeys are temporarily unavailable. Try again, or use your password or Discord.",
 PASSKEY_RATE_LIMIT:"Too many passkey attempts right now. Wait a few minutes, or use your password or Discord.",
 PASSKEY_CHALLENGE_EXPIRED:"That passkey request expired. Try again.",
 PASSKEY_SIGNIN_INVALID:"No Puppy Clicker passkey for this Paw ID was found, or it could not be verified. Sign in with your password or Discord, then add a new passkey in Account → Security. (Passkeys added before the move, and Kitty Tap passkeys, cannot sign in here.)",
 PASSKEY_REGISTER_INVALID:"That passkey could not be added. Try again, or keep using your password or Discord.",
 PASSKEY_ALREADY_REGISTERED:"This device already has a Puppy Clicker passkey for your Paw ID.",
 PASSKEY_LIMIT_REACHED:"This Paw ID already has the maximum number of Puppy Clicker passkeys. Remove one below before adding another.",
 PASSKEY_AUTH_REQUIRED:"Sign in to your Paw ID first, then add a Puppy Clicker passkey.",
 PASSKEY_ACCOUNT_NOT_AVAILABLE:"This Paw ID is unavailable. Contact Puppy Clicker support.",
 PASSKEY_LEGAL_REQUIRED:"Open Puppy Clicker on Android and accept the current terms and privacy policy, then retry here.",
 PASSKEY_NOT_FOUND:"That passkey was already removed.",
 PUP_PASSKEY_NO_SESSION:"Passkey sign-in did not create a session. Try again, or use your password or Discord."
};
// Only short identifier-shaped tokens may appear in the diagnostic
// suffix; anything else (messages, payloads, IDs with odd characters)
// is dropped rather than shown.
const SAFE_DIAGNOSTIC_TOKEN=/^[A-Za-z][A-Za-z0-9_.-]{0,80}$/;
function safeToken(value){
 return typeof value==="string"&&SAFE_DIAGNOSTIC_TOKEN.test(value)
  &&value!=="Error"?value:"";
}
function errorCandidates(error){
 const cause=error?.cause;
 return [error?.code,error?.name,cause?.code,cause?.name,
  error?.passkeyCode,error?.message,cause?.message]
  .filter(v=>typeof v==="string"&&v);
}
export function passkeyErrorCode(error){
 const candidates=errorCandidates(error);
 // ERROR_PASSTHROUGH_* means auth-js could not classify the ceremony
 // rejection; the DOMException name (NotAllowedError etc.) says more,
 // so prefer any other mapped candidate over it.
 const mapped=candidates.filter(c=>c in PASSKEY_MESSAGES);
 const specific=mapped.find(c=>c!=="ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY");
 if(specific)return specific;
 if(mapped.length)return mapped[0];
 return candidates[0]||"";
}
// "(NotAllowedError / ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY)" — name and
// code only, deduplicated, identifier-shaped or omitted entirely.
export function passkeyDiagnostic(error){
 if(typeof error?.passkeyDiagnostic==="string"&&error.passkeyDiagnostic)
  return error.passkeyDiagnostic;
 const cause=error?.cause;
 const parts=[safeToken(error?.name),safeToken(error?.code),
  safeToken(cause?.name),safeToken(cause?.code)]
  .filter((v,i,a)=>v&&a.indexOf(v)===i);
 return parts.length?"("+parts.join(" / ")+")":"";
}
function isCeremonyError(error,code){
 return code.startsWith("ERROR_")
  ||/^(NotAllowed|Abort|InvalidState|Security|Constraint|NotSupported|Unknown)Error$/.test(code)
  ||safeToken(error?.code).startsWith("ERROR_");
}
export function passkeyErrorMessage(error){
 const code=passkeyErrorCode(error);
 const message=PASSKEY_MESSAGES[code]
  ||"Passkey sign-in could not complete. Try again, or use your password or Discord.";
 // Ceremony and unmapped failures get the diagnostic suffix so the
 // exact device error can be reported; known server codes do not.
 if(PASSKEY_MESSAGES[code]&&!isCeremonyError(error,code))return message;
 const diagnostic=passkeyDiagnostic(error);
 return diagnostic?message+" "+diagnostic:message;
}
function passkeyError(error){
 const code=passkeyErrorCode(error);
 const wrapped=new Error(code||"PUP_PASSKEY_FAILED");
 wrapped.passkeyCode=code;
 const diagnostic=passkeyDiagnostic(error);
 if(diagnostic)wrapped.passkeyDiagnostic=diagnostic;
 return wrapped;
}
function requirePasskeySupport(support){
 if(support.supported)return;
 throw passkeyError({code:support.reason==="wrong-origin"
  ?"PUP_PASSKEY_WRONG_ORIGIN":"PUP_PASSKEY_UNSUPPORTED"});
}

// Sign in with a discoverable Puppy Clicker passkey, then run the exact
// same gates as password/Discord sign-in: provisional-public token
// storage, the pending "Stay signed in for" choice, and server
// verification of the Paw ID link (verifySession).
export async function signInWithPupPasskey(client,verifySession,
 {support=currentPasskeySupport(),credentials=globalThis.navigator?.credentials}={}){
 requirePasskeySupport(support);
 const wasPublic=isPublicSessionMode();
 setPublicSessionMode(true);
 markPendingSessionChoice("signin");
 try{
  const {options,challengeId}=await passkeyRequest("auth-options");
  let credential;
  try{credential=await credentials.get(
   {publicKey:requestOptionsToNative(options)});}
  catch(e){throw passkeyError(e);}
  if(!credential)throw passkeyError({code:"NotAllowedError"});
  const data=await passkeyRequest("auth-verify",
   {challengeId,response:credentialToJSON(credential)});
  if(!data.token_hash||data.otp_type!=="magiclink")
   throw passkeyError({code:"PUP_PASSKEY_NO_SESSION"});
  const {error}=await client.auth.verifyOtp(
   {token_hash:data.token_hash,type:"magiclink"});
  if(error)throw passkeyError({code:"PUP_PASSKEY_NO_SESSION"});
  return await verifySession(client,{force:true});
 }catch(e){
  clearPendingSessionChoice();
  setPublicSessionMode(wasPublic);
  throw e;
 }
}

// Register a Puppy Clicker passkey for the already signed-in Paw ID
// (Account → Security). Returns the new passkey's metadata.
export async function registerPupPasskey(client,
 {support=currentPasskeySupport(),credentials=globalThis.navigator?.credentials,name}={}){
 requirePasskeySupport(support);
 const token=await sessionToken(client);
 const {options,challengeId}=await passkeyRequest("register-options",{},token);
 let credential;
 try{credential=await credentials.create(
  {publicKey:creationOptionsToNative(options)});}
 catch(e){throw passkeyError(e);}
 if(!credential)throw passkeyError({code:"NotAllowedError"});
 const data=await passkeyRequest("register-verify",
  {challengeId,response:credentialToJSON(credential),name},token);
 return data.passkey;
}
// All of this Paw ID's passkeys for the Account page: custom
// passkeys for BOTH sites (scope:"all", labelled by rp_id/source
// "puppy"/"kitty") plus old Supabase-native ones (source:"legacy")
// so they can be removed. Legacy listing is best-effort: if the
// experimental API fails (e.g. Supabase passkeys later disabled),
// the custom list still shows. Only if both fail does this throw.
export async function listPupPasskeys(client){
 const token=await sessionToken(client);
 const [custom,legacy]=await Promise.allSettled([
  passkeyRequest("list",{scope:"all"},token).then(data=>
   Array.isArray(data.passkeys)?data.passkeys:[]),
  listLegacyPasskeys(client)]);
 if(custom.status==="rejected"&&legacy.status==="rejected")
  throw custom.reason;
 const customList=custom.status==="fulfilled"?custom.value:[];
 const legacyList=legacy.status==="fulfilled"?legacy.value:[];
 const rank=p=>p.source==="puppy"?0:p.source==="kitty"?1:2;
 return [...customList,...legacyList]
  .sort((a,b)=>rank(a)-rank(b)
   ||String(a.created_at||"").localeCompare(String(b.created_at||"")));
}
async function listLegacyPasskeys(client){
 let result;
 try{result=await client.auth.passkey.list();}
 catch(e){throw passkeyError(e);}
 const {data,error}=result||{};
 if(error)throw passkeyError(error);
 return (Array.isArray(data)?data:[]).map(p=>
  ({...p,source:"legacy",rp_id:"puppy-clicker.vercel.app"}));
}
// Accepts the passkey object from listPupPasskeys, or (id, source).
// Legacy rows route to Supabase's delete; custom rows (either site)
// go through the function, which only deletes the caller's own.
export async function deletePupPasskey(client,passkeyOrId,source){
 const passkeyId=typeof passkeyOrId==="object"&&passkeyOrId!==null
  ?passkeyOrId.id:passkeyOrId;
 const kind=source||(typeof passkeyOrId==="object"&&passkeyOrId!==null
  ?passkeyOrId.source:undefined)||"puppy";
 if(kind==="legacy"){
  let result;
  try{result=await client.auth.passkey.delete({passkeyId});}
  catch(e){throw passkeyError(e);}
  const {error}=result||{};
  if(error)throw passkeyError(error);
  return;
 }
 const token=await sessionToken(client);
 await passkeyRequest("remove",{passkeyId},token);
}
