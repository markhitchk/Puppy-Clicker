import test from 'node:test';
import assert from 'node:assert/strict';
import {crossPlay} from '../supabase/functions/pup-web-auth/crossPlay.ts';
import {newBetaKotlinSave} from '../supabase/functions/_shared/beta-economy.ts';
import {applyBetaLiveGameplay} from '../supabase/functions/_shared/beta-live-gameplay.ts';
import {projectKotlinCloudSave} from '../src/native/src/production/kotlinCloudPreview.js';
import {
 freshGame,sanitizeGame,tap,purchase,buyUpgradeTicket,ticketShopCost,
 buySkillNode,respecPrestigeTree,prestigeTreePointsSpent,claimDailyReward,
} from '../src/native/src/engine/game.js';
import {crossplayDb} from './helpers/crossplay-db.js';

globalThis.Deno={env:{get:()=>'unit-test-only-casino-secret-at-least-24-characters'}};

// Seed a Kotlin save with extra flat values; skill-tree keys follow the
// prestige_skill_<id>_v6 shape and are typed "int" like the roots.
const seed=(over={},tree={})=>{
 const save=newBetaKotlinSave();
 const store=save.stores.puppy_clicker_save;
 Object.assign(store.values,over);
 for(const [id,rank] of Object.entries(tree)){
  store.values['prestige_skill_'+id+'_v6']=rank;
  store.types['prestige_skill_'+id+'_v6']='int';
 }
 return save;
};
const values=db=>db.row().save_data.stores.puppy_clicker_save.values;
const play=(db,intent,revision=db.row()?.revision)=>crossPlay(db.admin,db.account,{action:'gameplay',expectedRevision:revision,intent});
const projectSave=save=>projectKotlinCloudSave(JSON.stringify(save));
const projectDb=db=>projectSave(db.row().save_data);

test('server skill buy: root purchase matches the client engine exactly',async()=>{
 const s=seed({prestige_count_v6:1,prestige_skill_points_v6:20});
 const db=crossplayDb(structuredClone(s));
 const g=projectSave(s);
 assert.equal(buySkillNode(g,'TAP_TRAINING'),true);
 await play(db,{type:'skill',skill:'TAP_TRAINING'});
 assert.equal(values(db).prestige_skill_tap_training_v6,1);
 assert.equal(values(db).prestige_skill_points_v6,19);
 const projected=projectDb(db);
 assert.equal(projected.prestigeSkills.TAP_TRAINING,g.prestigeSkills.TAP_TRAINING);
 assert.equal(projected.skillPoints,g.skillPoints);
});

test('server skill buy: follow-on is locked until its root reaches rank 3, then matches the client',async()=>{
 const s=seed({prestige_count_v6:1,prestige_skill_points_v6:20});
 const db=crossplayDb(structuredClone(s));
 const g=projectSave(s);
 assert.equal(buySkillNode(g,'COMBO_KEEPER'),false);
 await assert.rejects(play(db,{type:'skill',skill:'COMBO_KEEPER'}),{message:'SKILL_UNAVAILABLE'});
 assert.equal(db.writes(),0);
 for(let i=0;i<3;i++){
  assert.equal(buySkillNode(g,'TAP_TRAINING'),true);
  await play(db,{type:'skill',skill:'tap_training'});
 }
 assert.equal(buySkillNode(g,'COMBO_KEEPER'),true);
 await play(db,{type:'skill',skill:'combo_keeper'});
 // Root costs 1+1+2 on the legacy curve, follow-on rank 1 costs 1.
 assert.equal(values(db).prestige_skill_points_v6,15);
 assert.equal(values(db).prestige_skill_combo_keeper_v6,1);
 const projected=projectDb(db);
 assert.equal(projected.prestigeSkills.TAP_TRAINING,g.prestigeSkills.TAP_TRAINING);
 assert.equal(projected.skillTree.COMBO_KEEPER,g.skillTree.COMBO_KEEPER);
 assert.equal(projected.skillPoints,g.skillPoints);
});

