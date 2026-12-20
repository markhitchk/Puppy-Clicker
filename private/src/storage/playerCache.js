// Player Cache v2 core: envelope store over an async string KV adapter.
// Web uses IndexedDB (localStorage fallback), native uses AsyncStorage.
// An in-memory mirror serves synchronous reads after hydration; a small
// localStorage bootstrap mirror (playerCacheWeb.js) covers first paint
// for sync-critical entries so theme/girl-version/panel never flash.
import {
 PLAYER_CACHE_PREFIX,PLAYER_CACHE_SCHEMA,PLAYER_CACHE_REGISTRY,
 PLAYER_CACHE_BY_ID,CLEARABLE_PLAYER_CACHE_CATEGORIES,cacheKeyFor,
 entryIdForCacheKey,
} from './playerCacheRegistry.js';

export const byteLength=text=>new TextEncoder().encode(String(text)).length;
// cyrb53: small stable checksum for envelope/guest-slot integrity.
// Integrity only — never a security boundary.
export function checksum(text){
 let h1=0xdeadbeef,h2=0x41c6ce57;
 const s=String(text);
 for(let i=0;i<s.length;i++){
  const ch=s.charCodeAt(i);
  h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677);
 }
 h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
 h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
 return (h2>>>0).toString(16).padStart(8,'0')+(h1>>>0).toString(16).padStart(8,'0');
}
export function packEnvelope(value,{now=Date.now(),ttlMs=null}={}){
 const body=JSON.stringify(value??null);
 return JSON.stringify({schema:PLAYER_CACHE_SCHEMA,updatedAt:now,
  expiresAt:ttlMs?now+ttlMs:null,checksum:checksum(body),value:value??null});
}
export function unpackEnvelope(raw,{now=Date.now()}={}){
 if(typeof raw!=='string'||!raw)return null;
 let env;try{env=JSON.parse(raw);}catch{return null;}
 if(!env||env.schema!==PLAYER_CACHE_SCHEMA||!('value' in env))return null;
 if(env.checksum&&env.checksum!==checksum(JSON.stringify(env.value??null)))return null;
 if(env.expiresAt!=null&&now>=env.expiresAt)
  return {expired:true,value:env.value,updatedAt:env.updatedAt||0,expiresAt:env.expiresAt};
 return {expired:false,value:env.value,updatedAt:env.updatedAt||0,expiresAt:env.expiresAt??null};
}

// --- KV adapters: {get(key),set(key,value),remove(key),keys()} async ---
export function memoryKv(initial={}){
 const map=new Map(Object.entries(initial));
 return {map,
  async get(k){return map.has(k)?map.get(k):null;},
  async set(k,v){map.set(k,String(v));},
  async remove(k){map.delete(k);},
  async keys(){return [...map.keys()];}};
}
export function localStorageKv(storage){
 const target=storage??globalThis.localStorage;
 if(!target)throw new Error('PUP_PLAYER_CACHE_UNAVAILABLE');
 return {
  async get(k){return target.getItem(k);},
  async set(k,v){target.setItem(k,String(v));},
  async remove(k){target.removeItem(k);},
  async keys(){const out=[];for(let i=0;i<target.length;i++){const k=target.key(i);if(k)out.push(k);}return out;}};
}
export function asyncStorageKv(asyncStorage){
 if(!asyncStorage)throw new Error('PUP_PLAYER_CACHE_UNAVAILABLE');
 return {
  async get(k){return asyncStorage.getItem(k);},
  async set(k,v){await asyncStorage.setItem(k,String(v));},
  async remove(k){await asyncStorage.removeItem(k);},
  async keys(){return asyncStorage.getAllKeys();}};
}
export function indexedDbKv({indexedDB:factory=globalThis.indexedDB,
 database='puppy-clicker-player-cache',store='entries',version=2}={}){
 if(!factory)throw new Error('PUP_PLAYER_CACHE_UNAVAILABLE');
 let opening=null;
 const open=()=>opening??=new Promise((resolve,reject)=>{
  const request=factory.open(database,version);
  request.onupgradeneeded=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains(store))db.createObjectStore(store,{keyPath:'key'});
  };
  request.onsuccess=()=>{request.result.onversionchange=()=>request.result.close();resolve(request.result);};
  request.onerror=()=>reject(request.error||new Error('PUP_PLAYER_CACHE_UNAVAILABLE'));
  request.onblocked=()=>reject(new Error('PUP_PLAYER_CACHE_BLOCKED'));
 }).catch(error=>{opening=null;throw error;});
 const transact=(mode,operation)=>open().then(db=>new Promise((resolve,reject)=>{
  const tx=db.transaction(store,mode);let answer;
  try{answer=operation(tx.objectStore(store));}
  catch(error){try{tx.abort();}catch{}reject(error);return;}
  tx.oncomplete=()=>resolve(answer?.result);
  tx.onerror=()=>reject(tx.error||new Error('PUP_PLAYER_CACHE_UNAVAILABLE'));
  tx.onabort=()=>reject(tx.error||new Error('PUP_PLAYER_CACHE_UNAVAILABLE'));
 }));
 return {
  async get(k){const row=await transact('readonly',s=>s.get(k));return row?.value??null;},
  async set(k,v){await transact('readwrite',s=>s.put({key:k,value:String(v)}));},
  async remove(k){await transact('readwrite',s=>s.delete(k));},
  async keys(){return (await transact('readonly',s=>s.getAllKeys()))||[];}};
}

