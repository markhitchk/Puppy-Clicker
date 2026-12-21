import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {ADVENT_REWARDS,ADVENT_START,ADVENT_END,ADVENT_CLAIMS_KEY,adventClaims,adventPhase,adventDoorState,requireAdventReward,availableAdventDoors} from '../supabase/functions/_shared/advent-calendar.js';
import {christmasBannerState} from '../supabase/functions/_shared/christmas-gift.js';
import {crossPlay} from '../supabase/functions/pup-web-auth/crossPlay.ts';
import {newBetaKotlinSave} from '../supabase/functions/_shared/beta-economy.ts';
import {projectKotlinCloudSave} from '../src/game/src/production/kotlinCloudPreview.js';
import {crossplayDb} from './helpers/crossplay-db.js';

test('25 doors and exact UTC event boundaries',()=>{
 assert.equal(ADVENT_REWARDS.length,25);
 assert.equal(new Set(ADVENT_REWARDS.map(r=>r.id)).size,25);
 assert.equal(adventPhase(ADVENT_START-1),'upcoming');
 assert.equal(adventPhase(ADVENT_START),'active');
 assert.equal(adventPhase(ADVENT_END-1),'active');
 assert.equal(adventPhase(ADVENT_END),'ended');
 assert.equal(adventDoorState(ADVENT_REWARDS[0],[],ADVENT_START),'available');
 assert.equal(adventDoorState(ADVENT_REWARDS[1],[],ADVENT_START),'locked');
 assert.equal(adventDoorState(ADVENT_REWARDS[0],[],ADVENT_END),'expired');
 assert.equal(adventDoorState(ADVENT_REWARDS[0],[ADVENT_REWARDS[0].id],ADVENT_END),'claimed');
 assert.equal(adventClaims(['2026-12-01','2026-12-01','2026-12-26','2027-12-01']).length,1);
 assert.throws(()=>requireAdventReward('2026-12-01',[],ADVENT_START-1),{message:'ADVENT_CLOSED'});
 assert.throws(()=>requireAdventReward('2026-12-25',[],ADVENT_START),{message:'ADVENT_DAY_LOCKED'});
 assert.throws(()=>requireAdventReward('2026-12-01',['2026-12-01'],ADVENT_START),{message:'ADVENT_ALREADY_CLAIMED'});
 assert.equal(requireAdventReward('2026-12-01',[],ADVENT_END-1).day,1);
 // Catch-up runs through December 31 23:59 UTC (midnight UTC end).
 assert.equal(new Date(ADVENT_END).toISOString(),'2027-01-01T00:00:00.000Z');
 assert.equal(adventDoorState(ADVENT_REWARDS[0],[],Date.UTC(2026,11,28)),'available');
 assert.equal(availableAdventDoors(['2026-12-01'],Date.UTC(2026,11,13,8)).length,12);
 assert.equal(ADVENT_REWARDS[24].treats,10000);
});