test('server skill buy: capstone needs both follow-ons and costs a flat 3, matching the client',async()=>{
 const s=seed({prestige_count_v6:1,prestige_skill_points_v6:10},{tap_training:3,combo_keeper:1});
 const db=crossplayDb(structuredClone(s));
 const g=projectSave(s);
 assert.equal(buySkillNode(g,'GOLDEN_PAW'),false);
 await assert.rejects(play(db,{type:'skill',skill:'GOLDEN_PAW'}),{message:'SKILL_UNAVAILABLE'});
 assert.equal(db.writes(),0);
 assert.equal(buySkillNode(g,'CRIT'),true);
 await play(db,{type:'skill',skill:'CRIT'});
 assert.equal(buySkillNode(g,'GOLDEN_PAW'),true);
 await play(db,{type:'skill',skill:'golden_paw'});
 assert.equal(values(db).prestige_skill_golden_paw_v6,1);
 assert.equal(values(db).prestige_skill_points_v6,6);
 const projected=projectDb(db);
 assert.deepEqual(projected.skillTree,g.skillTree);
 assert.equal(projected.skillPoints,g.skillPoints);
});

test('server skill buy: unknown ids, maxed roots and empty points are rejected like the client',async()=>{
 const s=seed({prestige_count_v6:1,prestige_skill_points_v6:0},{tap_training:5});
 const db=crossplayDb(structuredClone(s));
 const g=projectSave(s);
 await assert.rejects(play(db,{type:'skill',skill:'BOGUS_NODE'}),{message:'UNKNOWN_SKILL'});
 await assert.rejects(play(db,{type:'skill',skill:'better_treats'}),{message:'UNKNOWN_SKILL'});
 assert.equal(buySkillNode(g,'TAP_TRAINING'),false); // maxed root
 await assert.rejects(play(db,{type:'skill',skill:'TAP_TRAINING'}),{message:'SKILL_UNAVAILABLE'});
 assert.equal(buySkillNode(g,'AUTO_TRAINING'),false); // no skill points
 await assert.rejects(play(db,{type:'skill',skill:'AUTO_TRAINING'}),{message:'SKILL_UNAVAILABLE'});
 assert.equal(db.writes(),0);
});

test('server skillRespec refunds every prestige-branch point and never touches upgrades',async()=>{
 const s=seed(
  {prestige_count_v6:1,prestige_skill_points_v6:3,prestige_total_points_v6:18,upgrade_better_treats:7},
  {tap_training:5,combo_keeper:2,crit:1,golden_paw:1});
 const store=s.stores.puppy_clicker_save;
 store.types.upgrade_better_treats='int';
 const db=crossplayDb(structuredClone(s));
 const g=projectSave(s);
 // Roots 1+1+2+2+3=9, Combo Keeper 1+1=2, Crit 1, Golden Paw capstone 3.
 assert.equal(prestigeTreePointsSpent(g),15);
 assert.equal(respecPrestigeTree(g),true);
 await play(db,{type:'skillRespec'});
 const v=values(db);
 assert.equal(v.prestige_skill_points_v6,18);
 for(const id of ['tap_training','combo_keeper','crit','golden_paw'])assert.equal(v['prestige_skill_'+id+'_v6'],0);
 assert.equal(v.upgrade_better_treats,7);
 const projected=projectDb(db);
 assert.deepEqual(projected.prestigeSkills,g.prestigeSkills);
 assert.deepEqual(projected.skillTree,g.skillTree);
 assert.equal(projected.skillPoints,g.skillPoints);
 assert.equal(projected.upgrades.better_treats,7);
});

test('server skillRespec requires at least one prestige, like the client',async()=>{
 const s=seed({prestige_count_v6:0,prestige_skill_points_v6:0},{tap_training:2});
 const db=crossplayDb(structuredClone(s));
 assert.equal(respecPrestigeTree(projectSave(s)),false);
 await assert.rejects(play(db,{type:'skillRespec'}),{message:'SKILL_UNAVAILABLE'});
 assert.equal(db.writes(),0);
});

