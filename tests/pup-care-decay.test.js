import test from 'node:test';
import assert from 'node:assert/strict';
import {freshGame,care} from '../src/native/src/engine/game.js';
import {applyOfflineCare} from '../src/native/src/engine/careDecay.js';
import {canPerformCare,careTreatCost} from '../src/native/src/engine/careV6.js';
import {setParentalSettings,DEFAULT_PARENTAL_SETTINGS,PARENTAL_EASY_PRESET} from '../src/native/src/engine/parentalSettings.js';
import {transition,initialState} from '../src/native/src/state/reducer.js';
import {projectKotlinCloudSave} from '../src/native/src/production/kotlinCloudPreview.js';
import {applyBetaLiveGameplay} from '../supabase/functions/_shared/beta-live-gameplay.ts';
import {applyBetaEconomy,newBetaKotlinSave} from '../supabase/functions/_shared/beta-economy.ts';

globalThis.Deno={env:{get:()=>'unit-test-only-casino-secret-at-least-24-characters'}};
const MIN=60000,T0=1700000000000;
const meters=g=>({happiness:g.happiness,fullness:g.fullness,energy:g.energy,cleanliness:g.cleanliness,bond:g.bond});
// 120 elapsed minutes at the unified rate: happiness -40, fullness -60,
// energy -30, cleanliness -30, bond unchanged.
const AFTER_120={happiness:60,fullness:40,energy:70,cleanliness:70,bond:10};

function localGameAt(t0){
 const g=freshGame();
 g.careProfiles={classic:{happiness:100,fullness:100,energy:100,cleanliness:100,bond:10}};
 g.careUpdatedAtByPuppy={classic:t0};
 g.lastActiveAt=t0;
 return g;
}
const hydrateAt=(game,now)=>transition(initialState(),{type:'hydrate',game,now});

test('foreground tick settles decay at the unified offline rate',()=>{
 const state=hydrateAt(localGameAt(T0),T0);
 const ticked=transition(state,{type:'foregroundCareTick',now:T0+120*MIN});
 assert.deepEqual(meters(ticked.game),AFTER_120);
 // The tick also persists the active puppy's snapshot and care clock.
 assert.deepEqual(ticked.game.careProfiles.classic,AFTER_120);
 assert.equal(ticked.game.careUpdatedAtByPuppy.classic,T0+120*MIN);
});

test('a single 2-minute tick no longer drains at the old fixed rate',()=>{
 // Regression: the old foregroundCareTick subtracted -1/-2/-1/-1 per tick
 // regardless of elapsed time (~2x the offline rate). At the unified rate
 // 2 minutes costs fullness 1 and nothing else yet.
 const state=hydrateAt(localGameAt(T0),T0);
 const ticked=transition(state,{type:'foregroundCareTick',now:T0+2*MIN});
 assert.deepEqual(meters(ticked.game),{happiness:100,fullness:99,energy:100,cleanliness:100,bond:10});
});

test('foreground tick and offline resume settle identical decay',()=>{
 const base=hydrateAt(localGameAt(T0),T0);
 const ticked=transition(base,{type:'foregroundCareTick',now:T0+120*MIN});
 const resumed=transition(base,{type:'resume',now:T0+120*MIN});
 assert.deepEqual(meters(ticked.game),meters(resumed.game));
});

test('repeated ticks and reloads never double-decay',()=>{
 const state=hydrateAt(localGameAt(T0),T0);
 const once=transition(state,{type:'foregroundCareTick',now:T0+120*MIN});
 const twice=transition(once,{type:'foregroundCareTick',now:T0+120*MIN});
 assert.deepEqual(meters(twice.game),AFTER_120);
 const reloaded=hydrateAt(once.game,T0+120*MIN);
 assert.deepEqual(meters(reloaded.game),AFTER_120);
});

test('decay floors at zero, caps elapsed at 240 minutes, bond never decays',()=>{
 const g=localGameAt(T0);
 Object.assign(g,{happiness:5,fullness:3,energy:2,cleanliness:1,bond:7});
 g.careProfiles.classic={happiness:5,fullness:3,energy:2,cleanliness:1,bond:7};
 const state=hydrateAt(g,T0);
 const ticked=transition(state,{type:'foregroundCareTick',now:T0+600*MIN});
 assert.deepEqual(meters(ticked.game),{happiness:0,fullness:0,energy:0,cleanliness:0,bond:7});
});

test('noWaiting parental setting suspends decay on the client',()=>{
 setParentalSettings(PARENTAL_EASY_PRESET);
 try{
  const g=localGameAt(T0);
  applyOfflineCare(g,T0+120*MIN);
  assert.deepEqual(meters(g),{happiness:100,fullness:100,energy:100,cleanliness:100,bond:10});
 }finally{setParentalSettings(DEFAULT_PARENTAL_SETTINGS);}
});

