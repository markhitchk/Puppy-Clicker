// Sign-in username existence check (Mark, 2027-01-01): while typing a
// Paw ID username on the sign-in tab, ask the shared paw-id-auth
// function whether that username exists; if it does not, offer to
// create the account instead of letting the sign-in fail first.
// Twin of Kitty Tap's lib/usernameExists.js — same contract.
//
// Backend contract (shared paw-id-auth, canonical source in this
// repo, private/supabase/functions/paw-id-auth/): action
// "username-exists" {username} -> {exists:boolean}.
//
// Every failure mode here is silent: a network error, an unknown
// action (frontend shipped before the backend), or a malformed reply
// all resolve to null and never pop the modal up. Sign-in itself is
// unchanged and never blocked by this check.

export const USERNAME_EXISTS_DEBOUNCE_MS=600;

// Paw ID usernames are 3-20 characters (see WebRegister). Only check
// once the typed value could be a real username, so partial typing
// ("ha", "har") never fires a request or a pop-up.
export function normalizeUsernameForCheck(value){
 return String(value??"").trim();
}
export function usernameCheckKey(value){
 return normalizeUsernameForCheck(value).toLowerCase();
}
export function isCheckableUsername(value){
 const username=normalizeUsernameForCheck(value);
 // Same pattern the server requires: a value that cannot be a Paw ID
 // username must never trigger the create-account pop-up.
 return /^[A-Za-z0-9_-]{3,20}$/.test(username);
}

// request is requestPuppyAuth from game/web/puppyOAuth.js, injected so
// tests can mock exists / not-exists / failure without any network or
// auth test sign-in. Returns true, false, or null (unknown).
export async function fetchUsernameExists(username,request){
 const name=normalizeUsernameForCheck(username);
 if(!isCheckableUsername(name)||typeof request!=="function")return null;
 try{
  const result=await request("username-exists",{username:name});
  return typeof result?.exists==="boolean"?result.exists:null;
 }catch{
  return null;
 }
}

// Pop-up bookkeeping: show at most once per distinct username
// (case-insensitive) for the life of the sign-in panel, and remember
// a dismissal until the username changes. Changing the username
// clears the dismissal, so a different missing username can pop up;
// the once-per-username record is kept, so retyping a username that
// already popped up never pops it up again.
export function createMissingUsernameGate(){
 const shown=new Set();
 let dismissedKey=null;
 return {
  noteUsername(value){
   const key=usernameCheckKey(value);
   if(dismissedKey&&dismissedKey!==key)dismissedKey=null;
  },
  consider(value,exists){
   if(exists!==false)return false;
   const key=usernameCheckKey(value);
   if(!key||shown.has(key)||dismissedKey===key)return false;
   shown.add(key);
   return true;
  },
  dismiss(value){
   dismissedKey=usernameCheckKey(value)||null;
  },
  hasShown(value){return shown.has(usernameCheckKey(value));},
  isDismissed(value){
   const key=usernameCheckKey(value);
   return !!key&&dismissedKey===key;
  }
 };
}
