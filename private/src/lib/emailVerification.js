// Sign-up email verification for Pup Accounts.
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
// Verification is best-effort by design: it must never fail or block
// sign-up, playing, or the Stay-signed-in screen. Every entry point
// here resolves with a result object instead of throwing.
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
  return "Your Pup Account is ready, but"+address+" is already used by "
   +"another account, so it cannot be verified for password reset here. "
   +"You can verify a different address any time from Account recovery.";
 if(kind==="rate-limited")
  return "Your Pup Account is ready. Verification emails are limited "
   +"right now, so wait a little while, then resend from Account "
   +"recovery to enable password reset.";
 if(kind==="invalid-email")
  return "Your Pup Account is ready, but"+address+" does not look like "
   +"a valid email address, so no verification email was sent. You can "
   +"verify an address any time from Account recovery.";
 return "Your Pup Account is ready, but the verification email could "
  +"not be sent. You can resend it any time from Account recovery — "
  +"verifying your email is what enables password reset.";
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
    +plan.email+". Confirm it to enable password reset for your Pup "
    +"Account. You can keep playing either way."};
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
