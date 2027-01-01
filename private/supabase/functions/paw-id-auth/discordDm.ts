// Pure helpers for Discord DM sign-in / create-account verification
// (actions discord-dm-signin-*, discord-dm-signup-* in web.ts).
// No Deno/Supabase imports here so private/tests can unit-test the
// anti-enumeration shapes, token binding and rate-limit decisions
// under plain Node. The stateful handler lives in web.ts, which owns
// the account gates, the bot bridge and session minting.
//
// Security model:
// - The browser only ever holds an opaque verificationId (our
//   challenge row UUID, identical shape for real and decoy rows)
//   plus a 32-byte browserToken returned exactly once. Only the
//   token's SHA-256 hash is stored; status calls must present the
//   token, so a leaked/guessed verificationId alone is useless and
//   the Discord user confirming in DM cannot be hijacked by another
//   browser that merely knows the Paw ID username.
// - Start responses are byte-for-byte the same shape whether the
//   account exists, has Discord linked, or neither (decoy rows
//   simply expire). Nothing in the response reveals which case hit.
// - Challenges are single-use and expire in 10 minutes, matching
//   the bot's DM confirm window.
import {createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {Buffer} from "node:buffer";

export const DM_CHALLENGE_TTL_MS=10*60*1000;
export const DM_SIGNUP_TOKEN_TTL_MS=10*60*1000;
export const DM_RATE_WINDOW_MS=10*60*1000;
// Per-IP cap across both purposes; per-subject cap (username for
// sign-in, Discord ID for signup) so one account cannot be DM-spammed
// from many IPs either. Decoy rows count too: probing is not free.
export const DM_RATE_LIMITS={ip:5,subject:3};

export const DM_SIGNIN_MESSAGE=
 "If that account has Discord linked, check your Discord DMs and tap "+
 "\u201cYes, this is me\u201d in the Paw ID bot message.";
export const DM_SIGNUP_MESSAGE=
 "If that Discord ID can receive DMs from Paw ID, check your Discord "+
 "DMs and tap \u201cYes, this is me\u201d in the Paw ID bot message.";

export function sha256Hex(text){
 return createHash("sha256").update(String(text)).digest("hex");
}
// Namespaced hashes: rate-limit subjects and IPs are never stored raw
// in the challenge table, and a hash from this table cannot be
// correlated with hashes minted for other purposes.
export function dmIpHash(ip){
 return sha256Hex("paw-id-dm-ip:"+(ip||"unknown"));
}
export function dmSubjectHash(purpose,subject){
 return sha256Hex("paw-id-dm-subject:"+purpose+":"+
  String(subject||"").trim().toLowerCase());
}
export function newBrowserToken(){
 return randomBytes(32).toString("base64url");
}
export function dmTokenHash(token){
 return sha256Hex("paw-id-dm-token:"+String(token||""));
}
// Constant-time compare of the presented token's hash against the
// stored hash. Malformed input is simply a mismatch, never a throw,
// so status can answer with the same generic "expired" for every
// failure mode (unknown id, wrong token, decoy, replay).
export function dmTokenMatches(presented,storedHash){
 if(typeof presented!=="string"||!presented||presented.length>200)
  return false;
 if(typeof storedHash!=="string"||!/^[0-9a-f]{64}$/.test(storedHash))
  return false;
 const actual=Buffer.from(dmTokenHash(presented),"hex");
 const expected=Buffer.from(storedHash,"hex");
 return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
export function dmRateLimitExceeded({ipCount,subjectCount}){
 return (ipCount||0)>=DM_RATE_LIMITS.ip||
  (subjectCount||0)>=DM_RATE_LIMITS.subject;
}
// The one and only start-response shape, real or decoy.
export function dmStartResponse({purpose,verificationId,browserToken,expiresAt}){
 return {verificationId,browserToken,expiresAt,
  message:purpose==="signup"?DM_SIGNUP_MESSAGE:DM_SIGNIN_MESSAGE};
}
// Classify a challenge row for status: anything other than a live,
// unused row is the generic "expired" (used rows included, so a
// replayed status call can never mint a second session/token).
export function dmChallengeState(row,now=Date.now()){
 if(!row||row.used_at)return "expired";
 if(!(Date.parse(row.expires_at)>now))return "expired";
 return "pending";
}
