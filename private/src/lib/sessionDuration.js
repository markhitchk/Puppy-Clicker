// User-chosen web session duration. The server (pup-web-auth) is the
// truth: it stores the choice + absolute expiry on the pup_web_sessions
// row and enforces it on every signed-in action. This module only holds
// the shared choice list and the public-computer storage flag.
//
// "public" = library / shared computer: the auth token is kept in
// sessionStorage only (cleared when the tab/browser closes), never in
// persistent localStorage, and the server caps the session at 4 hours
// and revokes it shortly after the tab closes (close beacon).
export const SESSION_CHOICES=[
 {value:"public",label:"Public computer / library — remove token instantly",days:null},
 {value:"1",label:"1 day",days:1},
 {value:"7",label:"7 days",days:7},
 {value:"30",label:"30 days",days:30},
 {value:"365",label:"1 year",days:365}
];
export const DEFAULT_SESSION_CHOICE="30";
export const PUBLIC_SESSION_MAX_HOURS=4;
export function normalizeSessionChoice(value){
 const text=String(value??"");
 return SESSION_CHOICES.some(c=>c.value===text)?text:DEFAULT_SESSION_CHOICE;
}
export function sessionChoiceLabel(value){
 return SESSION_CHOICES.find(c=>c.value===normalizeSessionChoice(value))?.label||"30 days";
}
const MODE_KEY="pup-session-mode-v1";
const REMEMBER_KEY="pup-session-choice-v1";
// Public mode flag lives in sessionStorage: it survives reloads in the
// same tab and disappears with the tab, exactly like the token itself.
export function isPublicSessionMode(){
 try{return globalThis.sessionStorage?.getItem(MODE_KEY)==="public";}catch{return false;}
}
export function setPublicSessionMode(on){
 try{
  if(on)globalThis.sessionStorage?.setItem(MODE_KEY,"public");
  else globalThis.sessionStorage?.removeItem(MODE_KEY);
 }catch{}
}
export function rememberedSessionChoice(){
 try{return normalizeSessionChoice(globalThis.localStorage?.getItem(REMEMBER_KEY));}
 catch{return DEFAULT_SESSION_CHOICE;}
}
export function rememberSessionChoice(value){
 const choice=normalizeSessionChoice(value);
 try{
  // Never leave a trace of a public-computer sign-in in localStorage.
  if(choice==="public")globalThis.localStorage?.removeItem(REMEMBER_KEY);
  else globalThis.localStorage?.setItem(REMEMBER_KEY,choice);
 }catch{}
 return choice;
}

// Dedicated post-auth "Stay signed in for" screen: fresh sign-ins start
// provisional-public (token tab-only, never in localStorage) and this
// marker records that the choice screen still has to run. It lives in
// sessionStorage with the token: a reload mid-choice re-shows the
// screen, closing the tab removes both, and returning signed-in users
// (no marker) never see it.
const PENDING_KEY="pup-pending-session-choice-v1";
export function markPendingSessionChoice(context="signin"){
 try{globalThis.sessionStorage?.setItem(PENDING_KEY,JSON.stringify({context,at:Date.now()}));}catch{}
}
export function pendingSessionChoice(){
 try{
  const raw=globalThis.sessionStorage?.getItem(PENDING_KEY);
  if(!raw)return null;
  const obj=JSON.parse(raw);
  return obj&&typeof obj.context==="string"?obj:{context:"signin"};
 }catch{return null;}
}
export function clearPendingSessionChoice(){
 try{globalThis.sessionStorage?.removeItem(PENDING_KEY);}catch{}
}
