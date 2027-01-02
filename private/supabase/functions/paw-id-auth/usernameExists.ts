// Pure helpers for the paw-id-auth "username-exists" action
// (Mark, 2027-01-01): the sign-in tabs on Puppy Clicker and Kitty
// Tap ask, while a Paw ID username is being typed, whether that
// username has an account, so a missing username can offer
// "Create account" instead of failing sign-in first. The stateful
// handler lives in web.ts; this module has no Deno/Supabase imports
// so private/tests can unit-test the normalization and the
// rate-limit window under plain Node.
//
// Contract: {action:"username-exists",username} -> {exists:boolean}
// and nothing else — no account fields, no status, no hint beyond
// the boolean the feature exists to show. The action never posts to
// #auth-log and never writes an activity row (index.ts skips the
// notify/audit path for it entirely).
import {DM_RATE_WINDOW_MS,dmIpHash} from "./discordDm.ts";

// Same shape sign-in and register require for a Paw ID username
// (password-login's login pattern in web.ts).
export const USERNAME_EXISTS_PATTERN=/^[A-Za-z0-9_-]{3,20}$/;

// Normalize like sign-in: the clients trim before sending, the
// server trims again, and the account lookup is case-insensitive
// (ilike), exactly like accountForCredentials. A value that cannot
// be a Paw ID username cannot have an account, so it normalizes to
// null and the handler answers {exists:false} without a lookup.
export function normalizeUsernameExistsInput(value:unknown):string|null{
 if(typeof value!=="string")return null;
 const username=value.trim();
 return USERNAME_EXISTS_PATTERN.test(username)?username:null;
}

// ilike treats _ and % as wildcards; usernames may contain _.
// Escape them (and the escape character) so "harleyt_" only ever
// matches the literal username, never a one-character-off account.
// Same escaping web-activity.ts uses for its login-hint lookup.
export function escapeUsernameIlike(username:string):string{
 return username.replace(/[_%\\]/g,"\\$&");
}

// Abuse brake for an unauthenticated existence oracle. Reuses the
// existing DM rate-limit helpers (namespaced IP hash + 10-minute
// window from discordDm.ts, clientIp derivation in web.ts) with an
// in-memory sliding window per IP hash: there is no table for this
// action (the DM challenge table's purpose check constraint only
// allows signin/signup rows, and consuming the signup budget would
// let typing checks block a real registration from the same IP).
// Per-isolate memory is a brake, not a hard quota — the same limit
// passkey auth uses (30/10min/IP). Legit typing is debounced
// client-side and cached per username, so it stays far under this.
export const USERNAME_EXISTS_RATE_LIMIT=30;
export const USERNAME_EXISTS_RATE_WINDOW_MS=DM_RATE_WINDOW_MS;

export function createUsernameExistsRateLimiter(
 {limit=USERNAME_EXISTS_RATE_LIMIT,
  windowMs=USERNAME_EXISTS_RATE_WINDOW_MS}={}){
 const hits=new Map<string,number[]>();
 return {
  // Record one check from this IP; true when it may proceed,
  // false when the IP is over the limit for the window.
  allow(ip:unknown,now=Date.now()):boolean{
   const key=dmIpHash(typeof ip==="string"&&ip?ip:"unknown");
   const recent=(hits.get(key)||[])
    .filter(at=>now-at<windowMs);
   if(recent.length>=limit){
    hits.set(key,recent);
    return false;
   }
   recent.push(now);
   hits.set(key,recent);
   // Opportunistic cleanup so a long-lived isolate does not keep
   // one entry per IP it has ever seen.
   if(hits.size>10000){
    for(const [other,times] of hits)
     if(!times.some(at=>now-at<windowMs))hits.delete(other);
   }
   return true;
  }
 };
}