const claim=(db,id,operationId,extra={})=>crossPlay(db.admin,db.account,{
 action:'gameplay',expectedRevision:db.row().revision,operationId,
 intent:{type:'claimAdvent',id,...extra}
});
test('authoritative account claim ignores client quantities and deduplicates across distinct operation IDs',async t=>{
 t.mock.method(Date,'now',()=>Date.UTC(2026,11,25,12));
 const db=crossplayDb(newBetaKotlinSave(),{webOnly:true});
 const day='2026-12-25';
 const first=await claim(db,day,'11111111-1111-4111-8111-111111111111',{amount:999999,now:0});
 assert.equal(first.saved,true);
 assert.equal(first.operationId,'11111111-1111-4111-8111-111111111111');
 const projected=projectKotlinCloudSave(first.cloud.saveJson);
 assert.deepEqual(projected.adventClaims,[day]);
 assert.equal(projected.treats,0);
 assert.equal(projected.bones,0);
 assert.equal(projected.pupCoins,0);
 const second=await claim(db,day,'22222222-2222-4222-8222-222222222222');
 assert.equal(second.duplicate,true);
 assert.equal(second.operationId,'22222222-2222-4222-8222-222222222222');
 assert.equal(db.writes(),1);
 assert.deepEqual(db.row().save_data.stores.puppy_clicker_save.values[ADVENT_CLAIMS_KEY],[day]);
 await claim(db,'2026-12-01','33333333-3333-4333-8333-333333333333');
 assert.equal(db.writes(),2);
 assert.equal(db.gifts().length,2);
 const id=db.gifts()[0].id;
 const redeem=operationId=>crossPlay(db.admin,db.account,{action:'gameplay',expectedRevision:db.row().revision,operationId,intent:{type:'claimInboxReward',id,amount:999999}});
 const result=await redeem('44444444-4444-4444-8444-444444444444');
 assert.equal(projectKotlinCloudSave(result.cloud.saveJson).treats,500);
 assert.equal((await redeem('55555555-5555-4555-8555-555555555555')).duplicate,true);
 assert.equal(db.writes(),3);
});
test('future and closed doors refuse claims, including forged client timestamps',async t=>{
 t.mock.method(Date,'now',()=>ADVENT_START);
 const db=crossplayDb(newBetaKotlinSave(),{webOnly:true});
 await assert.rejects(claim(db,'2026-12-25','11111111-1111-4111-8111-111111111111',{now:ADVENT_END-1}),{message:'ADVENT_DAY_LOCKED'});
 await assert.rejects(claim(db,'2026-12-26','22222222-2222-4222-8222-222222222222'),{message:'ADVENT_DAY_INVALID'});
 await assert.rejects(claim(db,'2026-12-01',undefined),{message:'PUP_OPERATION_ID_INVALID'});
 assert.equal(db.writes(),0);
});

test('administrative event switches reject new Advent claims without altering balances',async t=>{
 t.mock.method(Date,'now',()=>ADVENT_START);
 for(const eventSettings of [{all_events:false,christmas_2026:true,winter_effects:true},{all_events:true,christmas_2026:false,winter_effects:true}]){
  const db=crossplayDb(newBetaKotlinSave(),{webOnly:true,eventSettings});
  await assert.rejects(claim(db,'2026-12-01','11111111-1111-4111-8111-111111111111'),{message:'ADVENT_DISABLED'});assert.equal(db.writes(),0);
 }
});

test('Play banner announces waiting gifts, then the Elf/Reindeer choice',()=>{
 const base={adventClaims:[],christmasGiftChoice:null,unlockedPuppies:[],enabled:true};
 assert.deepEqual(christmasBannerState({...base,now:Date.UTC(2026,11,13,8)}),{kind:'advent',count:13});
 assert.equal(christmasBannerState({...base,now:Date.UTC(2026,11,13,8),enabled:false}),null);
 assert.equal(christmasBannerState({...base,now:Date.UTC(2026,10,30)}),null);
 const all=ADVENT_REWARDS.map(r=>r.id);
 assert.equal(christmasBannerState({...base,now:Date.UTC(2026,11,13,8),adventClaims:all.slice(0,13)}),null);
 // Christmas Day: the choice outranks unopened doors.
 assert.deepEqual(christmasBannerState({...base,now:Date.UTC(2026,11,25,16)}),{kind:'gift'});
 // Already chosen, or owning both, falls back to the doors.
 assert.deepEqual(christmasBannerState({...base,now:Date.UTC(2026,11,26,16),christmasGiftChoice:'v2_elf'}),{kind:'advent',count:25});
 assert.deepEqual(christmasBannerState({...base,now:Date.UTC(2026,11,26,16),unlockedPuppies:['v2_elf','v2_reindeer']}),{kind:'advent',count:25});
 assert.equal(christmasBannerState({...base,now:Date.UTC(2027,0,1)}),null);
 // Mobile and desktop Play: both banners render compact (one line)
 // so they stop squeezing the stage/energy/tap items, the Christmas
 // dismissal is stored so it survives tab switches, and the puppy
 // platform can actually shrink below its old floors on short screens.
 const app=readFileSync(new URL('../src/game/App.jsx',import.meta.url),'utf8');
 assert.match(app,/<ChristmasEventBanner banner=\{christmasBanner\} compact\/>/);
 assert.match(app,/<AnnouncementBanner announcement=\{announcement\} compact\/>/);
 assert.match(app,/pup-christmas-banner-dismissed/);
 assert.match(app,/paddingVertical:compact\?6:9/);
 const design=readFileSync(new URL('../src/game/web/WebsiteDesign.jsx',import.meta.url),'utf8');
 assert.match(design,/minHeight:desktop\?376:196/);
});