test('server purchase: chained upgrades are locked until the previous node is owned',async()=>{
 const s=seed({treats:100000,bones_v7:100});
 const db=crossplayDb(structuredClone(s));
 const g=projectSave(s);
 assert.equal(purchase(g,{id:'golden_bowl'}),false);
 await assert.rejects(play(db,{type:'purchase',upgradeId:'golden_bowl'}),{message:'UPGRADE_LOCKED'});
 assert.equal(db.writes(),0);
 assert.equal(purchase(g,{id:'better_treats'}),true);
 await play(db,{type:'purchase',upgradeId:'better_treats'});
 assert.equal(purchase(g,{id:'golden_bowl'}),true);
 await play(db,{type:'purchase',upgradeId:'golden_bowl'});
 assert.equal(values(db).treats,g.treats);
 assert.equal(values(db).bones_v7,g.bones);
 const projected=projectDb(db);
 assert.deepEqual(projected.upgrades,g.upgrades);
});

test('server purchase: legacy ownership is grandfathered past an unmet prerequisite',async()=>{
 const s=seed({treats:100000,bones_v7:100,upgrade_golden_bowl:2});
 s.stores.puppy_clicker_save.types.upgrade_golden_bowl='int';
 const db=crossplayDb(structuredClone(s));
 const g=projectSave(s);
 assert.equal(g.upgrades.better_treats,0);
 assert.equal(purchase(g,{id:'golden_bowl'}),true);
 await play(db,{type:'purchase',upgradeId:'golden_bowl'});
 assert.equal(values(db).upgrade_golden_bowl,3);
 assert.equal(values(db).treats,g.treats);
});

test('server purchase: Bulk Buyer and Bargain Hound discounts match client cost()',async()=>{
 const s=seed({treats:10000,bones_v7:100},{smart_shopper:5,bulk_buyer:3,bargain_hound:1});
 const db=crossplayDb(structuredClone(s));
 const g=projectSave(s);
 // Combined discount 100-25-9-10=56% (above the 50% floor): 35*56/100=19.
 assert.equal(purchase(g,{id:'better_treats'}),true);
 assert.equal(g.treats,10000-19);
 await play(db,{type:'purchase',upgradeId:'better_treats'});
 assert.equal(values(db).treats,g.treats);
});

test('server ticket shop: Bargain Finder discount matches client ticketShopCost()',async()=>{
 const s=seed({pup_coins_v7:1000},{bargain_finder:3});
 const db=crossplayDb(structuredClone(s));
 const g=projectSave(s);
 assert.equal(ticketShopCost('COMMON',0,15),212);
 assert.equal(buyUpgradeTicket(g,'COMMON'),true);
 await play(db,{type:'ticket',rarity:'common'});
 assert.equal(values(db).pup_coins_v7,g.pupCoins);
 assert.equal(values(db).upgrade_ticket_common,g.ticketInventory.COMMON);
});

test('server daily: Streak Saver bridges exactly one missed day, matching the client',async()=>{
 const today=Math.floor(Date.now()/86400000);
 const withSaver=seed({treats:1000,daily_claim_day:today-2,daily_streak_v5:5},{streak_saver:1});
 const db=crossplayDb(structuredClone(withSaver));
 const g=projectSave(withSaver);
 assert.equal(claimDailyReward(g,today),true);
 await play(db,{type:'daily'});
 assert.equal(values(db).daily_streak_v5,6);
 assert.equal(values(db).treats,g.treats);
 assert.equal(projectDb(db).dailyStreak,g.dailyStreak);

 const noSaver=seed({treats:1000,daily_claim_day:today-2,daily_streak_v5:5});
 const db2=crossplayDb(structuredClone(noSaver));
 const g2=projectSave(noSaver);
 assert.equal(claimDailyReward(g2,today),true);
 await play(db2,{type:'daily'});
 assert.equal(values(db2).daily_streak_v5,1);
 assert.equal(values(db2).treats,g2.treats);
});

test('projection carries tree ranks and derives the Treat Machine bonus',()=>{
 const s=seed({upgrade_chew_toy:10},{treat_machine:3,combo_keeper:2});
 s.stores.puppy_clicker_save.types.upgrade_chew_toy='int';
 const g=projectSave(s);
 assert.equal(g.skillTree.TREAT_MACHINE,3);
 assert.equal(g.skillTree.COMBO_KEEPER,2);
 // floor((1+0) * 10 upgrades * 1.3) = 13, exactly the client derivation.
 assert.equal(g.activeBonus,13);
});

