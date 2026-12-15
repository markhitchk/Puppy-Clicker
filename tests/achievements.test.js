import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ACHIEVEMENTS,achievementStatuses,settleGuestAchievements} from '../src/native/src/engine/progression.js';
import {freshGame} from '../src/native/src/engine/game.js';
import {crossPlay} from '../supabase/functions/pup-web-auth/crossPlay.ts';
import {newBetaKotlinSave} from '../supabase/functions/_shared/beta-economy.ts';
import {crossplayDb} from './helpers/crossplay-db.js';

globalThis.Deno={env:{get:()=>'unit-test-only-casino-secret-at-least-24-characters'}};

const app=readFileSync(new URL('../src/native/App.jsx',import.meta.url),'utf8');
const rewards=app.slice(app.indexOf('function RewardsScreen'),app.indexOf('const CASINO_ART'));
const LEGACY_IDS=['first_treat','snack_stash','puppy_pro','combo_hero','ticket_hunter','big_taps','auto_pup','happy_home','level_ten'];

test('achievements group renders rows directly: no nested legacy Card, one header',()=>{
 // The bug: a <Card title="🏆 ACHIEVEMENTS"> inside the group duplicated the
 // title/count and triple-nested the Completed collapsible.
 assert.ok(!rewards.includes('ACHIEVEMENTS"'),'legacy inner Card title is gone');
 assert.ok(!rewards.includes("subtitle={achievementsDone+' / '+ACHIEVEMENTS.length+' awarded'}"),'duplicated count subtitle is gone');
 // Exactly one achievements header: the group itself, with the dynamic count.
 assert.equal((rewards.match(/label=\{tr\("achievements"\)\}/g)||[]).length,1);
 assert.match(rewards,/tr\("completedAwards",\{done:achievementsDone,total:ACHIEVEMENTS\.length\}\)/);
 // The XP explainer survives exactly once, as a muted line in the group.
 assert.equal((rewards.match(/Earn \+50 XP for completed achievements/g)||[]).length,1);
 // Unawarded rows show progress; the Completed collapsible still exists.
 assert.match(rewards,/Math\.min\(item\.progress,item\.target\)\+' \/ '\+item\.target/);
 assert.match(rewards,/tr\("completedAchievements"\)/);
 assert.match(rewards,/fa-check" size=\{12\}\/> \+50 XP/);
});

test('the original nine achievements are unchanged in id, target and order',()=>{
 const legacy=ACHIEVEMENTS.slice(0,9);
 assert.deepEqual(legacy.map(a=>a.id),LEGACY_IDS);
 assert.deepEqual(legacy.map(a=>a.target),[1,100,1000,20,1,25,50,90,10]);
 const probe=freshGame();
 Object.assign(probe,{lifetimeTreats:500,bestCombo:20,totalTicketsFound:1,clickPower:25,bones:50});
 const statuses=achievementStatuses(probe);
 const byId=Object.fromEntries(statuses.map(s=>[s.id,s]));
 assert.equal(byId.first_treat.progress,500);
 assert.equal(byId.combo_hero.progress,20);
 assert.equal(byId.ticket_hunter.progress,1);
 assert.equal(byId.big_taps.progress,25);
 assert.equal(byId.auto_pup.progress,50);
 assert.equal(byId.happy_home.progress,100);
});

test('expanded set: 50 achievements, unique ids, all paying the standard 50 XP',()=>{
 assert.equal(ACHIEVEMENTS.length,50);
 assert.equal(new Set(ACHIEVEMENTS.map(a=>a.id)).size,50);
 assert.ok(ACHIEVEMENTS.every(a=>a.xpReward===50));
 assert.ok(ACHIEVEMENTS.every(a=>a.title&&a.emoji&&a.description&&a.target>0&&typeof a.progress==='function'));
});

test('fresh save: every progress is finite and no later-game achievement is pre-completed',()=>{
 const statuses=achievementStatuses(freshGame());
 assert.ok(statuses.every(s=>Number.isFinite(s.progress)&&s.progress>=0));
 const newOnes=statuses.filter(s=>!LEGACY_IDS.includes(s.id));
 assert.ok(newOnes.every(s=>!s.completed),newOnes.filter(s=>s.completed).map(s=>s.id).join(','));
});

const richSave=()=>{
 const g=freshGame();
 Object.assign(g,{lifetimeTreats:2e15,totalTaps:200000,bestCombo:150,xp:250000,careActions:600,bond:100,
  dailyStreak:30,prestigeCount:30,gachaPulls:300,casinoRoundSerial:300,totalTicketsFound:300,bones:60,clickPower:30});
 g.prestigeSkills={TAP_TRAINING:5,AUTO_TRAINING:5,SMART_SHOPPER:5,TICKET_SENSE:5};
 g.skillTree={COMBO_KEEPER:3,CRIT:3,GOLDEN_PAW:1,NAP_TIME:3,TREAT_MACHINE:3,PACK_LEADER:1,BULK_BUYER:3,BARGAIN_FINDER:3,BARGAIN_HOUND:1,LUCKY_NOSE:3,RARITY_SENSE:3,STREAK_SAVER:1};
 g.unlockedPuppies=Array.from({length:102},(_,i)=>'pup_'+i);
 return g;
};

test('rich save: all 50 achievements complete and settle grants each exactly once',()=>{
 const g=richSave();
 const statuses=achievementStatuses(g);
 assert.ok(statuses.every(s=>s.completed),statuses.filter(s=>!s.completed).map(s=>s.id).join(','));
 const xpBefore=g.xp;
 const granted=settleGuestAchievements(g);
 assert.equal(granted.length,50);
 assert.deepEqual([...granted].sort(),ACHIEVEMENTS.map(a=>a.id).sort());
 // XP is bounded (MAX_PLAYER_XP), so a maxed save simply stays at the cap.
 assert.ok(g.xp>=xpBefore);
 assert.deepEqual(settleGuestAchievements(g),[]);
});

test('skill-tree achievements read real tree state, not skill points alone',()=>{
 const g=freshGame();
 g.skillPoints=99; // Points in hand are not points spent.
 const byId=Object.fromEntries(achievementStatuses(g).map(s=>[s.id,s]));
 assert.equal(byId.tree_first_steps.progress,0);
 assert.equal(byId.tree_invested.progress,0);
 assert.equal(byId.tree_branch_master.progress,0);
 g.prestigeSkills.TAP_TRAINING=3;
 g.skillTree.COMBO_KEEPER=1;
 assert.equal(achievementStatuses(g).find(s=>s.id==='tree_first_steps').progress,2);
 g.skillTree.GOLDEN_PAW=1;
 assert.equal(achievementStatuses(g).find(s=>s.id==='tree_branch_master').progress,1);
});

// --- Server parity: settleBetaAchievements mirrors the same list ---

const seedServer=(over={},tree={})=>{
 const save=newBetaKotlinSave();
 const store=save.stores.puppy_clicker_save;
 Object.assign(store.values,over);
 for(const [id,rank] of Object.entries(tree)){
  store.values['prestige_skill_'+id+'_v6']=rank;
  store.types['prestige_skill_'+id+'_v6']='int';
 }
 return save;
};
const serverValues=db=>db.row().save_data.stores.puppy_clicker_save.values;
const play=(db,intent,revision=db.row()?.revision)=>crossPlay(db.admin,db.account,{action:'gameplay',expectedRevision:revision,intent});

test('server settle awards the expanded achievements from cloud keys, once per id',async()=>{
 const puppies=Array.from({length:60},(_,i)=>'pup_'+i);
 const s=seedServer({
  lifetime_treats:2000000,total_taps:2000,best_combo:60,player_xp_v1:15000,
  care_actions_v5:120,bond_v5:100,daily_streak_v5:8,prestige_count_v6:6,
  prestige_skill_points_v6:50,beta_gacha_pulls_v1:120,beta_casino_rounds_v1:120,
  total_tickets_found:120,bones_v7:60,unlocked_puppies:puppies,
 },{tap_training:3,combo_keeper:1,crit:1,golden_paw:1});
 s.stores.puppy_clicker_save.types.unlocked_puppies='string_set';
 const db=crossplayDb(structuredClone(s));
 const xpBefore=serverValues(db).player_xp_v1;
 // Any successful economy intent settles achievements server-side.
 await play(db,{type:'skill',skill:'TAP_TRAINING'});
 const awarded=serverValues(db).achievement_rewarded_v1;
 for(const id of ['treat_hoard','treat_millionaire','busy_paws','combo_master','level_twentyfive',
   'care_pro','inseparable','streak_week','first_prestige','prestige_five','tree_first_steps',
   'tree_invested','tree_branch_master','puppies_fifty','gacha_hundred','casino_hundred','tickets_hundred'])
  assert.ok(awarded.includes(id),'server awarded '+id);
 for(const id of ['treat_billionaire','combo_legend','level_fifty','tree_deep_roots','puppies_seventyfive','gacha_250'])
  assert.ok(!awarded.includes(id),'server did not award '+id);
 assert.equal(serverValues(db).player_xp_v1,xpBefore+50*awarded.length);
 // A second settle (another intent) pays nothing twice.
 await play(db,{type:'skill',skill:'TAP_TRAINING'});
 assert.equal(serverValues(db).achievement_rewarded_v1.length,awarded.length);
});

test('server casino rounds counter feeds the casino achievements',async()=>{
 const s=seedServer({casino_chips_v7:100000,beta_casino_rounds_v1:9});
 const db=crossplayDb(structuredClone(s));
 await play(db,{type:'slotsStart',wager:20});
 assert.equal(serverValues(db).beta_casino_rounds_v1,10);
 assert.ok(serverValues(db).achievement_rewarded_v1.includes('casino_ten'));
 await play(db,{type:'slotsReveal'});
 await play(db,{type:'slotsStart',wager:20});
 assert.equal(serverValues(db).beta_casino_rounds_v1,11);
});
