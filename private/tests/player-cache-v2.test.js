import test from 'node:test';
import assert from 'node:assert/strict';
import {PlayerCache,memoryKv,localStorageKv,indexedDbKv,packEnvelope,
 unpackEnvelope,checksum} from '../src/storage/playerCache.js';
import {PLAYER_CACHE_REGISTRY,CLEARABLE_PLAYER_CACHE_CATEGORIES,
 cacheKeyFor} from '../src/storage/playerCacheRegistry.js';
import {guestSaveV2Value,parseGuestSaveValue,saveGuestSaveV2,
 loadGuestSaveV2,serializeGuestSave,parseGuestSave}
 from '../src/game/src/state/guestSave.js';
import {createFakeIndexedDb,seedDatabase} from './helpers/fakeIndexedDb.js';
import {queueGameplayIntent,pendingGameplayIntents,
 recordGameplayFailure,deadLetteredGameplayIntents,
 retryDeadLetteredIntents,gameplayOutboxDiagnostics,
 __setOutboxIndexedDbForTests}
 from '../src/game/src/state/gameplayOutbox.js';

const ACCT='11111111-1111-4111-8111-111111111111';
const ACCT2='22222222-2222-4222-8222-222222222222';
const legacyKv=initial=>memoryKv(initial);

test('registry covers every category with schema/TTL/budget/scope/consent',()=>{
 assert.ok(PLAYER_CACHE_REGISTRY.length>=25);
 for(const def of PLAYER_CACHE_REGISTRY){
  assert.equal(def.schema,2,def.id);
  assert.ok(def.maxBytes>0,def.id);
  assert.ok(['device','account'].includes(def.scope),def.id);
  assert.ok(def.category,def.id);
 }
 const auth=PLAYER_CACHE_REGISTRY.find(d=>d.id==='authSession');
 assert.equal(auth.externallyOwned,true);
 assert.equal(auth.protected,true);
 assert.ok(!CLEARABLE_PLAYER_CACHE_CATEGORIES.includes('guestProgress'));
 assert.ok(!CLEARABLE_PLAYER_CACHE_CATEGORIES.includes('gameplayQueue'));
 assert.ok(!CLEARABLE_PLAYER_CACHE_CATEGORIES.includes('authSession'));
});

test('envelope round-trips and rejects corrupt/expired values',()=>{
 const raw=packEnvelope({themeMode:'dark'},{now:1000,ttlMs:500});
 assert.deepEqual(unpackEnvelope(raw,{now:1200}).value,{themeMode:'dark'});
 assert.equal(unpackEnvelope(raw,{now:1600}).expired,true);
 const tampered=raw.replace('dark','lite');
 assert.equal(unpackEnvelope(tampered,{now:1200}),null);
 assert.equal(unpackEnvelope('not json'),null);
 assert.ok(checksum('x').length>=8);
});

test('migration per key family is lossless, idempotent, verified',async()=>{
 const legacy=legacyKv({
  'puppy-clicker:web-preferences:v1':JSON.stringify({themeMode:'light',accentHex:'#ff0000'}),
  'pup-girl-version':JSON.stringify({v2_frost:'girl'}),
  'pup-notifications-panel':'v2',
  'puppy-clicker:language:v1':'es',
  'puppy-clicker:qol-favorite-puppies:v1':JSON.stringify(['v2_frost']),
  'puppy-clicker:roster:read-only:v2':JSON.stringify({items:[1]}),
  'puppy_monthly_rewards_v1':JSON.stringify({month:'2026-12'}),
  [`puppy-clicker-notification-ui:v1:${ACCT}`]:JSON.stringify({version:1,read:['a'],hidden:[]}),
  'pup-creator-draft-v2':JSON.stringify({format:'puppy-clicker.pup',version:2}),
  'puppy_android_install_no_thanks_v1':'1',
 });
 const kv=memoryKv();
 const cache=new PlayerCache({kv,legacyStorage:legacy});
 await cache.hydrate();
 const result=await cache.migrateLegacy();
 assert.deepEqual(result.failed,[]);
 assert.equal(cache.getSync('webPreferences').themeMode,'light');
 assert.equal(cache.getSync('girlVersion').v2_frost,'girl');
 assert.equal(cache.getSync('notificationPanel'),'v2');
 assert.equal(cache.getSync('language'),'es');
 assert.deepEqual(cache.getSync('qolFavorites'),['v2_frost']);
 assert.deepEqual(cache.getSync('notificationUi',{accountId:ACCT}).read,['a']);
 // Legacy keys removed only after verified v2 write.
 assert.deepEqual(await legacy.keys(),[]);
 // Idempotent second run.
 const again=await cache.migrateLegacy();
 assert.deepEqual(again.failed,[]);
 assert.equal(cache.getSync('webPreferences').themeMode,'light');
 // Fresh instance hydrates from v2 store.
 const reopened=new PlayerCache({kv,legacyStorage:legacy});
 await reopened.hydrate();
 assert.equal(reopened.getSync('girlVersion').v2_frost,'girl');
 assert.equal(reopened.diagnostics().lastMigration.to,2);
});

