// Browser-only language persistence. Keep shared communityI18n.js platform-neutral
// so the Android app's language behavior is never changed by website consent.
import {
 LANGUAGE_CHANGED,normalizeLanguage,
 readLanguage as readSharedLanguage,writeLanguage as writeSharedLanguage
} from "../lib/communityI18n.js";
import {canPersistCustomization} from "./cookiePreferences.js";
import {getPlayerCacheSync,setPlayerCacheSync} from "../storage/playerCacheWeb.js";
let temporaryLanguage=null;
export function readWebLanguage(storage,deviceLanguage){
 if(storage===undefined&&canPersistCustomization()){
  const cached=getPlayerCacheSync('language',{fallback:null});
  if(cached)return normalizeLanguage(cached);
  return readSharedLanguage(storage,deviceLanguage);
 }
 if(storage!==undefined)return readSharedLanguage(storage,deviceLanguage);
 return temporaryLanguage||normalizeLanguage(deviceLanguage??globalThis.navigator?.language);
}
export function writeWebLanguage(value,storage){
 if(storage!==undefined)return writeSharedLanguage(value,storage);
 if(canPersistCustomization()){
  temporaryLanguage=null;
  const code=normalizeLanguage(value);
  setPlayerCacheSync('language',code);
  if(typeof window!=="undefined"){
   document.documentElement.lang=code;
   window.dispatchEvent(new CustomEvent(LANGUAGE_CHANGED,{detail:{language:code}}));
  }
  return code;
 }
 const language=normalizeLanguage(value);
 temporaryLanguage=language;
 if(typeof window!=="undefined"){
  document.documentElement.lang=language;
  window.dispatchEvent(new CustomEvent(LANGUAGE_CHANGED,{detail:{language}}));
 }
 return language;
}
export function resetVolatileWebLanguage(){temporaryLanguage=null;}
