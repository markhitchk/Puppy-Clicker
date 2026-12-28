// First-party website storage choices. No optional analytics or ad tracking
// scripts are shipped: disabled categories are never activated by a choice.
//
// Consent receipt: every saved choice records the consent version, the
// privacy-policy version it was made under, and when it was saved. A choice
// saved under an older version still loads (its functional value stays
// applied and nothing is wiped), but it is flagged `needsReview` so the UI
// can ask the player to review the updated choices. Saving again writes a
// fresh receipt at the current versions.
export const COOKIE_CHOICE_KEY="puppy-clicker:cookie-choice:v1";
export const COOKIE_CHOICE_CHANGED="puppy-clicker:cookie-choice-changed";
export const COOKIE_PREFERENCES_OPEN="puppy-clicker:cookie-preferences-open";
export const COOKIE_CONSENT_VERSION=2;
export const COOKIE_POLICY_VERSION=3;
const CUSTOMIZATION_KEYS=[
 "puppy-clicker:web-preferences:v1",
 "puppy-clicker:language:v1",
 "pc:v2:webPreferences",
 "pc:v2:language"
];
const browserStorage=()=>{try{return globalThis.localStorage??null;}catch{return null;}};
const notify=()=>{
 if(typeof window!=="undefined"){
  window.dispatchEvent(new CustomEvent(COOKIE_CHOICE_CHANGED));
  window.dispatchEvent(new CustomEvent("puppy-clicker:web-preferences-changed"));
  window.dispatchEvent(new CustomEvent("puppy-clicker:language-changed"));
 }
};
// Global Privacy Control: the browser is telling us not to sell/share data
// and to limit optional processing. We honor it by never persisting new
// browser customization while it is on. Existing saved preferences are NOT
// deleted solely because GPC appeared; they simply stop being written.
export function globalPrivacyControlEnabled(nav=globalThis.navigator){
 try{return nav?.globalPrivacyControl===true;}catch{return false;}
}
export function readCookieChoice(storage=browserStorage()){
 try{
  const raw=storage?.getItem(COOKIE_CHOICE_KEY);
  if(!raw)return null;
  const value=JSON.parse(raw);
  if(!value||typeof value.functional!=="boolean")return null;
  // v1 receipts predate consent/policy versioning; v2 receipts carry both.
  // Anything else is not a receipt we wrote, so ignore it.
  const consentVersion=Number.isFinite(value.consentVersion)?value.consentVersion
   :value.version===1?1:value.version===COOKIE_CONSENT_VERSION?COOKIE_CONSENT_VERSION:null;
  if(consentVersion===null)return null;
  const policyVersion=Number.isFinite(value.policyVersion)?value.policyVersion:null;
  return {version:consentVersion,consentVersion,policyVersion,
   essential:true,functional:value.functional,analytics:false,advertising:false,
   savedAt:Number.isFinite(value.savedAt)?value.savedAt:0,
   needsReview:consentVersion<COOKIE_CONSENT_VERSION
    ||policyVersion===null||policyVersion<COOKIE_POLICY_VERSION};
 }catch{return null;}
}
export function canPersistCustomization(storage=browserStorage(),nav=globalThis.navigator){
 if(globalPrivacyControlEnabled(nav))return false;
 const choice=readCookieChoice(storage);
 if(choice)return choice.functional;
 // Before first consent, preserve legacy users' explicitly saved preferences.
 // Never introduce *new* optional persistence until consent is given.
 try{return CUSTOMIZATION_KEYS.some(key=>storage?.getItem(key)!==null&&storage?.getItem(key)!==undefined);}
 catch{return false;}
}
export function saveCookieChoice(functional,storage=browserStorage()){
 const value={version:COOKIE_CONSENT_VERSION,consentVersion:COOKIE_CONSENT_VERSION,
  policyVersion:COOKIE_POLICY_VERSION,essential:true,functional:functional===true,
  analytics:false,advertising:false,savedAt:Date.now(),needsReview:false};
 try{
  if(!storage)return null;
  storage.setItem(COOKIE_CHOICE_KEY,JSON.stringify(value));
  // Removing consent must remove optional persistent customization.
  if(!value.functional){
   for(const key of CUSTOMIZATION_KEYS)storage.removeItem(key);
   // Player Cache v2 bootstrap mirror must not retain customization.
   try{
    const raw=storage.getItem("pc:v2:bootstrap");
    if(raw){const boot=JSON.parse(raw);
     delete boot.webPreferences;delete boot.language;
     if(Object.keys(boot).length)storage.setItem("pc:v2:bootstrap",JSON.stringify(boot));
     else storage.removeItem("pc:v2:bootstrap");}
   }catch{}
  }
  notify();
  return value;
 }catch{return null;}
}
export function clearCookieChoice(storage=browserStorage()){
 try{storage?.removeItem(COOKIE_CHOICE_KEY);notify();return true;}catch{return false;}
}
export function openCookiePreferences(){
 if(typeof window!=="undefined")window.dispatchEvent(new Event(COOKIE_PREFERENCES_OPEN));
}