test('migration failure leaves v1 readable',async()=>{
 const legacy=legacyKv({'pup-girl-version':JSON.stringify({v2_frost:'girl'})});
 const kv=memoryKv();
 const failing={...kv,set:async()=>{throw new Error('blocked');}};
 const cache=new PlayerCache({kv:failing,legacyStorage:legacy});
 const result=await cache.migrateLegacy();
 assert.ok(result.failed.includes('girlVersion'));
 assert.equal(await legacy.get('pup-girl-version'),JSON.stringify({v2_frost:'girl'}));
});

test('guest dual-slot: corrupt newest falls back to last good',async()=>{
 const kv=memoryKv();const legacy=legacyKv({});
 const cache=new PlayerCache({kv,legacyStorage:legacy});
 await saveGuestSaveV2(cache,{treats:100,taps:5},{legacyStorage:legacy,now:1000});
 await saveGuestSaveV2(cache,{treats:250,taps:9},{legacyStorage:legacy,now:2000});
 let game=await loadGuestSaveV2(cache);
 assert.equal(game.treats,250);
 // Corrupt the active slot's game without fixing its checksum.
 const value=await cache.get('guestSave');
 value.slots[value.active].game.treats=999999;
 await cache.set('guestSave',value);
 game=await loadGuestSaveV2(cache);
 assert.equal(game.treats,100);
 // Rollback mirror: v1 key still parses with the latest save.
 assert.equal(parseGuestSave(await legacy.get(
  'puppy-clicker:react-native:guest:v1')).treats,250);
});

test('guest v1 migration is lossless and keeps rollback mirror',async()=>{
 const legacy=legacyKv({'puppy-clicker:react-native:guest:v1':
  serializeGuestSave({treats:42,taps:3})});
 const cache=new PlayerCache({kv:memoryKv(),legacyStorage:legacy});
 await cache.hydrate();await cache.migrateLegacy();
 const game=parseGuestSaveValue(await cache.get('guestSave'));
 assert.equal(game.treats,42);
 assert.ok(await legacy.get('puppy-clicker:react-native:guest:v1'));
});

test('outbox v1 upgrade preserves every queued intent + dead-letter flow',async()=>{
 const v1Rows=[1,2,3].map(n=>({key:`${ACCT}:op-${n}`,accountId:ACCT,
  id:`op-${n}`,intent:{type:'tap',count:n},createdAt:n}));
 const factory=createFakeIndexedDb({
  'puppy-clicker-gameplay-outbox':seedDatabase(
   {operations:{keyPath:'key',indexes:{account:'accountId'},rows:v1Rows}},1)});
 __setOutboxIndexedDbForTests(factory);
 const pending=await pendingGameplayIntents(ACCT);
 assert.equal(pending.length,3);
 assert.equal(pending[0].status,'pending');
 assert.equal(pending[0].attempts,0);
 // Poison op-1: dead-letters after max attempts, others keep flowing.
 let updated=null;
 for(let i=0;i<8;i++)
  updated=await recordGameplayFailure(ACCT,'op-1','SAVE_RESULT_UNKNOWN',{now:10000+i});
 assert.equal(updated.status,'dead-letter');
 assert.equal((await deadLetteredGameplayIntents(ACCT)).length,1);
 const due=await pendingGameplayIntents(ACCT,{now:999999});
 assert.deepEqual(due.map(e=>e.id),['op-2','op-3']);
 const diag=await gameplayOutboxDiagnostics(ACCT);
 assert.equal(diag.queued,2);assert.equal(diag.deadLetter,1);
 assert.equal(diag.lastErrorCode,'SAVE_RESULT_UNKNOWN');
 // Retry re-queues, never deletes.
 assert.equal(await retryDeadLetteredIntents(ACCT),1);
 assert.equal((await pendingGameplayIntents(ACCT,{now:Date.now()+60000})).length,3);
 // Account isolation.
 assert.equal((await pendingGameplayIntents(ACCT2)).length,0);
 const queued=await queueGameplayIntent(ACCT2,{type:'tap',count:1});
 assert.equal(queued.status,'pending');
 __setOutboxIndexedDbForTests(null);
});