const parseLegacy=raw=>{
 if(typeof raw!=='string')return raw;
 try{return JSON.parse(raw);}catch{return raw;}
};

export class PlayerCache{
 constructor({kv,legacyStorage=null,canPersistCustomization=()=>true,
  onSyncMirror=null,now=()=>Date.now()}={}){
  if(!kv)throw new Error('PUP_PLAYER_CACHE_UNAVAILABLE');
  this.kv=kv;this.legacyStorage=legacyStorage;
  this.canPersistCustomization=canPersistCustomization;
  this.onSyncMirror=onSyncMirror;this.now=now;
  this.mirror=new Map(); // cacheKey -> {value,updatedAt,expiresAt,bytes}
  this.hydrated=false;this.lastMigration=null;
 }
 #def(id){const def=PLAYER_CACHE_BY_ID[id];
  if(!def)throw new Error('PUP_PLAYER_CACHE_UNKNOWN_ENTRY');return def;}
 #consentBlocked(def){
  return def.consent==='customization'&&!this.canPersistCustomization();}
 async hydrate(){
  const keys=(await this.kv.keys()).filter(k=>k.startsWith(PLAYER_CACHE_PREFIX));
  for(const key of keys){
   const raw=await this.kv.get(key);
   const env=unpackEnvelope(raw,{now:this.now()});
   if(!env)continue;
   const id=entryIdForCacheKey(key);
   if(env.expired&&id&&!PLAYER_CACHE_BY_ID[id].protected){
    await this.kv.remove(key);continue;
   }
   this.mirror.set(key,{value:env.value,updatedAt:env.updatedAt,
    expiresAt:env.expiresAt,bytes:byteLength(raw)});
  }
  const meta=this.mirror.get(PLAYER_CACHE_PREFIX+'meta:migration');
  if(meta)this.lastMigration=meta.value;
  this.hydrated=true;
  return this.diagnostics();
 }
 getSync(id,{accountId=null,fallback=null}={}){
  const def=this.#def(id);
  if(this.#consentBlocked(def))return fallback;
  const hit=this.mirror.get(cacheKeyFor(id,accountId));
  if(!hit)return fallback;
  if(hit.expiresAt!=null&&this.now()>=hit.expiresAt&&!def.protected)return fallback;
  return hit.value;
 }
 async get(id,{accountId=null,fallback=null}={}){
  const def=this.#def(id);
  if(this.#consentBlocked(def))return fallback;
  const key=cacheKeyFor(id,accountId);
  if(this.mirror.has(key))return this.getSync(id,{accountId,fallback});
  const raw=await this.kv.get(key);
  const env=unpackEnvelope(raw,{now:this.now()});
  if(!env)return fallback;
  if(env.expired&&!def.protected){await this.kv.remove(key);return fallback;}
  this.mirror.set(key,{value:env.value,updatedAt:env.updatedAt,
   expiresAt:env.expiresAt,bytes:byteLength(raw)});
  return env.value;
 }
 // Stale-while-revalidate read for content caches: returns the cached
 // value plus whether it is stale, so callers render instantly and
 // refresh in the background instead of blocking on the network.
 async getStale(id,{accountId=null,fallback=null}={}){
  const def=this.#def(id);
  const key=cacheKeyFor(id,accountId);
  const raw=this.mirror.has(key)?null:await this.kv.get(key);
  const hit=this.mirror.get(key);
  const env=hit?{value:hit.value,updatedAt:hit.updatedAt,expiresAt:hit.expiresAt,
   expired:hit.expiresAt!=null&&this.now()>=hit.expiresAt}
   :unpackEnvelope(raw,{now:this.now()});
  if(!env)return {value:fallback,stale:true,updatedAt:0};
  return {value:env.value,stale:env.expired===true,updatedAt:env.updatedAt||0};
 }
 async set(id,value,{accountId=null,ttlMs}={}){
  const def=this.#def(id);
  if(def.externallyOwned)throw new Error('PUP_PLAYER_CACHE_EXTERNALLY_OWNED');
  if(this.#consentBlocked(def))return false; // volatile-only, never persisted
  const key=cacheKeyFor(id,accountId);
  const raw=packEnvelope(value,{now:this.now(),ttlMs:ttlMs??def.ttlMs});
  if(byteLength(raw)>def.maxBytes)throw new Error('PUP_PLAYER_CACHE_ENTRY_TOO_LARGE');
  const env=unpackEnvelope(raw,{now:this.now()});
  this.mirror.set(key,{value:env.value,updatedAt:env.updatedAt,
   expiresAt:env.expiresAt,bytes:byteLength(raw)});
  await this.kv.set(key,raw);
  if(def.syncCritical)this.onSyncMirror?.(this.syncMirrorSnapshot());
  return true;
 }
 async remove(id,{accountId=null}={}){
  const def=this.#def(id);
  if(def.protected)throw new Error('PUP_PLAYER_CACHE_PROTECTED');
  const key=cacheKeyFor(id,accountId);
  await this.kv.remove(key);this.mirror.delete(key);
  if(def.syncCritical)this.onSyncMirror?.(this.syncMirrorSnapshot());
  return true;
 }
 syncMirrorSnapshot(){
  const out={};
  for(const def of PLAYER_CACHE_REGISTRY){
   if(!def.syncCritical||def.scope!=='device')continue;
   if(this.#consentBlocked(def))continue;
   const hit=this.mirror.get(cacheKeyFor(def.id));
   if(hit)out[def.id]={value:hit.value,updatedAt:hit.updatedAt};
  }
  return out;
 }
 seedMirror(id,value,{accountId=null,updatedAt=Date.now()}={}){
  this.mirror.set(cacheKeyFor(id,accountId),
   {value,updatedAt,expiresAt:null,bytes:0});
 }
 seedSyncMirror(snapshot){
  if(!snapshot||typeof snapshot!=='object')return;
  for(const [id,hit] of Object.entries(snapshot)){
   const def=PLAYER_CACHE_BY_ID[id];
   if(!def?.syncCritical||!hit||!('value' in hit))continue;
   this.mirror.set(cacheKeyFor(id),{value:hit.value,
    updatedAt:hit.updatedAt||0,expiresAt:null,bytes:0});
  }
 }
 // Idempotent v1 -> v2 migration. A legacy key is removed only after the
 // v2 write is read back and verified; any failure leaves v1 readable.
 async migrateLegacy(){
  const result={from:1,to:2,at:this.now(),migrated:[],skipped:[],failed:[]};
  const legacy=this.legacyStorage;
  if(!legacy){this.lastMigration=result;return result;}
  const legacyKeys=await legacy.keys();
  for(const def of PLAYER_CACHE_REGISTRY){
   if(def.externallyOwned||!def.legacyKeys.length)continue;
   if(this.#consentBlocked(def)){result.skipped.push(def.id);continue;}
   for(const legacyKey of def.legacyKeys){
    const isPrefix=legacyKey.endsWith(':');
    const matches=isPrefix?legacyKeys.filter(k=>k.startsWith(legacyKey))
     :legacyKeys.includes(legacyKey)?[legacyKey]:[];
    for(const match of matches){
     try{
      const raw=await legacy.get(match);
      if(raw==null)continue;
      const accountId=isPrefix?match.slice(legacyKey.length):null;
      const key=cacheKeyFor(def.id,accountId);
      if(!this.mirror.has(key)&&await this.kv.get(key)==null){
       await this.set(def.id,parseLegacy(raw),{accountId});
       const verify=unpackEnvelope(await this.kv.get(key),{now:this.now()});
       if(!verify||JSON.stringify(verify.value)!==JSON.stringify(parseLegacy(raw)))
        throw new Error('PUP_PLAYER_CACHE_MIGRATION_VERIFY_FAILED');
      }
      // Guest save legacy key stays as the rollback mirror for v1 builds.
      if(def.id!=='guestSave')await legacy.remove(match);
      if(!result.migrated.includes(def.id))result.migrated.push(def.id);
     }catch{result.failed.push(def.id);}
    }
   }
  }
  this.lastMigration=result;
  try{
   const raw=packEnvelope(result,{now:this.now()});
   await this.kv.set(PLAYER_CACHE_PREFIX+'meta:migration',raw);
   this.mirror.set(PLAYER_CACHE_PREFIX+'meta:migration',
    {value:result,updatedAt:result.at,expiresAt:null,bytes:byteLength(raw)});
  }catch{/* migration record is diagnostic only */}
  this.onSyncMirror?.(this.syncMirrorSnapshot());
  return result;
 }
 diagnostics(){
  const categories={};
  for(const [key,hit] of this.mirror){
   const id=entryIdForCacheKey(key);if(!id)continue;
   const def=PLAYER_CACHE_BY_ID[id];
   const cat=categories[def.category]??={id:def.category,count:0,bytes:0,
    clearable:CLEARABLE_PLAYER_CACHE_CATEGORIES.includes(def.category)};
   cat.count++;cat.bytes+=hit.bytes||0;
  }
  return {categories:Object.values(categories),
   totalBytes:Object.values(categories).reduce((n,c)=>n+c.bytes,0),
   lastMigration:this.lastMigration,hydrated:this.hydrated};
 }
 async clearCategory(category,{accountId=null}={}){
  if(!CLEARABLE_PLAYER_CACHE_CATEGORIES.includes(category))
   throw new Error('PUP_PLAYER_CACHE_CATEGORY_NOT_CLEARABLE');
  let removed=0;
  for(const def of PLAYER_CACHE_REGISTRY){
   if(def.category!==category||def.protected||def.externallyOwned)continue;
   const keys=[...this.mirror.keys()].filter(k=>entryIdForCacheKey(k)===def.id);
   if(def.scope==='account'&&accountId)
    keys.splice(0,keys.length,cacheKeyFor(def.id,accountId));
   for(const key of keys){
    await this.kv.remove(key);this.mirror.delete(key);removed++;
   }
   // Also drop any not-yet-migrated legacy keys in the category.
   if(this.legacyStorage)for(const legacyKey of def.legacyKeys){
    const all=await this.legacyStorage.keys();
    const matches=legacyKey.endsWith(':')
     ?all.filter(k=>k.startsWith(legacyKey)):all.filter(k=>k===legacyKey);
    for(const match of matches){await this.legacyStorage.remove(match);removed++;}
   }
  }
  this.onSyncMirror?.(this.syncMirrorSnapshot());
  return removed;
 }
 // Evict expired, then oldest content/qol entries until under budget.
 // Protected entries (guest save, outbox, auth) are never evicted.
 async enforceBudget(totalMaxBytes){
  const now=this.now();let evicted=0;
  const rows=[...this.mirror.entries()].map(([key,hit])=>({key,...hit,
   def:PLAYER_CACHE_BY_ID[entryIdForCacheKey(key)]})).filter(r=>r.def);
  const total=()=>rows.filter(r=>this.mirror.has(r.key))
   .reduce((n,r)=>n+(r.bytes||0),0);
  const evictable=rows.filter(r=>!r.def.protected&&!r.def.externallyOwned)
   .sort((a,b)=>{
    const rank=r=>(r.expiresAt!=null&&now>=r.expiresAt)?0
     :r.def.category==='contentCache'?1:r.def.category==='qol'?2:3;
    return rank(a)-rank(b)||(a.updatedAt||0)-(b.updatedAt||0);
   });
  for(const row of evictable){
   const expired=row.expiresAt!=null&&now>=row.expiresAt;
   if(!expired&&total()<=totalMaxBytes)break;
   await this.kv.remove(row.key);this.mirror.delete(row.key);evicted++;
  }
  return evicted;
 }
}
