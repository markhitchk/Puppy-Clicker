// Sign-up email verification for Paw IDs.
//
// Website sign-up creates the Supabase Auth user with a synthetic
// internal address (pup-web-<uuid>@accounts.puppyclicker.invalid,
// email_confirm:true) and stores the player's real address only as an
// unverified contact_email, so no confirmation email was ever sent and
// password reset to the real address silently did nothing. Once the
// new player has a session we therefore start verification of the
// address they gave at sign-up through the same mechanism as recovery
// enrollment (RecoveryPage): auth.updateUser({email}) sends the
// branded change-email confirmation, and confirming it makes the
// address the Auth/recovery email. The pup-web-auth status action then
// syncs pup_credential_links to the confirmed address, so username
// password sign-in keeps working.
//
// This only works while Supabase "Secure email change" is OFF: with it
// on, confirmation is also sent to the synthetic internal address,
// which can never be completed.
//
// A verified email is required for every Paw ID (new and existing,
// no skip): the AccountGate email gate holds signed-in users on the
// verification card until recoveryEmail is confirmed. Sending is
// still best-effort — a failed send must never fail sign-up itself;
// the gate catches the account afterwards and offers resend. Every
// entry point here resolves with a result object instead of throwing.
export const EMAIL_VERIFICATION_REDIRECT=
 "https://puppy-clicker.vercel.app/recovery";

const EMAIL_PATTERN=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INTERNAL_SUFFIX="@accounts.puppyclicker.invalid";

export function normalizeContactEmail(value){
 if(typeof value!=="string")return null;
 const email=value.trim().toLowerCase();
 if(!email||email.length>254||!EMAIL_PATTERN.test(email))return null;
 if(email.endsWith(INTERNAL_SUFFIX))return null;
 return email;
}

// Pure trigger decision (injectable for tests). action is "send" only
// when the player actually gave a usable address at sign-up, we have
// a session to send from, and the address is not already the verified
// recovery/Auth email.
export function signupEmailVerificationPlan(
 {email,hasSession=true,currentEmail=null,recoveryEmail=null}={}){
 const normalized=normalizeContactEmail(email);
 if(!normalized){
  const given=typeof email==="string"&&email.trim()!=="";
  return {action:"skip",reason:given?"invalid-email":"no-email",email:null};
 }
 if(!hasSession)return {action:"skip",reason:"no-session",email:normalized};
 const verified=normalizeContactEmail(recoveryEmail)
  ||normalizeContactEmail(currentEmail);
 if(verified===normalized)
  return {action:"skip",reason:"already-verified",email:normalized};
 return {action:"send",reason:"send",email:normalized};
}

// Map Supabase Auth failures to one player-readable message; never
// surface the raw error. The account is already created either way.
export function emailVerificationErrorKind(error){
 const code=String(error?.code||"").toLowerCase();
 const message=String(error?.message||"").toLowerCase();
 const status=Number(error?.status)||0;
 if(code==="email_exists"||code==="user_already_exists"
   ||/already (registered|exists|in use)|email address.*already/.test(message))
  return "already-in-use";
 if(status===429||code.includes("rate_limit")||code==="over_email_send_rate_limit"
   ||/rate limit|too many/.test(message))
  return "rate-limited";
 if(code==="validation_failed"||/invalid.*email|email.*invalid/.test(message))
  return "invalid-email";
 return "unavailable";
}
export function emailVerificationErrorMessage(error,email){
 const kind=typeof error==="string"?error:emailVerificationErrorKind(error);
 const address=email?" "+email:" that address";
 if(kind==="already-in-use")
  return "Your Paw ID is ready, but"+address+" is already used by "
   +"another account, so it cannot be verified here. A verified email "
   +"is required for every Paw ID — verify a different address to continue.";
 if(kind==="rate-limited")
  return "Your Paw ID is ready. Verification emails are limited "
   +"right now, so wait a little while, then resend. A verified email "
   +"is required for every Paw ID before you can continue.";
 if(kind==="invalid-email")
  return "Your Paw ID is ready, but"+address+" does not look like "
   +"a valid email address, so no verification email was sent. A verified "
   +"email is required for every Paw ID — enter a valid address to continue.";
 return "Your Paw ID is ready, but the verification email could "
  +"not be sent. Resend it from the verification step — a verified "
  +"email is required for every Paw ID before you can continue.";
}

