// Account Migration SQL executed against disposable PGlite. No prod connection.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite();
const file=p=>fs.readFile(new URL(p,import.meta.url),'utf8');
await db.exec(await file('./fixtures/account-migration-db.sql'));
await db.exec(await file('../supabase/migrations/20261220140000_pup_account_migrations.sql'));
const q=async(sql,args=[])=> (await db.query(sql,args)).rows;
const one=async(sql,args=[])=>Object.values((await q(sql,args))[0])[0];
const staff=crypto.randomUUID();
await q('insert into puppy_pupeye.pupeye_players(id,username) values($1,$2)',[staff,'staffdev']);
let seq=0;
async function makeAccount(name,values,extra={}){
 seq++; const player=crypto.randomUUID(),account=crypto.randomUUID(),auth=crypto.randomUUID();
 await q('insert into auth.users(id,email) values($1,$2)',[auth,name+'@example.test']);
 await q('insert into puppy_pupeye.pupeye_players(id,player_id,friend_code,username,discord_user_id) values($1,$2,$3,$4,$5)',
  [player,'P'+seq,'PUP-TEST-'+seq,name,extra.discord||null]);
 await q(`insert into puppy_accounts.pup_accounts(id,player_uuid,username,discord_user_id,contact_email,parental_settings,parental_pin)
  values($1,$2,$3,$4,$5,$6,$7)`,[account,player,name,extra.discord||null,extra.email||null,
  JSON.stringify(extra.parental||{}),extra.pin||null]);
 const save={format:'puppy-clicker-cloud-save',version:1,identity:{},savedAtEpochMs:1,
  stores:{puppy_clicker_save:{values,types:Object.fromEntries(Object.keys(values).map(k=>[k,typeof values[k]==='string'?'string':Array.isArray(values[k])?'string_set':'long']))},
   puppy_seasonal_v1:{values:extra.seasonal||{},types:{}}}};
 await q('insert into puppy_game.pup_account_saves(player_uuid,account_uuid,revision,generation,save_data) values($1,$2,5,5,$3)',
  [player,account,JSON.stringify(save)]);
 await q('insert into puppy_accounts.pup_web_auth_links(account_uuid,auth_user_id,discord_user_id) values($1,$2,$3)',
  [account,auth,extra.discord||null]);
 await q('insert into puppy_accounts.pup_credential_links(auth_user_id,account_uuid,email) values($1,$2,$3)',
  [auth,account,name+'@example.test']);
 return {player,account,auth,name};
}
const create=(s,t,mode='combine',proof='signed_in_both',note='signed in to both in support')=>
 one('select public.pup_account_migration_create($1,$2,$3,$4,$5,$6,false)',[staff,s,t,mode,proof,note]);
const trans=(id,to)=>one('select public.pup_account_migration_transition($1,$2,$3,$4)',[staff,id,to,'note']);
const preview=id=>one('select public.pup_account_migration_preview($1,$2)',[staff,id]);
const execute=(id,conf)=>one('select public.pup_account_migration_execute($1,$2,$3)',[staff,id,conf]);

// --- Combine happy path with ban carry, parental, dedupe ---
const oldA=await makeAccount('old_one',{treats:100,lifetime_treats:1000,total_taps:50,bones_v7:4,
 unlocked_puppies:['classic','golden'],owned_accessories_v7:['None','Hat'],accessory:'Hat',
 achievement_rewarded_v1:['a1'],upgrade_ticket_common:9995,player_xp_v1:1000,
 care_profile_v1_classic_happiness:40,care_profile_v1_classic_bond:30,
 daily_claim_day:10,daily_streak_v5:9,puppy_style:'classic'},
 {parental:{lockCasino:true,earningsMultiplier:10},email:'old@example.test'});
const newA=await makeAccount('new_one',{treats:50,lifetime_treats:500,total_taps:20,bones_v7:2,
 unlocked_puppies:['classic','poodle'],owned_accessories_v7:['None'],accessory:'None',
 achievement_rewarded_v1:['a2'],upgrade_ticket_common:10,player_xp_v1:500,
 care_profile_v1_classic_happiness:80,daily_claim_day:12,daily_streak_v5:3,puppy_style:'classic'},
 {parental:{lockGacha:true,priceDiscountPercent:90}});
