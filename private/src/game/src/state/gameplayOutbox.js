// Durable per-account gameplay intent queue (Player Cache v2).
// IndexedDB writes complete before an intent can be sent to Supabase; a
// browser crash or reload keeps pending work. Only server-authorized
// intent is stored, never balances, secrets or rewards.
// v2 adds status/attempts/nextRetryAt/lastErrorCode/dead-letter parking:
// a poison action parks visibly after repeated transient failures
// instead of wedging the queue invisibly. Dead-lettered actions are
// never silently dropped or deleted; diagnostics surfaces them and
// retryDeadLetteredIntents re-queues them. A v1 build reading this
// database ignores the extra fields and still drains pending entries.
const DATABASE='puppy-clicker-gameplay-outbox';
const STORE='operations';
export const OUTBOX_MAX_ATTEMPTS=8;
let opening=null,factoryOverride=null;
export function __setOutboxIndexedDbForTests(factory){
 factoryOverride=factory;opening=null;
}
function open(){
 if(opening)return opening;
 const factory=factoryOverride??globalThis.indexedDB;
 opening=new Promise((resolve,reject)=>{
  if(!factory){reject(new Error('PUP_LOCAL_CACHE_UNAVAILABLE'));return;}
  const request=factory.open(DATABASE,2);
  request.onupgradeneeded=()=>{
   const db=request.result;
   const store=db.objectStoreNames.contains(STORE)
    ?request.transaction.objectStore(STORE)
    :db.createObjectStore(STORE,{keyPath:'key'});
   if(!store.indexNames.contains('account'))
    store.createIndex('account','accountId',{unique:false});
   if(!store.indexNames.contains('accountStatus'))
    store.createIndex('accountStatus',['accountId','status'],{unique:false});
  };
  request.onsuccess=()=>{request.result.onversionchange=()=>request.result.close();resolve(request.result);};
  request.onerror=()=>reject(request.error||new Error('PUP_LOCAL_CACHE_UNAVAILABLE'));
  request.onblocked=()=>reject(new Error('PUP_LOCAL_CACHE_BLOCKED'));
 }).then(async db=>{
  await backfill(db);
  return db;
 }).catch(error=>{opening=null;throw error;});
 return opening;
}
function transactOn(db,mode,operation){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode);let answer;
  try{answer=operation(tx.objectStore(STORE));}
  catch(error){try{tx.abort();}catch{}reject(error);return;}
  tx.oncomplete=()=>resolve(answer?.result);
  tx.onerror=()=>reject(tx.error||new Error('PUP_LOCAL_CACHE_UNAVAILABLE'));
  tx.onabort=()=>reject(tx.error||new Error('PUP_LOCAL_CACHE_UNAVAILABLE'));
 });
}
const transact=(mode,operation)=>open().then(db=>transactOn(db,mode,operation));
// v1 entries have no status fields; backfill in place, preserving every
// queued intent exactly (key/accountId/id/intent/createdAt untouched).
async function backfill(db){
 const rows=await transactOn(db,'readonly',store=>store.getAll())||[];
 for(const row of rows){
  if(row.status)continue;
  await transactOn(db,'readwrite',store=>store.put({...row,
   status:'pending',attempts:0,nextRetryAt:0,lastErrorCode:null,deadLetterAt:null}));
 }
}
function validAccount(accountId){
 if(typeof accountId!=='string'||!/^[0-9a-f-]{36}$/i.test(accountId))
  throw new Error('PUP_ACCOUNT_ID_INVALID');
}
const byCreated=(a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id);
export async function queueGameplayIntent(accountId,intent){
 validAccount(accountId);
 if(typeof crypto?.randomUUID!=='function')throw new Error('PUP_OPERATION_ID_UNAVAILABLE');
 const id=crypto.randomUUID();
 const entry={key:accountId+':'+id,accountId,id,intent,createdAt:Date.now(),
  status:'pending',attempts:0,nextRetryAt:0,lastErrorCode:null,deadLetterAt:null};
 await transact('readwrite',store=>store.add(entry));
 return entry;
}
async function allIntents(accountId){
 validAccount(accountId);
 const entries=await transact('readonly',
  store=>store.index('account').getAll(accountId));
 return (entries||[]).sort(byCreated);
}
// Due pending intents only: dead-lettered and backing-off entries are
// parked, so later actions are not wedged behind a poison action.
export async function pendingGameplayIntents(accountId,{now=Date.now()}={}){
 return (await allIntents(accountId)).filter(entry=>
  (entry.status||'pending')==='pending'&&(entry.nextRetryAt||0)<=now);
}
export async function acknowledgeGameplayIntent(accountId,operationId){
 validAccount(accountId);
 return transact('readwrite',store=>store.delete(accountId+':'+operationId));
}
export async function recordGameplayFailure(accountId,operationId,code,{
 now=Date.now(),maxAttempts=OUTBOX_MAX_ATTEMPTS,countAttempt=true}={}){
 validAccount(accountId);
 const key=accountId+':'+operationId;
 const entry=await transact('readonly',store=>store.get(key));
 if(!entry)return null;
 const attempts=(entry.attempts||0)+(countAttempt?1:0);
 const deadLettered=countAttempt&&attempts>=maxAttempts;
 const updated={...entry,attempts,lastErrorCode:String(code||'SAVE_RESULT_UNKNOWN'),
  status:deadLettered?'dead-letter':'pending',
  deadLetterAt:deadLettered?now:entry.deadLetterAt||null,
  nextRetryAt:deadLettered?0:now+Math.min(30000,500*2**Math.min(attempts,6))};
 await transact('readwrite',store=>store.put(updated));
 return updated;
}
export async function deadLetteredGameplayIntents(accountId){
 return (await allIntents(accountId)).filter(e=>e.status==='dead-letter');
}
export async function retryDeadLetteredIntents(accountId,{now=Date.now()}={}){
 const dead=await deadLetteredGameplayIntents(accountId);
 for(const entry of dead){
  await transact('readwrite',store=>store.put({...entry,status:'pending',
   attempts:0,nextRetryAt:now,deadLetterAt:null}));
 }
 return dead.length;
}
export async function gameplayOutboxDiagnostics(accountId=null){
 let rows;
 if(accountId)rows=await allIntents(accountId);
 else rows=(await transact('readonly',store=>store.getAll())||[]).sort(byCreated);
 const now=Date.now();
 return {
  queued:rows.filter(e=>(e.status||'pending')==='pending').length,
  due:rows.filter(e=>(e.status||'pending')==='pending'&&(e.nextRetryAt||0)<=now).length,
  deadLetter:rows.filter(e=>e.status==='dead-letter').length,
  bytes:rows.reduce((n,e)=>n+JSON.stringify(e).length,0),
  lastErrorCode:rows.filter(e=>e.lastErrorCode)
   .sort((a,b)=>(b.deadLetterAt||b.createdAt)-(a.deadLetterAt||a.createdAt))[0]
   ?.lastErrorCode||null,
 };
}