// Start (or resend) verification. Never throws. Result status is
// "sent" | "skipped" | "failed", with a player-readable message for
// the post-sign-up notice.
export async function startSignupEmailVerification(client,email,options={}){
 const plan=signupEmailVerificationPlan({email,...options});
 if(plan.action!=="send")
  return {status:"skipped",reason:plan.reason,email:plan.email,message:""};
 if(!client?.auth?.updateUser)
  return {status:"failed",reason:"unavailable",email:plan.email,
   message:emailVerificationErrorMessage("unavailable",plan.email)};
 try{
  const {error}=await client.auth.updateUser({email:plan.email},{
   emailRedirectTo:EMAIL_VERIFICATION_REDIRECT
  });
  if(error)throw error;
  return {status:"sent",reason:"sent",email:plan.email,
   message:"Check your inbox: we sent a verification link to "
    +plan.email+". Confirm it to finish setting up your Paw ID — a "
    +"verified email is required for every Paw ID, and it is where "
    +"password-reset links and security notices go."};
 }catch(error){
  const kind=emailVerificationErrorKind(error);
  return {status:"failed",reason:kind,email:plan.email,
   message:emailVerificationErrorMessage(kind,plan.email)};
 }
}

// Whether the post-sign-up notice should offer a resend button.
// Resending cannot help an address owned by another account.
export function emailVerificationCanResend(result){
 return !!result?.email&&(result.status==="sent"
  ||(result.status==="failed"&&result.reason!=="already-in-use"
   &&result.reason!=="invalid-email"));
}

// Gate-card send helper (RequiredEmailGate): same updateUser
// mechanism and redirect, but messages written for a signed-in
// user held at the required-email gate — no sign-up wording, no
// "keep playing" / optional framing. Never throws; result status
// is "sent" | "failed" with a player-readable message. The
// already-in-use wording stays generic (no account enumeration
// beyond what updateUser itself reveals).
export function requiredEmailErrorMessage(error,email){
 const kind=typeof error==="string"?error:emailVerificationErrorKind(error);
 const address=email?" "+email:" that address";
 if(kind==="already-in-use")
  return "That email cannot be verified for this Paw ID. "
   +"Try a different address — a verified email is required "
   +"for every Paw ID.";
 if(kind==="rate-limited")
  return "Verification emails are limited right now. Wait a "
   +"little while, then resend the verification link.";
 if(kind==="invalid-email")
  return "That does not look like a valid email address. "
   +"Check it and try again.";
 return "The verification email could not be sent. Check your "
  +"connection and try again, or use account recovery for help.";
}
export async function sendRequiredEmailVerification(client,email){
 const normalized=normalizeContactEmail(email);
 if(!normalized)
  return {status:"failed",reason:"invalid-email",email:null,
   message:requiredEmailErrorMessage("invalid-email")};
 if(!client?.auth?.updateUser)
  return {status:"failed",reason:"unavailable",email:normalized,
   message:requiredEmailErrorMessage("unavailable",normalized)};
 try{
  const {error}=await client.auth.updateUser({email:normalized},{
   emailRedirectTo:EMAIL_VERIFICATION_REDIRECT
  });
  if(error)throw error;
  return {status:"sent",reason:"sent",email:normalized,
   message:"Check your inbox: we sent a verification link to "
    +normalized+". Open it to verify this email, then come back "
    +"here and choose \u201cI verified \u2014 check again.\u201d"};
 }catch(error){
  const kind=emailVerificationErrorKind(error);
  return {status:"failed",reason:kind,email:normalized,
   message:requiredEmailErrorMessage(kind,normalized)};
 }
}
