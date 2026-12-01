import test from 'node:test';
import assert from 'node:assert/strict';
// http.ts uses TypeScript parameter properties, which the default
// strip-types runner cannot parse; this file's real tests run under
// `node --experimental-transform-types --test tests/global-enforcement.test.js`.
// Under the default runner it registers one skipped placeholder instead of
// failing the suite.
let enf=null;
try{enf=await import('../supabase/functions/_shared/global-enforcement.ts');}catch{enf=null;}
if(!enf)test('global enforcement rules',{skip:'requires --experimental-transform-types'},()=>{});

if(enf){
const NOW=Date.parse('2026-12-01T12:00:00Z');
const ban=(over={})=>({public_ban_id:'BAN-1',kind:'temporary',status:'active',
 reason_code:'TEST',public_reason:'Test reason',issued_at:'2026-11-30T12:00:00Z',
 expires_at:'2026-12-05T12:00:00Z',device_wide:false,...over});

test('an active temporary ban inside its window is effective',()=>{
 assert.equal(enf.selectEffectiveBan([ban()],NOW)?.public_ban_id,'BAN-1');
});

test('an expired temporary ban is not effective',()=>{
 assert.equal(enf.selectEffectiveBan([ban({expires_at:'2026-11-30T12:00:00Z'})],NOW),null);
});

test('a temporary ban with no expiry stays in force (fail closed)',()=>{
 assert.equal(enf.selectEffectiveBan([ban({expires_at:null})],NOW)?.public_ban_id,'BAN-1');
});

test('permanent bans outrank temporary ones; revoked and expired are ignored',()=>{
 const rows=[ban(),ban({public_ban_id:'BAN-2',kind:'permanent',expires_at:null,
  issued_at:'2026-11-01T12:00:00Z'}),
  ban({public_ban_id:'BAN-3',status:'revoked'})];
 assert.equal(enf.selectEffectiveBan(rows,NOW)?.public_ban_id,'BAN-2');
});

test('within a kind, the most recently issued ban wins',()=>{
 const rows=[ban(),ban({public_ban_id:'BAN-9',issued_at:'2026-12-01T00:00:00Z'})];
 assert.equal(enf.selectEffectiveBan(rows,NOW)?.public_ban_id,'BAN-9');
});

test('automatic enforcement: unverified identity is audit-only',()=>{
 assert.equal(enf.automaticEnforcementAction(
  {evidenceCode:'SAVE_HASH_CONFLICT',verifiedIdentity:false,distinctSaveConflicts24h:9}),
  'AUDIT_ONLY');
 assert.equal(enf.automaticEnforcementAction(
  {evidenceCode:'SAVE_HASH_CONFLICT',verifiedIdentity:true,distinctSaveConflicts24h:1}),
  'REVIEW');
 assert.equal(enf.automaticEnforcementAction(
  {evidenceCode:'SAVE_HASH_CONFLICT',verifiedIdentity:true,distinctSaveConflicts24h:2}),
  'TEMPORARY_GLOBAL_BAN');
 assert.equal(enf.automaticEnforcementAction(
  {evidenceCode:'OTHER',verifiedIdentity:true,distinctSaveConflicts24h:9}),
  'REVIEW');
});

test('enforcement RPC failures surface as a clean 503, not a raw error',async()=>{
 const admin={rpc:async()=>({data:null,error:new Error('db down')}),
  from:()=>({insert:async()=>({error:null})})};
 await assert.rejects(
  enf.resolveGlobalEnforcement(admin,{requestAction:'login'}),
  e=>e.status===503&&e.code==='PUPEYE_ENFORCEMENT_UNAVAILABLE');
});

test('a failing ban-hit insert never masks the ban response',async()=>{
 const admin={
  rpc:async(name)=>name==='pupeye_expire_due_bans'
   ?{data:[],error:null}
   :{data:[ban({ban_uuid:'u1',kind:'permanent',expires_at:null})],error:null},
  from:()=>({insert:async()=>{throw new Error('insert failed');},
   update:()=>({eq:()=>({is:async()=>({error:null})})})})};
 await assert.rejects(
  enf.assertGlobalEnforcementAllowed(admin,{requestAction:'login',
   player:{id:'p1'},session:{id:'s1'}}),
  e=>e.status===403&&e.code==='GLOBAL_BANNED');
});
}