test('TTL expiry and stale-while-revalidate',async()=>{
 let now=100000;
 const cache=new PlayerCache({kv:memoryKv(),now:()=>now});
 await cache.set('monthlyRewards',{month:'2026-12',json:'{}'});
 let read=await cache.getStale('monthlyRewards');
 assert.equal(read.stale,false);
 now+=16*60*1000;
 read=await cache.getStale('monthlyRewards');
 assert.equal(read.stale,true);
 assert.equal(read.value.month,'2026-12'); // stale still served
 assert.equal(await cache.get('monthlyRewards',{fallback:null}),null);
});

test('size budget eviction never evicts guest/outbox/auth',async()=>{
 const cache=new PlayerCache({kv:memoryKv(),legacyStorage:legacyKv({})});
 await cache.set('guestSave',guestSaveV2Value({treats:7},null,1000));
 await cache.set('roster','x'.repeat(5000));
 await cache.set('qolRecentSearches',['y'.repeat(2000)]);
 const evicted=await cache.enforceBudget(1000);
 assert.ok(evicted>=1);
 assert.ok(await cache.get('guestSave'));
 await assert.rejects(()=>cache.clearCategory('guestProgress'),
  /NOT_CLEARABLE/);
 await assert.rejects(()=>cache.clearCategory('gameplayQueue'),
  /NOT_CLEARABLE/);
 await assert.rejects(()=>cache.remove('guestSave'),/PROTECTED/);
 await assert.rejects(()=>cache.set('authSession',{}),/EXTERNALLY_OWNED/);
 await assert.rejects(()=>cache.set('language','x'.repeat(1000)),
  /TOO_LARGE/);
});

test('consent-off customization is never persisted or migrated',async()=>{
 const legacy=legacyKv({
  'puppy-clicker:web-preferences:v1':JSON.stringify({themeMode:'light'})});
 const kv=memoryKv();
 const cache=new PlayerCache({kv,legacyStorage:legacy,
  canPersistCustomization:()=>false});
 assert.equal(await cache.set('webPreferences',{themeMode:'dark'}),false);
 const result=await cache.migrateLegacy();
 assert.ok(result.skipped.includes('webPreferences'));
 assert.deepEqual(await kv.keys(),['pc:v2:meta:migration']);
 assert.equal(cache.getSync('webPreferences',{fallback:null}),null);
});

test('account isolation for account-scoped entries',async()=>{
 const cache=new PlayerCache({kv:memoryKv()});
 await cache.set('notificationUi',{version:1,read:['a'],hidden:[]},{accountId:ACCT});
 await cache.set('notificationUi',{version:1,read:['b'],hidden:[]},{accountId:ACCT2});
 assert.deepEqual(cache.getSync('notificationUi',{accountId:ACCT}).read,['a']);
 assert.deepEqual(cache.getSync('notificationUi',{accountId:ACCT2}).read,['b']);
 assert.notEqual(cacheKeyFor('notificationUi',ACCT),
  cacheKeyFor('notificationUi',ACCT2));
 assert.throws(()=>cacheKeyFor('notificationUi','not-a-uuid'),/ACCOUNT_ID_INVALID/);
});

test('clear category is allowlist-safe and scoped',async()=>{
 const legacy=legacyKv({'pup-girl-version':JSON.stringify({a:'girl'}),
  'puppy-clicker:react-native:guest:v1':serializeGuestSave({treats:1})});
 const cache=new PlayerCache({kv:memoryKv(),legacyStorage:legacy});
 await cache.hydrate();await cache.migrateLegacy();
 await cache.set('qolFavorites',['v2_frost']);
 await cache.clearCategory('customization');
 assert.equal(cache.getSync('girlVersion',{fallback:null}),null);
 assert.deepEqual(cache.getSync('qolFavorites'),['v2_frost']);
 assert.ok(await cache.get('guestSave'));
 assert.ok(await legacy.get('puppy-clicker:react-native:guest:v1'));
});

