// Pure helpers for the "Verify with Discord DM" account card.
// The browser only ever talks to paw-id-auth; the bot URL and its
// secret stay server-side in the Edge Function.

export function dmVerifyErrorMessage(code){
 switch(String(code||"")){
  case "DISCORD_NOT_LINKED":
   return "Link your Discord account first (Discord account card above), then try again.";
  case "DM_FAILED":
   return "The Paw ID bot could not DM you. Open Discord, allow direct messages from server members, then try again.";
  case "VERIFY_RATE_LIMITED":
  case "RATE_LIMITED":
   return "Too many verification attempts. Wait a few minutes, then try again.";
  case "VERIFICATION_MISMATCH":
   return "That verification belongs to a different account. Start a new one.";
  case "VERIFICATION_ID_INVALID":
   return "That verification link expired. Start a new one.";
  case "PAW_BOT_NOT_CONFIGURED":
  case "PAW_BOT_UNAVAILABLE":
   return "Discord DM verification is temporarily unavailable. Please try again shortly.";
  case "PUP_ACCOUNT_SESSION_REQUIRED":
  case "PUP_AUTH_REQUIRED":
   return "Your session expired. Sign in again, then retry.";
  default:
   return "Could not start Discord DM verification. Please try again.";
 }
}

// Poll every ~2s, backing off gently so a 10-minute window does not
// hammer paw-id-auth. attempt is 0-based.
export function dmVerifyPollDelay(attempt){
 const delays=[2000,2000,2000,3000,4000,5000];
 return delays[Math.min(Math.max(attempt|0,0),delays.length-1)];
}

export function normalizeDmVerifyStatus(data){
 const status=String(data?.status||"").toLowerCase();
 if(status==="confirmed"||status==="verified")return "confirmed";
 if(status==="expired")return "expired";
 if(status==="pending")return "pending";
 return "unknown";
}

export function dmVerifySecondsLeft(expiresAt,now=Date.now()){
 const end=Date.parse(expiresAt||"");
 if(!Number.isFinite(end))return null;
 return Math.max(0,Math.round((end-now)/1000));
}

export function formatDmVerifyCountdown(seconds){
 if(seconds===null||seconds===undefined)return "";
 const m=Math.floor(seconds/60),s=seconds%60;
 return m+":"+String(s).padStart(2,"0");
}

// "Dec 31, 2026" for the persisted verified timestamp; "" when the
// account has no (parseable) DM verification on record.
export function formatDmVerifiedDate(verifiedAt){
 const t=Date.parse(verifiedAt||"");
 if(!Number.isFinite(t))return "";
 // Shown in the player's own time zone, with the time, so a DM
 // confirmed late in the evening is not dated a day off.
 return new Date(t).toLocaleString(undefined,
  {month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"});
}