const ban=await one("insert into puppy_pupeye.pupeye_global_bans(public_ban_id,kind,status) values('BAN-1','temporary','active') returning id");
await q("insert into puppy_pupeye.pupeye_ban_targets(ban_uuid,target_type,player_uuid) values($1,'PLAYER',$2)",[ban,oldA.player]);
await q('insert into puppy_game.pup_system_notifications(player_uuid,kind,title,body) values($1,$2,$3,$4)',[oldA.player,'system','Hi','body']);
const code=crypto.randomUUID();
await q('insert into puppy_web.pup_code_redemptions(account_uuid,code_id) values($1,$2),($3,$2)',[oldA.account,code,newA.account]);
await q("insert into puppy_web.pup_reward_inbox(account_uuid,source,source_key,claimed_at) values($1,'advent','d1',now()),($2,'advent','d1',null)",[oldA.account,newA.account]);
await q('insert into puppy_game.pup_web_gameplay_operations(account_uuid,player_uuid,operation_id) values($1,$2,$3)',[oldA.account,oldA.player,'op1']);
let mig=await create('old_one','new_one');
assert.equal(mig.state,'pending_review'); assert.match(mig.reference,/^PUP-MIG-/);
await assert.rejects(create('old_one','new_one'),/MIGRATION_ALREADY_ACTIVE/);
await assert.rejects(trans(mig.id,'executing'),/MIGRATION_STATE_INVALID/);
mig=await preview(mig.id);
assert.equal(mig.preview.totals.result.treats,150);
assert.equal(mig.preview.totals.result.totalTaps,70);
assert.equal(mig.preview.discarded.upgrade_ticket_common,6);
assert.ok(mig.preview.conflicts.some(c=>c.code==='active_ban_carries'&&!c.blocking));
assert.ok(!mig.preview.conflicts.some(c=>c.blocking),JSON.stringify(mig.preview.conflicts));
mig=await trans(mig.id,'ready');
await assert.rejects(execute(mig.id,'wrong'),/MIGRATION_CONFIRMATION_MISMATCH/);
mig=await execute(mig.id,'old_one');
assert.equal(mig.state,'completed'); assert.equal(mig.result.revision,6); assert.equal(mig.result.treats,150);
assert.equal(await one('select count(*)::int from puppy_accounts.pup_accounts where id=$1',[oldA.account]),0);
assert.equal(await one('select count(*)::int from auth.users where id=$1',[oldA.auth]),0);
assert.equal(await one('select count(*)::int from puppy_pupeye.pupeye_ban_targets where player_uuid=$1',[newA.player]),1);
const saved=await one('select save_data from puppy_game.pup_account_saves where account_uuid=$1',[newA.account]);
const vals=saved.stores.puppy_clicker_save.values;
assert.equal(vals.treats,150); assert.equal(vals.daily_streak_v5,3); // later claim day wins
assert.equal(vals.care_profile_v1_classic_happiness,80);
assert.deepEqual(vals.unlocked_puppies.sort(),['classic','golden','poodle','spotty']);
assert.equal(await one('select count(*)::int from puppy_web.pup_code_redemptions where account_uuid=$1',[newA.account]),1);
assert.equal(await one('select count(*)::int from puppy_web.pup_reward_inbox where account_uuid=$1 and claimed_at is not null',[newA.account]),1);
assert.equal(await one('select count(*)::int from puppy_game.pup_web_gameplay_operations where account_uuid=$1',[newA.account]),1);
const parental=await one('select parental_settings from puppy_accounts.pup_accounts where id=$1',[newA.account]);
assert.equal(parental.lockCasino,true); assert.equal(parental.lockGacha,true);
assert.equal(parental.earningsMultiplier,10); assert.equal(parental.priceDiscountPercent,90);
assert.equal(await one("select count(*)::int from puppy_admin.pup_admin_actions where action_code in ('WEB_ACCOUNT_PROGRESS_COMBINED','WEB_ACCOUNT_DELETED')"),2);
// Idempotent re-execute returns result, no double merge.
const again=await execute(mig.id,'old_one');
assert.equal(again.state,'completed');
assert.equal((await one('select save_data from puppy_game.pup_account_saves where account_uuid=$1',[newA.account])).stores.puppy_clicker_save.values.treats,150);

// --- Support email only can never approve ---
const o2=await makeAccount('old_two',{treats:1}); const n2=await makeAccount('new_two',{treats:2});
let m2=await create('old_two','new_two','combine','support_email_only','emailed support');
assert.equal(m2.state,'awaiting_proof');
m2=await trans(m2.id,'pending_review');
await assert.rejects(trans(m2.id,'ready'),/MIGRATION_PROOF_INSUFFICIENT/);
await trans(m2.id,'cancelled');

// --- Unknown save key blocks execute; failure records retryable ---
const o3=await makeAccount('old_three',{treats:1,mystery_key:9}); const n3=await makeAccount('new_three',{treats:2});
let m3=await create('old_three','new_three'); m3=await preview(m3.id);
assert.ok(m3.preview.conflicts.some(c=>c.code==='unknown_save_key'&&c.blocking));
await trans(m3.id,'ready');
await assert.rejects(execute(m3.id,'old_three'),/MIGRATION_BLOCKED/);
assert.equal(await one('select count(*)::int from puppy_accounts.pup_accounts where id=$1',[o3.account]),1);
let failed=await one('select public.pup_account_migration_record_failure($1,$2,$3)',[staff,m3.id,'MIGRATION_BLOCKED']);
assert.equal(failed.state,'failed'); assert.equal(failed.errorCode,'MIGRATION_BLOCKED');
await trans(m3.id,'ready'); await trans(m3.id,'cancelled');

// --- Replace mode + differing Discord block ---
const o4=await makeAccount('old_four',{treats:777},{discord:'111'});
const n4=await makeAccount('new_four',{treats:1},{discord:'222'});
let m4=await create('old_four','new_four','replace'); m4=await preview(m4.id);
assert.ok(m4.preview.conflicts.some(c=>c.code==='discord_differs'&&c.blocking));
await trans(m4.id,'cancelled');
const o5=await makeAccount('old_five',{treats:777}); const n5=await makeAccount('new_five',{treats:1});
let m5=await create('old_five','new_five','replace'); await trans(m5.id,'ready');
m5=await execute(m5.id,'old_five');
assert.equal(m5.result.treats,777);
assert.equal(await one('select username from puppy_accounts.pup_accounts where id=$1',[n5.account]),'new_five');

// --- Permissions: authenticated cannot execute RPCs ---
await db.exec('set role authenticated');
await assert.rejects(one('select public.pup_account_migration_list($1)',[staff]),/permission denied/);
await db.exec('reset role');
console.log('account-migration-postgres: all assertions passed');
