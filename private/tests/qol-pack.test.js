import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeAnnouncement} from '../supabase/functions/_shared/announcement.js';
import {quietShift,reminderPlan} from '../src/game/src/engine/inbox.js';
import {sanitizePreferences} from '../src/game/src/engine/settings.js';
import {freshGame,sanitizeGame,purchase,UPGRADES} from '../src/game/src/engine/game.js';
import {applyBetaEconomy,newBetaKotlinSave} from '../supabase/functions/_shared/beta-economy.ts';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('announcement normalize accepts site paths, rejects external urls',()=>{
 assert.deepEqual(normalizeAnnouncement({title:' Hi ',body:'Body',url:'/play?tab=shop',updatedAt:'x'}),
  {title:'Hi',body:'Body',url:'/play?tab=shop',updatedAt:'x'});
 assert.equal(normalizeAnnouncement({title:'Hi',url:'https://evil.example'}).url,null);
 assert.equal(normalizeAnnouncement({title:'  '}),null);
 assert.equal(normalizeAnnouncement(null),null);
});

test('quiet hours shift reminders to the window end',()=>{
 const g={quietHoursEnabled:true,quietHoursStart:22,quietHoursEnd:8};
 const at=new Date(2026,11,13,23,30).getTime();
 const shifted=new Date(quietShift(g,at));
 assert.equal(shifted.getHours(),8);
 assert.equal(shifted.getDate(),14);
 const morning=new Date(2026,11,13,5,0).getTime();
 assert.equal(new Date(quietShift(g,morning)).getHours(),8);
 assert.equal(new Date(quietShift(g,morning)).getDate(),13);
 const noon=new Date(2026,11,13,12,0).getTime();
 assert.equal(quietShift(g,noon),noon);
 assert.equal(quietShift({...g,quietHoursEnabled:false},at),at);
 const prefs=sanitizePreferences({quietHoursEnabled:true,quietHoursStart:99,quietHoursEnd:7});
 assert.equal(prefs.quietHoursStart,22);
 assert.equal(prefs.quietHoursEnd,7);
 const plan=reminderPlan({dailyRewardNotifications:true,quietHoursEnabled:true,quietHoursStart:9,quietHoursEnd:11,lastDailyClaimDay:-1},
  new Date(2026,11,13,6,0).getTime());
 assert.equal(new Date(plan[0].at).getHours(),11);
});

test('client purchase records history',()=>{
 const g=freshGame();g.treats=100000;g.bones=100;
 const upgrade=UPGRADES[0];
 assert.equal(purchase(g,upgrade),true);
 assert.equal(g.purchaseHistory.length,1);
 assert.match(g.purchaseHistory[0].detail,/Rank 1/);
 const clean=sanitizeGame({...g,purchaseHistory:[{at:1,label:'x',detail:'y'},{bad:true}]});
 assert.equal(clean.purchaseHistory.length,1);
});

test('server purchase records history in the save',async()=>{
 const save=newBetaKotlinSave(Date.UTC(2026,11,13,12));
 const now=Date.UTC(2026,11,13,12);
 const next=await applyBetaEconomy(save,{type:'accessory',name:'Santa Hat'},now);
 const values=next.stores.puppy_clicker_save.values;
 const history=JSON.parse(values.web_purchase_history_v1);
 assert.equal(history[0].label,'Santa Hat accessory');
 assert.equal(history[0].detail,'Free');
});

test('migration + wiring contract',()=>{
 const migration=read('supabase/migrations/20261213150000_qol_claim_all_announcement.sql');
 assert.match(migration,/pup_reward_claim_all/);
 assert.match(migration,/REWARD_GIFT_INELIGIBLE/);
 assert.match(migration,/pup_announcement_public/);
 assert.match(migration,/grant execute on function public\.pup_announcement_public\(\) to anon,authenticated,service_role/);
 assert.match(read('supabase/functions/pup-web-auth/crossPlay.ts'),/claimAllInboxRewards/);
 assert.match(read('src/game/src/components/NotificationInbox.jsx'),/Claim All/);
 assert.match(read('../api/chat.js'),/listBlocks/);
 assert.match(read('../api/admin.js'),/announcement-update/);
 const manifest=JSON.parse(read('../public/manifest.webmanifest'));
 assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'&&icon.sizes==='512x512'));
});
