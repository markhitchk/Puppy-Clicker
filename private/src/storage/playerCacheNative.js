// Native (Android) Player Cache v2: same registry/envelope/migration as
// web, backed by AsyncStorage. Imported only from native entry points so
// the web bundle never pulls AsyncStorage through this module.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {PlayerCache,asyncStorageKv} from './playerCache.js';

let cache=null,readyPromise=null;
export function playerCacheNative(){
 if(cache)return cache;
 const kv=asyncStorageKv(AsyncStorage);
 cache=new PlayerCache({kv,legacyStorage:kv});
 return cache;
}
export function initPlayerCacheNative(){
 if(!readyPromise){
  const instance=playerCacheNative();
  readyPromise=(async()=>{
   await instance.hydrate();
   await instance.migrateLegacy();
   await instance.enforceBudget(8*1024*1024);
   return instance;
  })().catch(()=>instance);
 }
 return readyPromise;
}
