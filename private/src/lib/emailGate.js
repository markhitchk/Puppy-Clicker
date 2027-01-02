// Required verified email gate for Paw ID (Mark, option C:
// required for everyone — new and existing accounts, no
// skip/snooze). Pure decision logic only; the card UI lives in
// account/RequiredEmailGate.jsx and the wiring in AccountGate.
//
// An account passes only with a verified recovery email: the
// confirmed, non-synthetic Supabase Auth email the paw-id-auth
// status action reports as recoveryEmail. A support contact email
// (contactEmail) or a Discord profile email is NOT verified and
// never passes the gate on its own. Banned / under-review
// accounts are never email-gated: their standing screens keep
// precedence, and the status action does not even report a
// recoveryEmail for them.
import {normalizeContactEmail} from "./emailVerification.js";

export const EMAIL_RESEND_COOLDOWN_MS=60000;

// Internal synthetic Auth addresses (both games) can never be a
// verified recovery email, even if one ever leaked into
// recoveryEmail.
const SYNTHETIC_SUFFIXES=[
 "@accounts.puppyclicker.invalid",
 "@accounts.kittyclicker.invalid"
];

export function verifiedRecoveryEmail(account){
 const email=normalizeContactEmail(account?.recoveryEmail);
 if(!email)return null;
 if(SYNTHETIC_SUFFIXES.some(suffix=>email.endsWith(suffix)))
  return null;
 return email;
}

export function hasVerifiedEmail(account){
 return verifiedRecoveryEmail(account)!==null;
}

// True only for a loaded account in good standing with no
// verified recovery email. Status values from paw-id-auth are
// "VERIFIED" | "BANNED" | "REVIEW"; an absent status is treated
// as verified, matching AccountDashboard/SiteAccountMenu (older
// account shapes omit it). Any other status is not email-gated —
// its own standing flow owns the screen.
export function needsVerifiedEmail(account){
 if(!account||typeof account!=="object")return false;
 const status=account.status;
 if(status&&status!=="VERIFIED")return false;
 return !hasVerifiedEmail(account);
}

// Recheck-release decision: after a forced account refresh, the
// gate releases exactly when the fresh account no longer needs a
// verified email. A failed/empty refresh never releases it.
export function emailGateReleased(freshAccount){
 return !!freshAccount&&!needsVerifiedEmail(freshAccount)
  &&hasVerifiedEmail(freshAccount);
}

// Best address to prefill the gate card with: the support contact
// email given at sign-up first, then the Discord profile email.
// Neither is verified — prefill only saves retyping.
export function suggestedGateEmail(account){
 return normalizeContactEmail(account?.contactEmail)
  ||normalizeContactEmail(account?.discordProfile?.email)
  ||"";
}

// Resend cooldown (60s): remaining whole seconds to wait, 0 when
// a resend is allowed. A missing/invalid last-sent time means no
// cooldown is running.
export function resendCooldownSeconds(lastSentAt,now=Date.now()){
 const sent=Number(lastSentAt);
 if(!Number.isFinite(sent)||sent<=0)return 0;
 const remaining=EMAIL_RESEND_COOLDOWN_MS-(Number(now)-sent);
 if(!Number.isFinite(remaining)||remaining<=0)return 0;
 return Math.ceil(remaining/1000);
}

export function canResendVerification(lastSentAt,now=Date.now()){
 return resendCooldownSeconds(lastSentAt,now)===0;
}
