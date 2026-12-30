import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 CHRISTMAS_GIFT_START,CHRISTMAS_GIFT_END,CHRISTMAS_GIFT_KEY,
 CHRISTMAS_GIFT_PUPPIES,christmasGiftPhase,christmasGiftPuppy
} from '../supabase/functions/_shared/christmas-gift.js';
import {crossPlay} from '../supabase/functions/pup-web-auth/crossPlay.ts';
import {newBetaKotlinSave} from '../supabase/functions/_shared/beta-economy.ts';
import {projectKotlinCloudSave} from '../src/game/src/production/kotlinCloudPreview.js';
import {crossplayDb} from './helpers/crossplay-db.js';

test('gift window is Christmas Day through December 31 UTC',()=>{
 assert.equal(new Date(CHRISTMAS_GIFT_START).toISOString(),'2026-12-25T00:00:00.000Z');
 assert.equal(new Date(CHRISTMAS_GIFT_END).toISOString(),'2027-01-01T00:00:00.000Z');
 assert.equal(christmasGiftPhase(CHRISTMAS_GIFT_START-1),'upcoming');
 assert.equal(christmasGiftPhase(CHRISTMAS_GIFT_START),'active');
 assert.equal(christmasGiftPhase(CHRISTMAS_GIFT_END-1),'active');
 assert.equal(christmasGiftPhase(CHRISTMAS_GIFT_END),'ended');
 assert.deepEqual(CHRISTMAS_GIFT_PUPPIES.map(p=>p.id),['v2_elf','v2_reindeer']);
 assert.equal(christmasGiftPuppy('santa'),null);
});

const choose=(db,id,operationId,extra={})=>crossPlay(db.admin,db.account,{
 action:'gameplay',expectedRevision:db.row().revision,operationId,
 intent:{type:'claimChristmasGift',id,...extra}
});

test('choosing Elf queues one gift and a second choice returns the first',async t=>{
 t.mock.method(Date,'now',()=>Date.UTC(2026,11,25,16));
 const db=crossplayDb(newBetaKotlinSave(),{webOnly:true});
 const first=await choose(db,'v2_elf','11111111-1111-4111-8111-111111111111',{amount:999999,now:0});
 assert.equal(first.saved,true);
 assert.equal(first.duplicate,false);
 assert.equal(first.christmasGift,'v2_elf');
 assert.equal(first.rewardLabel,'Puppy: Elf');
 assert.equal(projectKotlinCloudSave(first.cloud.saveJson).christmasGiftChoice,'v2_elf');
 assert.equal(db.row().save_data.stores.puppy_clicker_save.values[CHRISTMAS_GIFT_KEY],'v2_elf');
 // Changing your mind does not queue a second puppy.
 const second=await choose(db,'v2_reindeer','22222222-2222-4222-8222-222222222222');
 assert.equal(second.duplicate,true);
 assert.equal(second.christmasGift,'v2_elf');
 assert.equal(second.rewardLabel,'Puppy: Elf');
 assert.equal(db.writes(),1);
 assert.equal(db.gifts().length,1);
});

test('choice is refused before Christmas Day, after December 31, and for other puppies',async t=>{
 const db=crossplayDb(newBetaKotlinSave(),{webOnly:true});
 t.mock.method(Date,'now',()=>CHRISTMAS_GIFT_START-1);
 await assert.rejects(choose(db,'v2_elf','11111111-1111-4111-8111-111111111111'),
  {message:'CHRISTMAS_GIFT_CLOSED'});
 t.mock.method(Date,'now',()=>CHRISTMAS_GIFT_END);
 await assert.rejects(choose(db,'v2_elf','22222222-2222-4222-8222-222222222222'),
  {message:'CHRISTMAS_GIFT_CLOSED'});
 t.mock.method(Date,'now',()=>CHRISTMAS_GIFT_START);
 await assert.rejects(choose(db,'santa','33333333-3333-4333-8333-333333333333'),
  {message:'CHRISTMAS_GIFT_INVALID'});
 await assert.rejects(choose(db,'v2_elf',undefined),
  {message:'PUP_OPERATION_ID_INVALID'});
 assert.equal(db.writes(),0);
 assert.equal(db.gifts().length,0);
});

test('event switch off refuses the choice without queueing a gift',async t=>{
 t.mock.method(Date,'now',()=>CHRISTMAS_GIFT_START);
 const db=crossplayDb(newBetaKotlinSave(),{webOnly:true,
  eventSettings:{all_events:true,christmas_2026:false,winter_effects:true}});
 await assert.rejects(choose(db,'v2_reindeer','11111111-1111-4111-8111-111111111111'),
  {message:'CHRISTMAS_GIFT_DISABLED'});
 assert.equal(db.writes(),0);
});

test('UTC migration enforces one choice, eligibility, and the UTC window in Postgres',()=>{
 const sql=readFileSync('private/supabase/migrations/20261220210000_christmas_gift_utc_window.sql','utf8');
 assert.match(sql,/p_puppy not in \('v2_elf','v2_reindeer'\)/);
 assert.match(sql,/acct\.username='test'/);
 assert.match(sql,/acct\.created_at>='2026-12-25 00:00:00\+00'/);
 assert.match(sql,/now\(\)<'2026-12-25 00:00:00\+00'/);
 assert.match(sql,/now\(\)>='2027-01-01 00:00:00\+00'/);
 assert.doesNotMatch(sql,/08:00:00\+00/);
 assert.match(sql,/on conflict\(account_uuid,source,source_key\) do nothing/);
 assert.match(sql,/grant execute on function public\.pup_christmas_gift_queue\(uuid,text,bigint\) to service_role/);
});

test('player wording shows the explicit UTC window on page, patch notes, and errors (no Christmas banner on Play)',()=>{
 const page=readFileSync('private/src/pages/Christmas2026.jsx','utf8');
 const play=readFileSync('private/src/game/App.jsx','utf8');
 const notes=readFileSync('private/src/pages/PatchNotesPage.jsx','utf8');
 const errors=readFileSync('private/src/game/web/auth-errors.js','utf8');
 assert.match(page,/Opens December 25 at 12:00 AM UTC/);
 assert.match(page,/choose through December 31 at 11:59 PM UTC/);
 assert.match(page,/December 25 at 12:00 AM UTC through December 31 at 11:59 PM UTC/);
 assert.doesNotMatch(page,/Pacific/);
 assert.doesNotMatch(play,/ChristmasEventBanner|pick by December 31/);
 assert.match(notes,/December 25\\u201331 UTC/);
 assert.match(errors,/outside Dec 25-31 UTC/);
});
