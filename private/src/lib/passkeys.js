// Passkey (WebAuthn) sign-in for Pup Accounts, via Supabase Auth's
// experimental passkey API (@supabase/supabase-js >= 2.105; the client
// opt-in lives in lib/supabase.js).
//
// Passkeys are cryptographically bound to the Relying Party ID set in
// the Supabase dashboard: puppy-clicker.vercel.app, with the single
// allowed origin below. They therefore only work on the production
// domain — never on preview deployments or localhost — so every entry
// point here checks the origin first and explains itself instead of
// letting the browser throw a raw WebAuthn error.
import {isPublicSessionMode,setPublicSessionMode,
 markPendingSessionChoice,clearPendingSessionChoice} from "./sessionDuration.js";

export const PASSKEY_ORIGIN="https://puppy-clicker.vercel.app";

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
  return "Passkeys only work at puppy-clicker.vercel.app. Sign in there to use or add a passkey.";
 if(support?.reason==="unsupported")
  return "This browser does not support passkeys. Use your Pup username and password, or Discord, instead.";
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
 passkey_disabled:"Passkey sign-in is not turned on for Puppy Clicker yet. Use your Pup username and password, or Discord, instead.",
 webauthn_credential_not_found:"No passkey for this Pup Account was found on this device. Sign in with your password or Discord, then add a passkey in Account → Security.",
 webauthn_credential_exists:"This device already has a passkey for your Pup Account.",
 webauthn_challenge_expired:"That passkey request expired. Try again.",
 webauthn_challenge_not_found:"That passkey request expired. Try again.",
 webauthn_verification_failed:"That passkey could not be verified. Try again, or sign in with your password or Discord.",
 too_many_passkeys:"This Pup Account already has the maximum number of passkeys. Remove one below before adding another.",
 email_not_confirmed:"This account's email is not confirmed, so passkeys are unavailable for it. Use your password or Discord, or contact support.",
 phone_not_confirmed:"This account's phone is not confirmed, so passkeys are unavailable for it. Use your password or Discord, or contact support.",
 user_banned:"This Pup Account is restricted. Sign in with your password or Discord to view your account standing.",
 NotAllowedError:"Passkey sign-in was cancelled, or no passkey for Puppy Clicker was found on this device. Try again, or use your password or Discord.",
 AbortError:"Passkey sign-in was cancelled. Try again, or use your password or Discord.",
 InvalidStateError:"This device already has a passkey for your Pup Account.",
 SecurityError:"Passkeys only work at puppy-clicker.vercel.app. Sign in there to use or add a passkey.",
 ConstraintError:"This device could not create a passkey that meets Puppy Clicker's requirements. Make sure a fingerprint, face, or PIN screen lock is set up, then try again in an up-to-date Chrome.",
 NotSupportedError:"This browser or device does not support the kind of passkey Puppy Clicker needs. Try an up-to-date Chrome, or use your password or Discord.",
 UnknownError:"Your device could not finish creating the passkey. Try again, and if it keeps happening, update Chrome and Google Play services, or save the passkey to Google Password Manager.",
 // @supabase/auth-js WebAuthnError codes (ceremony failures).
 ERROR_CEREMONY_ABORTED:"Passkey sign-in was cancelled. Try again, or use your password or Discord.",
 ERROR_INVALID_DOMAIN:"Passkeys only work at puppy-clicker.vercel.app. Sign in there to use or add a passkey.",
 ERROR_INVALID_RP_ID:"Passkeys only work at puppy-clicker.vercel.app. Sign in there to use or add a passkey.",
 ERROR_INVALID_USER_ID_LENGTH:"Something is wrong with this Pup Account's passkey setup. Use your password or Discord, or contact support.",
 ERROR_MALFORMED_PUBKEYCREDPARAMS:"Something is wrong with Puppy Clicker's passkey setup. Use your password or Discord, or contact support.",
 ERROR_AUTHENTICATOR_GENERAL_ERROR:"Your device could not finish creating the passkey. Try again, and if it keeps happening, update Chrome and Google Play services, or save the passkey to Google Password Manager.",
 ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT:"This device or browser can't create the kind of passkey Puppy Clicker needs for sign-in. Try an up-to-date Chrome with Google Password Manager, or use your password or Discord.",
 ERROR_AUTHENTICATOR_MISSING_USER_VERIFICATION_SUPPORT:"Puppy Clicker passkeys need fingerprint, face, or PIN verification. Set up a screen lock on this device, then try again.",
 ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED:"This device already has a passkey for your Pup Account.",
 ERROR_AUTHENTICATOR_NO_SUPPORTED_PUBKEYCREDPARAMS_ALG:"This browser or device does not support the kind of passkey Puppy Clicker needs. Try an up-to-date Chrome, or use your password or Discord.",
 ERROR_AUTO_REGISTER_USER_VERIFICATION_FAILURE:"Your device could not verify you with fingerprint, face, or PIN. Try again, or use your password or Discord.",
 ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY:"Passkey sign-in was cancelled, or no passkey for Puppy Clicker was found on this device. Try again, or use your password or Discord.",
 PUP_PASSKEY_WRONG_ORIGIN:"Passkeys only work at puppy-clicker.vercel.app. Sign in there to use or add a passkey.",
 PUP_PASSKEY_UNSUPPORTED:"This browser does not support passkeys. Use your Pup username and password, or Discord, instead.",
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

// Sign in with a discoverable passkey, then run the exact same gates
// as password/Discord sign-in: provisional-public token storage, the
// pending "Stay signed in for" choice, and server verification of the
// Pup Account link (verifySession). A Supabase session on its own
// never grants access. On any failure or cancellation the pending
// marker is cleared and the previous storage mode restored, so a
// failed attempt cannot flip an existing session's storage mode.
export async function signInWithPupPasskey(client,verifySession,
 {support=currentPasskeySupport()}={}){
 requirePasskeySupport(support);
 const wasPublic=isPublicSessionMode();
 setPublicSessionMode(true);
 markPendingSessionChoice("signin");
 try{
  // The browser ceremony can also reject outright (DOMException
  // NotAllowedError on cancel) instead of returning {error}.
  let result;
  try{result=await client.auth.signInWithPasskey();}
  catch(e){throw passkeyError(e);}
  const {data,error}=result||{};
  if(error)throw passkeyError(error);
  if(!data?.session||!data?.user)throw passkeyError({code:"PUP_PASSKEY_NO_SESSION"});
  return await verifySession(client,{force:true});
 }catch(e){
  clearPendingSessionChoice();
  setPublicSessionMode(wasPublic);
  throw e;
 }
}

// Register a passkey for the already signed-in Pup Account
// (Account → Security). Returns the new passkey's metadata
// ({id, friendly_name, created_at}).
export async function registerPupPasskey(client,
 {support=currentPasskeySupport()}={}){
 requirePasskeySupport(support);
 let result;
 try{result=await client.auth.registerPasskey();}
 catch(e){throw passkeyError(e);}
 const {data,error}=result||{};
 if(error)throw passkeyError(error);
 return data;
}
export async function listPupPasskeys(client){
 let result;
 try{result=await client.auth.passkey.list();}
 catch(e){throw passkeyError(e);}
 const {data,error}=result||{};
 if(error)throw passkeyError(error);
 return Array.isArray(data)?data:[];
}
export async function deletePupPasskey(client,passkeyId){
 let result;
 try{result=await client.auth.passkey.delete({passkeyId});}
 catch(e){throw passkeyError(e);}
 const {error}=result||{};
 if(error)throw passkeyError(error);
}
