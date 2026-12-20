// Web singleton for Player Cache v2. Primary store is IndexedDB;
// localStorage is the fallback when IndexedDB is unavailable, and also
// holds a small bootstrap mirror of sync-critical entries (theme, girl
// version, notification panel, language) so first paint never flashes
// defaults while IndexedDB hydrates.
import {PlayerCache,indexedDbKv,localStorageKv,memoryKv} from './playerCache.js';
import {cacheKeyFor} from './playerCacheRegistry.js';
import {canPersistCustomization} from '../privacy/cookiePreferences.js';

export const BOOTSTRAP_KEY='pc:v2:bootstrap';
const BOOTSTRAP_MAX_BYTES=65536;
let cache=null,readyPromise=null;

function readBootstrap(){
 try{
  const raw=globalThis.localStorage?.getItem(BOOTSTRAP_KEY);
  const parsed=raw?JSON.parse(raw):null;
  return parsed&&typeof parsed==='object'?parsed:null;
 }catch{return null;}
}
function writeBootstrap(snapshot){
 try{
  if(!snapshot||!Object.keys(snapshot).length){
   globalThis.localStorage?.removeItem(BOOTSTRAP_KEY);return;
  }
  const raw=JSON.stringify(snapshot);
  if(new TextEncoder().encode(raw).length>BOOTSTRAP_MAX_BYTES)return;
  globalThis.localStorage?.setItem(BOOTSTRAP_KEY,raw);
 }catch{/* bootstrap is an optimization; IndexedDB remains primary */}
}
export function playerCache(){
 if(cache)return cache;
 let kv;
 try{kv=indexedDbKv();}
 catch{try{kv=localStorageKv();}catch{kv=memoryKv();}}
 let legacy=null;
 try{legacy=localStorageKv();}catch{legacy=null;}
 cache=new PlayerCache({kv,legacyStorage:legacy,
  canPersistCustomization:()=>canPersistCustomization(),
  onSyncMirror:writeBootstrap});
 cache.seedSyncMirror(readBootstrap());
 return cache;
}
// Hydrate + migrate once; safe to call from every entry point.
export function initPlayerCache(){
 if(!readyPromise){
  const instance=playerCache();
  readyPromise=(async()=>{
   await instance.hydrate();
   if(!canPersistCustomization())
    await instance.clearCategory('customization').catch(()=>{});
   await instance.migrateLegacy();
   writeBootstrap(instance.syncMirrorSnapshot());
   await instance.enforceBudget(8*1024*1024);
   return instance;
  })().catch(()=>instance); // storage failure must never block the game
 }
 return readyPromise;
}
export function resetPlayerCacheForTests(){cache=null;readyPromise=null;}
// Synchronous read/write for UI paths that cannot await (theme, girl
// version, notification panel, QoL). Writes update the mirror +
// bootstrap immediately and persist to IndexedDB in the background.
export function getPlayerCacheSync(id,{accountId=null,fallback=null}={}){
 try{return playerCache().getSync(id,{accountId,fallback});}
 catch{return fallback;}
}
export function setPlayerCacheSync(id,value,{accountId=null}={}){
 try{
  const instance=playerCache();
  instance.seedMirror(id,value,{accountId});
  writeBootstrap(instance.syncMirrorSnapshot());
  void initPlayerCache().then(()=>instance.set(id,value,{accountId})).catch(()=>{});
  return true;
 }catch{return false;}
}
export function removePlayerCacheSync(id,{accountId=null}={}){
 try{
  const instance=playerCache();
  instance.mirror.delete(cacheKeyFor(id,accountId));
  void initPlayerCache().then(()=>instance.remove(id,{accountId})).catch(()=>{});
  writeBootstrap(instance.syncMirrorSnapshot());
  return true;
 }catch{return false;}
}