test('localStorage fallback adapter works without IndexedDB',async()=>{
 const map=new Map();
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),
  removeItem:k=>map.delete(k),key:i=>[...map.keys()][i]??null,
  get length(){return map.size;}};
 const cache=new PlayerCache({kv:localStorageKv(storage),
  legacyStorage:localStorageKv(storage)});
 await cache.set('girlVersion',{v2_frost:'girl'});
 const reopened=new PlayerCache({kv:localStorageKv(storage)});
 await reopened.hydrate();
 assert.equal(reopened.getSync('girlVersion').v2_frost,'girl');
});

test('IndexedDB adapter round-trips through fake IDB',async()=>{
 const factory=createFakeIndexedDb();
 const cache=new PlayerCache({kv:indexedDbKv({indexedDB:factory})});
 await cache.set('webPreferences',{themeMode:'dark'});
 const reopened=new PlayerCache({kv:indexedDbKv({indexedDB:factory})});
 await reopened.hydrate();
 assert.equal(reopened.getSync('webPreferences').themeMode,'dark');
 assert.ok(reopened.diagnostics().totalBytes>0);
});

import {collectSyncablePreferences,syncPlayerPreferences}
 from '../src/storage/preferenceSync.js';
import {sanitizePlayerPreferences}
 from '../supabase/functions/_shared/player-preferences.ts';

test('preference sync allowlist excludes device + parental fields',async()=>{
 const cache=new PlayerCache({kv:memoryKv()});
 await cache.set('webPreferences',{themeMode:'dark',accentHex:'#00ffff',
  pointerSize:48,verboseLoading:true,parentalPin:'1234',lockCasino:true});
 const collected=collectSyncablePreferences(cache);
 assert.equal(collected.preferences.themeMode,'dark');
 assert.equal(collected.preferences.pointerSize,undefined);
 assert.equal(collected.preferences.verboseLoading,undefined);
 const clean=sanitizePlayerPreferences({preferences:{
  themeMode:'light',pointerSize:99,lockGacha:true,accentHex:'red',
  soundEffectsVolume:700},girlVersion:{v2_frost:'girl','bad id!':'girl'},
  favorites:['v2_frost','v2_frost','../evil']});
 assert.deepEqual(Object.keys(clean.preferences).sort(),
  ['soundEffectsVolume','themeMode']);
 assert.equal(clean.preferences.soundEffectsVolume,100);
 assert.deepEqual(clean.girlVersion,{v2_frost:'girl'});
 assert.equal(clean.favorites,undefined); // cloud-save intent owns favorites
 assert.equal(sanitizePlayerPreferences('nope'),null);
});

test('preference sync LWW pull/push, public + consent skip',async()=>{
 const cache=new PlayerCache({kv:memoryKv()});
 await cache.set('webPreferences',{themeMode:'dark'});
 const priorStorage=globalThis.localStorage;
 globalThis.localStorage={getItem:k=>k==='puppy-clicker:cookie-choice:v1'
  ?JSON.stringify({version:1,functional:true}):null};
 let calls=0;
 const client={functions:{invoke:async(_name,{body})=>{
  calls++;
  if(body.action==='preferences-read')
   return {data:{verified:true,updatedAt:Date.now()+100000,
    preferences:{preferences:{themeMode:'light'},girlVersion:{v2_frost:'girl'}}}};
  return {data:{verified:true,updated:true,updatedAt:body.updatedAt}};
 }}};
 const load=()=>({themeMode:'dark'});let saved=null;
 const save=p=>{saved=p;return true;};
 // Public mode: no network, no persistent trace.
 assert.equal((await syncPlayerPreferences(
  {client,cache,publicMode:true,loadWebPreferences:load,saveWebPreferences:save})).status,
  'skipped-public');
 assert.equal(calls,0);
 const pulled=await syncPlayerPreferences(
  {client,cache,publicMode:false,loadWebPreferences:load,saveWebPreferences:save});
 assert.equal(pulled.status,'pulled');
 assert.equal(saved.themeMode,'light');
 assert.equal(cache.getSync('girlVersion').v2_frost,'girl');
 if(priorStorage===undefined)delete globalThis.localStorage;
 else globalThis.localStorage=priorStorage;
});