const claimAll=(db,operationId)=>crossPlay(db.admin,db.account,{
 action:'gameplay',expectedRevision:db.row().revision,operationId,
 intent:{type:'claimAdventAll',amount:999999}
});
test('Claim All opens every available door and redeems in one action',async t=>{
 t.mock.method(Date,'now',()=>Date.UTC(2026,11,13,8));
 const db=crossplayDb(newBetaKotlinSave(),{webOnly:true});
 // One door opened the old way first: its waiting reward is included.
 await claim(db,'2026-12-01','11111111-1111-4111-8111-111111111111');
 const result=await claimAll(db,'22222222-2222-4222-8222-222222222222');
 assert.equal(result.saved,true);
 assert.equal(result.adventLabels.length,13);
 const projected=projectKotlinCloudSave(result.cloud.saveJson);
 assert.equal(projected.adventClaims.length,13);
 assert.equal(projected.treats,13*500);
 assert.ok(db.gifts().every(g=>g.claimed));
 // Nothing left: a second Claim All is an empty no-op, not an error.
 const again=await claimAll(db,'33333333-3333-4333-8333-333333333333');
 assert.equal(again.duplicate,true);
 assert.deepEqual(again.adventLabels,[]);
});
test('Claim All refuses without a durable operation id and when disabled',async t=>{
 t.mock.method(Date,'now',()=>Date.UTC(2026,11,13,8));
 const db=crossplayDb(newBetaKotlinSave(),{webOnly:true});
 await assert.rejects(claimAll(db,undefined),{message:'PUP_OPERATION_ID_INVALID'});
 const off=crossplayDb(newBetaKotlinSave(),{webOnly:true,eventSettings:{all_events:true,christmas_2026:false,winter_effects:true}});
 await assert.rejects(claimAll(off,'11111111-1111-4111-8111-111111111111'),{message:'ADVENT_DISABLED'});
 assert.equal(off.writes(),0);
});

test('migration extends catch-up and redeems Claim All through the inbox',()=>{
 const sql=readFileSync(new URL('../supabase/migrations/20261213083000_advent_claim_all.sql',import.meta.url),'utf8');
 const utc=readFileSync(new URL('../supabase/migrations/20261220210000_christmas_gift_utc_window.sql',import.meta.url),'utf8');
 assert.equal((utc.match(/2027-01-01 00:00:00\+00/g)||[]).length,3);
 assert.doesNotMatch(utc,/08:00:00/);
 assert.match(utc,/create or replace function public\.pup_advent_queue\(p_account uuid, p_day text, p_revision bigint\)/i);
 assert.match(utc,/create or replace function public\.pup_advent_claim_all\(p_account uuid, p_revision bigint\)/i);
 assert.match(sql,/create or replace function public\.pup_advent_claim_all\(p_account uuid, p_revision bigint\)/i);
 assert.match(sql,/puppy_web\.pup_reward_redeem_checked\(p_account,inbox_id,s\.revision\)/);
 assert.match(sql,/raise exception 'ADVENT_CLAIM_ALL_FAILED/);
 assert.equal((sql.match(/2027-01-01 08:00:00\+00/g)||[]).length,2);
 assert.match(sql,/revoke all on function public\.pup_advent_claim_all\(uuid,bigint\) from public,anon,authenticated/);
 assert.match(sql,/grant execute on function public\.pup_advent_claim_all\(uuid,bigint\) to service_role/);
});