test('server tap matches client tap: Treat Machine, Pack Leader, Combo Keeper, Crit',t=>{
 t.mock.method(Math,'random',()=>0.999); // no crit, no ticket drop
 const now=1_800_000_000_000;
 const run=(tree,over,clientSetup)=>{
  const s=newBetaKotlinSave(now);
  const store=s.stores.puppy_clicker_save;
  Object.assign(store.values,{treats:0,happiness:100,fullness:100,energy:100,cleanliness_v5:100,bond_v5:10},over);
  for(const [id,rank] of Object.entries(tree)){store.values['prestige_skill_'+id+'_v6']=rank;store.types['prestige_skill_'+id+'_v6']='int';}
  const out=applyBetaLiveGameplay(s,{type:'tap'},now);
  const g=sanitizeGame(clientSetup(freshGame()));
  tap(g,now,()=>0.999);
  return {server:out.stores.puppy_clicker_save.values,client:g};
 };
 // 10th tap at combo 31: derived bonus floor(10*1.3)=13, Pack Leader doubles it.
 const a=run({treat_machine:3,pack_leader:1},
  {total_taps:9,legitimate_taps_v7:9,beta_combo_v1:30,beta_last_tap_at_v1:now-100,upgrade_chew_toy:10},
  g=>{g.totalTaps=9;g.legitimateTaps=9;g.combo=30;g.lastTapMs=now-100;g.treats=0;g.upgrades.chew_toy=10;g.skillTree.TREAT_MACHINE=3;g.skillTree.PACK_LEADER=1;return g;});
 assert.equal(a.server.treats,28); // 1 click + 1 care + 13*2
 assert.equal(a.client.treats,28);
 assert.equal(a.server.beta_combo_v1,a.client.combo);
 // Combo Keeper rank 3 widens the window to 1500ms: a 1400ms gap keeps the combo.
 const b=run({combo_keeper:3},
  {total_taps:4,legitimate_taps_v7:4,beta_combo_v1:5,beta_last_tap_at_v1:now-1400},
  g=>{g.totalTaps=4;g.legitimateTaps=4;g.combo=5;g.lastTapMs=now-1400;g.treats=0;g.skillTree.COMBO_KEEPER=3;return g;});
 assert.equal(b.server.beta_combo_v1,6);
 assert.equal(b.client.combo,6);
 assert.equal(b.server.treats,b.client.treats);
 // Without Combo Keeper the same gap resets the combo on both sides.
 const c=run({},
  {total_taps:4,legitimate_taps_v7:4,beta_combo_v1:5,beta_last_tap_at_v1:now-1400},
  g=>{g.totalTaps=4;g.legitimateTaps=4;g.combo=5;g.lastTapMs=now-1400;g.treats=0;return g;});
 assert.equal(c.server.beta_combo_v1,1);
 assert.equal(c.client.combo,1);
});

test('server tap matches client tap: Crit and Golden Paw rolls pay identically',t=>{
 t.mock.method(Math,'random',()=>0); // crit roll succeeds, ticket drop lands
 const now=1_800_000_000_000;
 const s=newBetaKotlinSave(now);
 const store=s.stores.puppy_clicker_save;
 Object.assign(store.values,{treats:0,total_taps:4,legitimate_taps_v7:4,beta_last_tap_at_v1:now-100,
  happiness:100,fullness:100,energy:100,cleanliness_v5:100,bond_v5:10});
 for(const [id,rank] of Object.entries({crit:3,golden_paw:1})){
  store.values['prestige_skill_'+id+'_v6']=rank;store.types['prestige_skill_'+id+'_v6']='int';
 }
 const out=applyBetaLiveGameplay(s,{type:'tap'},now);
 const v=out.stores.puppy_clicker_save.values;
 const g0=freshGame();
 g0.totalTaps=4;g0.legitimateTaps=4;g0.lastTapMs=now-100;g0.treats=0;
 g0.skillTree.CRIT=3;g0.skillTree.GOLDEN_PAW=1;
 const g=sanitizeGame(g0);
 tap(g,now,()=>0);
 // (1 click + 1 care) * 10 Golden Paw crit = 20 on both sides, plus a Common ticket.
 assert.equal(v.treats,20);
 assert.equal(g.treats,20);
 assert.equal(v.upgrade_ticket_common,1);
 assert.equal(g.ticketInventory.COMMON,1);
});
