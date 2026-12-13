import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {freshGame,sanitizeGame,accessoryPrices,buyAccessory} from '../src/native/src/engine/game.js';
import {ACCESSORY_ART,ACCESSORY_PLACEMENT} from '../src/native/src/assets/accessories.js';
import {applyBetaEconomy,newBetaKotlinSave} from '../supabase/functions/_shared/beta-economy.ts';

test('Santa Hat is a free accessory with art and placement',()=>{
 assert.equal(accessoryPrices['Santa Hat'],0);
 assert.match(ACCESSORY_ART['Santa Hat'].uri,/^data:image\/png;base64,/);
 assert.ok(ACCESSORY_PLACEMENT['Santa Hat']);
 const g=freshGame();g.pupCoins=0;
 assert.equal(buyAccessory(g,'Santa Hat'),true);
 assert.ok(g.ownedAccessories.includes('Santa Hat'));
 assert.equal(g.pupCoins,0);
 const clean=sanitizeGame({...freshGame(),accessory:'Santa Hat',ownedAccessories:['None','Santa Hat']});
 assert.equal(clean.accessory,'Santa Hat');
});

test('server equips the free Santa Hat for zero Pup Coins',async()=>{
 const save=newBetaKotlinSave(Date.UTC(2026,11,13));
 const result=await applyBetaEconomy(save,{type:'accessory',name:'Santa Hat'},Date.UTC(2026,11,13));
 const v=result.stores.puppy_clicker_save.values;
 assert.equal(v.accessory,'Santa Hat');
 assert.ok(v.owned_accessories_v7.includes('Santa Hat'));
 assert.equal(v.pup_coins_v7,0);
});

const afkSave=(extra)=>{
 const save=newBetaKotlinSave(Date.UTC(2026,11,1));
 Object.assign(save.stores.puppy_clicker_save.values,extra);
 return save;
};
const settle=async(save,now)=>{
 const result=await applyBetaEconomy(save,{type:'afkSettle'},now);
 const v=result.stores.puppy_clicker_save.values;
 return JSON.parse(v.beta_afk_notifications_v1||'[]')[0]?.amount||0;
};

test('Nap Time ranks add to the server AFK payout',async()=>{
 const start=Date.UTC(2026,11,1),now=start+8*3600000;
 // No Nap Time: legacy base only, 8 hours at 1000 Treats/day.
 assert.equal(await settle(afkSave({beta_afk_started_at_v1:start}),now),333);
 // Rank 2 with active bonus 100 (treat_factory x1, auto_training 0):
 // floor(28800 * 100 * 0.005 * 2) = 28800 on top of the base.
 const nap=await settle(afkSave({beta_afk_started_at_v1:start,
  prestige_skill_nap_time_v6:2,upgrade_treat_factory:1}),now);
 assert.equal(nap,333+28800);
 // Elapsed beyond 8 hours does not grow the Nap Time part.
 const longer=await settle(afkSave({beta_afk_started_at_v1:start,
  prestige_skill_nap_time_v6:2,upgrade_treat_factory:1}),start+3*86400000);
 assert.equal(longer,3000+28800);
});

test('migration swaps Casino Chips to Treats for casino-locked accounts',()=>{
 const sql=readFileSync(new URL('../supabase/migrations/20261213093000_parental_casino_chip_swap.sql',import.meta.url),'utf8');
 assert.match(sql,/parental_settings->>'lockCasino'/);
 assert.match(sql,/k:='treats';\s+n:=case when p_source='advent' then 500\+p_ordinal\*25 else 500 end;/);
 assert.match(sql,/update puppy_web\.pup_reward_inbox q/);
 assert.match(sql,/q\.claimed_at is null/);
});
