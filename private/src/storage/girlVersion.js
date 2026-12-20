// Girl-variant choice map, Player Cache v2 entry 'girlVersion'.
// Web reads are synchronous (bootstrap mirror) so artwork never flashes
// Boy before hydration; native reads AsyncStorage pc:v2 envelope with
// legacy fallback until migration runs.
import {getPlayerCacheSync,setPlayerCacheSync,initPlayerCache} from './playerCacheWeb.js';
import {packEnvelope,unpackEnvelope} from './playerCache.js';

export const GIRL_VERSION_LEGACY_KEY='pup-girl-version';
const asMap=value=>(value&&typeof value==='object'&&!Array.isArray(value))?value:{};
export function readGirlMapSync(){
 const cached=getPlayerCacheSync('girlVersion',{fallback:null});
 if(cached)return asMap(cached);
 void initPlayerCache();
 try{return asMap(JSON.parse(globalThis.localStorage?.getItem(GIRL_VERSION_LEGACY_KEY)||'{}'));}
 catch{return {};}
}
export function writeGirlMapSync(map){
 const ok=setPlayerCacheSync('girlVersion',asMap(map));
 try{globalThis.window?.dispatchEvent(new Event('pup-girl-version-change'));}catch{}
 return ok;
}
export function pickGirlVersionSync(puppyId,version){
 const map={...readGirlMapSync(),[puppyId]:version};
 writeGirlMapSync(map);
 return map;
}
export async function readGirlMapNative(asyncStorage){
 try{
  const env=unpackEnvelope(await asyncStorage.getItem('pc:v2:girlVersion'));
  if(env&&!env.expired)return asMap(env.value);
  return asMap(JSON.parse(await asyncStorage.getItem(GIRL_VERSION_LEGACY_KEY)||'{}'));
 }catch{return {};}
}
export async function writeGirlMapNative(asyncStorage,map){
 await asyncStorage.setItem('pc:v2:girlVersion',packEnvelope(asMap(map)));
 await asyncStorage.removeItem(GIRL_VERSION_LEGACY_KEY);
}