test('Feed/Groom affordability uses the discounted price the charge uses',()=>{
 setParentalSettings(PARENTAL_EASY_PRESET); // 90% off, like laurenbear/londonboo
 try{
  assert.equal(careTreatCost('feed'),2);
  assert.equal(careTreatCost('wash'),1);
  const g=freshGame();
  Object.assign(g,{treats:5,fullness:50,cleanliness:50});
  // 5 treats is below the undiscounted 20/10 prices but above the real
  // discounted charges, so both buttons must be enabled...
  assert.equal(canPerformCare(g,'feed'),true);
  assert.equal(canPerformCare(g,'wash'),true);
  // ...and the engine charge matches what the button promised.
  assert.equal(care(g,'feed'),true);
  assert.equal(g.treats,3);
  assert.equal(care(g,'wash'),true);
  assert.equal(g.treats,2);
 }finally{setParentalSettings(DEFAULT_PARENTAL_SETTINGS);}
});

test('Feed/Groom affordability uses full price without a discount',()=>{
 setParentalSettings(DEFAULT_PARENTAL_SETTINGS);
 assert.equal(careTreatCost('feed'),20);
 assert.equal(careTreatCost('wash'),10);
 const g=freshGame();
 Object.assign(g,{treats:19,fullness:50,cleanliness:50});
 assert.equal(canPerformCare(g,'feed'),false);
 assert.equal(canPerformCare(g,'wash'),true);
 g.treats=20;
 assert.equal(canPerformCare(g,'feed'),true);
});

function kotlinSaveAt(t0){
 const save=newBetaKotlinSave(t0);
 const v=save.stores.puppy_clicker_save.values;
 Object.assign(v,{treats:1000,happiness:100,fullness:100,energy:100,cleanliness_v5:100,bond_v5:10,
  care_profile_v1_classic_happiness:100,care_profile_v1_classic_fullness:100,
  care_profile_v1_classic_energy:100,care_profile_v1_classic_cleanliness:100,
  care_profile_v1_classic_bond:10,care_profile_v1_classic_updated_at:t0});
 return save;
}
const serverMeters=save=>{const v=save.stores.puppy_clicker_save.values;
 return {happiness:v.happiness,fullness:v.fullness,energy:v.energy,cleanliness:v.cleanliness_v5,bond:v.bond_v5};};

test('server settles decay on a live-gameplay intent, then applies the care action',()=>{
 const now=T0+120*MIN;
 const result=applyBetaLiveGameplay(kotlinSaveAt(T0),{type:'care',kind:'rest'},now);
 // Decay first (energy 100 -> 70 makes Rest available), then Rest +30.
 assert.deepEqual(serverMeters(result),{happiness:63,fullness:40,energy:100,cleanliness:70,bond:10});
 const v=result.stores.puppy_clicker_save.values;
 assert.equal(v.care_profile_v1_classic_energy,100);
 assert.equal(v.care_profile_v1_classic_updated_at,now);
 assert.equal(v.care_actions_v5,1);
 // A second intent at the same time sees the restarted clock: no double decay.
 const again=applyBetaLiveGameplay(result,{type:'care',kind:'cuddle'},now);
 assert.deepEqual(serverMeters(again),{happiness:71,fullness:40,energy:100,cleanliness:70,bond:12});
});

test('server settles decay on an economy intent and restarts the care clock',async()=>{
 const now=T0+60*MIN; // 60 min: happiness -20, fullness -30, energy -15, cleanliness -15
 const result=await applyBetaEconomy(kotlinSaveAt(T0),{type:'favorite',id:'golden'},now);
 assert.deepEqual(serverMeters(result),{happiness:80,fullness:70,energy:85,cleanliness:85,bond:10});
 const v=result.stores.puppy_clicker_save.values;
 assert.equal(v.care_profile_v1_classic_happiness,80);
 assert.equal(v.care_profile_v1_classic_updated_at,now);
});

test('server honors noWaiting: no decay is settled',async()=>{
 const result=await applyBetaEconomy(kotlinSaveAt(T0),{type:'favorite',id:'golden'},T0+120*MIN,[],PARENTAL_EASY_PRESET);
 assert.deepEqual(serverMeters(result),{happiness:100,fullness:100,energy:100,cleanliness:100,bond:10});
});

test('server switch settles the incoming puppy from its own clock',async()=>{
 const save=kotlinSaveAt(T0);
 const v=save.stores.puppy_clicker_save.values;
 Object.assign(v,{care_profile_v1_golden_happiness:90,care_profile_v1_golden_fullness:90,
  care_profile_v1_golden_energy:90,care_profile_v1_golden_cleanliness:90,
  care_profile_v1_golden_bond:20,care_profile_v1_golden_updated_at:T0});
 const now=T0+120*MIN;
 const result=await applyBetaEconomy(save,{type:'switch',id:'golden'},now);
 // Golden decayed 120 min from its own snapshot: -40/-60/-30/-30.
 assert.deepEqual(serverMeters(result),{happiness:50,fullness:30,energy:60,cleanliness:60,bond:20});
 assert.equal(result.stores.puppy_clicker_save.values.puppy_style,'golden');
});

test('cloud-save projection shows decayed meters from the stored care clock',()=>{
 setParentalSettings(DEFAULT_PARENTAL_SETTINGS);
 const now=Date.now();
 const save=kotlinSaveAt(now-120*MIN);
 const g=projectKotlinCloudSave(JSON.stringify(save),'CarePlayer');
 assert.deepEqual(meters(g),AFTER_120);
 // Projecting the same stored save again agrees: no double decay.
 const again=projectKotlinCloudSave(JSON.stringify(save),'CarePlayer');
 assert.deepEqual(meters(again),AFTER_120);
});
