// Account-synced preferences (Player Cache v2). Syncs only the
// allowlisted account-appropriate fields; device-specific settings and
// parental-controlled settings never leave the device through here.
// Public-computer mode syncs nothing persistent. Last-write-wins by
// updatedAt; account isolation is enforced server-side by the verified
// session (the client never sends an account id).
import {ACCOUNT_SYNC_PREFERENCE_FIELDS} from './playerCacheRegistry.js';
import {canPersistCustomization} from '../privacy/cookiePreferences.js';
import {isPublicSessionMode} from '../lib/sessionDuration.js';

export function collectSyncablePreferences(cache){
 const prefs=cache.getSync('webPreferences',{fallback:{}})||{};
 const clean={};
 for(const field of ACCOUNT_SYNC_PREFERENCE_FIELDS)
  if(prefs[field]!==undefined)clean[field]=prefs[field];
 const language=cache.getSync('language',{fallback:null});
 if(language)clean.language=language;
 return {
  preferences:clean,
  girlVersion:cache.getSync('girlVersion',{fallback:{}})||{},
  notificationPrefs:cache.getSync('qolNotificationPrefs',{fallback:{}})||{},
 };
}
export async function applySyncedPreferences(cache,data,{
 loadWebPreferences,saveWebPreferences}={}){
 if(!data||typeof data!=='object')return false;
 if(data.preferences&&loadWebPreferences&&saveWebPreferences){
  const {language,...fields}=data.preferences;
  saveWebPreferences({...loadWebPreferences(),...fields});
  if(language)await cache.set('language',language).catch(()=>{});
 }
 if(data.girlVersion)await cache.set('girlVersion',data.girlVersion).catch(()=>{});
 if(data.notificationPrefs)
  await cache.set('qolNotificationPrefs',data.notificationPrefs).catch(()=>{});
 try{
  globalThis.window?.dispatchEvent(new Event('pup-girl-version-change'));
  globalThis.window?.dispatchEvent(
   new CustomEvent('puppy-clicker:web-preferences-changed'));
 }catch{}
 return true;
}
const localUpdatedAt=cache=>Math.max(0,...[
 'webPreferences','girlVersion','qolNotificationPrefs','language',
].map(id=>cache.mirror.get('pc:v2:'+id)?.updatedAt||0));
export async function syncPlayerPreferences({client,cache,publicMode,
 loadWebPreferences,saveWebPreferences}={}){
 if(!client||!cache)return {status:'skipped'};
 if(publicMode??isPublicSessionMode())return {status:'skipped-public'};
 if(!canPersistCustomization())return {status:'skipped-consent'};
 try{
  const {data,error}=await client.functions.invoke('pup-web-auth',
   {body:{action:'preferences-read'}});
  if(error||!data?.verified)return {status:'unavailable'};
  const localAt=localUpdatedAt(cache);
  const remoteAt=data.updatedAt||0;
  if(data.preferences&&remoteAt>localAt){
   await applySyncedPreferences(cache,data.preferences,
    {loadWebPreferences,saveWebPreferences});
   return {status:'pulled',updatedAt:remoteAt};
  }
  if(localAt>remoteAt){
   const {data:pushed,error:pushError}=await client.functions.invoke(
    'pup-web-auth',{body:{action:'preferences-update',
     preferences:collectSyncablePreferences(cache),updatedAt:localAt}});
   if(pushError||!pushed?.verified)return {status:'unavailable'};
   if(pushed.preferences&&!pushed.updated)
    await applySyncedPreferences(cache,pushed.preferences,
     {loadWebPreferences,saveWebPreferences});
   return {status:pushed.updated?'pushed':'pulled',updatedAt:pushed.updatedAt};
  }
  return {status:'current',updatedAt:remoteAt};
 }catch{return {status:'unavailable'};}
}
