import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 GUIDE_STEPS,guideStepBody,nextChapterStart,
 PAW_HUNT_COUNT,PAW_HUNT_REWARD_TREATS,huntSpots,huntStateForDay,
 evaluateHelp,snoozeHelp,markHelpShown,freshHelpState,inQuietHours,
 shouldAutoShowGuide,HELP_DEFAULTS,clampRingRect,placeOverlayCard,guideStepTarget,
} from '../src/game/src/engine/overlay.js';
import {createHomePlayDemo,reduceHomePlayDemo} from '../src/lib/homePlayDemoState.js';
import {PLAYER_CACHE_BY_ID,ACCOUNT_SYNC_PREFERENCE_FIELDS} from '../src/storage/playerCacheRegistry.js';
import {DEFAULT_PREFERENCES,preferenceValue} from '../src/game/src/engine/settings.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const game=(patch={})=>({happiness:90,fullness:90,energy:90,cleanliness:90,
 bond:60,careActions:20,totalTaps:500,...patch});

test('guide is 12 chaptered steps covering care and more, both surfaces',()=>{
 assert.equal(GUIDE_STEPS.length,12);
 const chapters=[...new Set(GUIDE_STEPS.map(s=>s.chapter))];
 assert.deepEqual(chapters,['Basics','Your puppies','More','Pup Care','Shop','Rewards','Extras','Finish']);
 for(const step of GUIDE_STEPS){
  assert.ok(step.target&&step.play&&step.demo,step.id);
  assert.ok(guideStepBody(step,'play','Buddy').length>20,step.id);
  assert.ok(guideStepBody(step,'demo','Buddy').length>20,step.id);
 }
 const care=GUIDE_STEPS.find(s=>s.id==='care-do');
 assert.equal(care.requires,'care');
 assert.match(guideStepBody(care,'play','Buddy'),/Feed, Play, Clean, Rest and Cuddle/);
 assert.equal(nextChapterStart(0),3);
 assert.equal(nextChapterStart(11),12);
});

test('hunt spots: 3 per surface, daily rotation, state resets by day',()=>{
 for(const surface of ['play','demo']){
  const spots=huntSpots(surface,Date.UTC(2026,11,27));
  assert.equal(spots.length,PAW_HUNT_COUNT);
  assert.ok(spots.every(s=>s.screen&&s.target&&s.clue));
 }
 assert.equal(PAW_HUNT_REWARD_TREATS,100);
 const stale={day:'2026-12-26',found:['paw-0'],claimed:true};
 const fresh=huntStateForDay(stale,Date.UTC(2026,11,27,12));
 assert.equal(fresh.day,'2026-12-27');
 assert.deepEqual(fresh.found,[]);
 assert.equal(fresh.claimed,false);
});

test('help triggers need value + duration, critical on return, tired immediate',()=>{
 const t0=Date.UTC(2026,11,27,12);
 // Hungry for less than the duration: no dialog yet.
 let r=evaluateHelp({game:game({fullness:20}),now:t0,state:freshHelpState()});
 assert.equal(r.tip,null);
 r=evaluateHelp({game:game({fullness:20}),now:t0+HELP_DEFAULTS.durationMs,state:r.state});
 assert.equal(r.tip.need,'hungry');
 assert.equal(r.tip.kind,'feed');
 // Critical on return prompts immediately.
 r=evaluateHelp({game:game({fullness:10}),now:t0,state:freshHelpState(),returned:true});
 assert.equal(r.tip.need,'hungry');
 // Tired gate prompts without waiting.
 r=evaluateHelp({game:game({energy:8}),now:t0,state:freshHelpState()});
 assert.equal(r.tip.need,'tired');
 assert.equal(r.tip.kind,'rest');
 // Demo teaches faster.
 r=evaluateHelp({game:game({cleanliness:20}),now:t0,surface:'demo',state:freshHelpState()});
 assert.equal(r.tip,null);
 r=evaluateHelp({game:game({cleanliness:20}),now:t0+HELP_DEFAULTS.demoDurationMs,surface:'demo',state:r.state});
 assert.equal(r.tip.need,'dirty');
 assert.equal(r.tip.kind,'wash');
});

test('help anti-nag: snooze, session cap, dismissal cap, quiet, parental, toggle',()=>{
 const t0=Date.UTC(2026,11,27,12);
 let state=markHelpShown(freshHelpState(),'hungry');
 let r=evaluateHelp({game:game({fullness:5}),now:t0,state,returned:true});
 assert.equal(r.tip,null,'once per need per session');
 state=snoozeHelp(freshHelpState(),'hungry',t0);
 r=evaluateHelp({game:game({fullness:5}),now:t0+1000,
  state:{...state,shownThisSession:[]},returned:true});
 assert.equal(r.tip,null,'snoozed');
 state={...freshHelpState(),dismissals:{hungry:3}};
 r=evaluateHelp({game:game({fullness:5}),now:t0,state,returned:true});
 assert.equal(r.tip,null,'3 dismissals stops the tip');
 for(const opts of [{quiet:true},{blocked:true},{enabled:false},{parentalNoWaiting:true}]){
  r=evaluateHelp({game:game({fullness:5,energy:5}),now:t0,
   state:freshHelpState(),returned:true,...opts});
  assert.equal(r.tip,null,JSON.stringify(opts));
 }
 // Recovery clears the low-since clock.
 r=evaluateHelp({game:game({fullness:20}),now:t0,state:freshHelpState()});
 r=evaluateHelp({game:game({fullness:90}),now:t0+1000,state:r.state});
 assert.equal(r.state.lowSince.hungry,undefined);
});

test('quiet hours + new-player guide detection',()=>{
 const g={quietHoursEnabled:true,quietHoursStart:22,quietHoursEnd:8};
 assert.equal(inQuietHours(g,new Date(2026,11,27,23).getTime()),true);
 assert.equal(inQuietHours(g,new Date(2026,11,27,12).getTime()),false);
 assert.equal(inQuietHours({quietHoursEnabled:false},new Date(2026,11,27,23).getTime()),false);
 assert.equal(shouldAutoShowGuide(null,{totalTaps:0,careActions:0}),true);
 assert.equal(shouldAutoShowGuide(null,{totalTaps:5000,careActions:100}),false);
 assert.equal(shouldAutoShowGuide({status:'done'},{totalTaps:0,careActions:0}),false);
});

test('demo hunt reward is sample-only and Clean label matches /play',()=>{
 let demo=createHomePlayDemo();
 const before=demo.treats;
 demo=reduceHomePlayDemo(demo,{type:'hunt-reward'});
 assert.equal(demo.treats,before+100);
 const demoSource=read('src/pages/HomePlayDemo.jsx');
 assert.match(demoSource,/label:"Clean"/);
 assert.doesNotMatch(demoSource,/label:"Wash"/);
 assert.match(demoSource,/PupOverlay/);
});

test('persistence, settings toggle and server claim wiring are registered',()=>{
 assert.equal(PLAYER_CACHE_BY_ID.pupOverlay.syncCritical,true);
 assert.equal(DEFAULT_PREFERENCES.helpPopupsEnabled,true);
 assert.equal(preferenceValue('helpPopupsEnabled',false),false);
 assert.ok(ACCOUNT_SYNC_PREFERENCE_FIELDS.includes('helpPopupsEnabled'));
 const gifts=readFileSync(new URL('../../api/gifts.js',import.meta.url),'utf8');
 assert.match(gifts,/paw-hunt-start/);
 assert.match(gifts,/paw-hunt-claim/);
 assert.match(gifts,/pup_paw_hunt_claim/);
 const migration=read('supabase/migrations/20261227120000_pup_paw_hunt.sql');
 assert.match(migration,/'paw_hunt'/);
 assert.match(migration,/100/);
 assert.match(migration,/unique|on conflict\(account_uuid,source,source_key\)/i);
 const app=read('src/game/App.jsx');
 assert.match(app,/PupOverlay/);
 assert.match(app,/showTip\('tired'\)/);
});

test('ring clamps to root and card flips clear of target + tab bar',()=>{
 const root={width:390,height:844};
 // Mark's screenshot: tall hero low on screen ringed card + tab bar.
 const ring=clampRingRect({x:16,y:560,width:358,height:420},root);
 assert.ok(ring.y+ring.height<=root.height-4);
 assert.ok(ring.height<=root.height*0.46+1);
 const top=placeOverlayCard({rootHeight:844,rect:ring,cardHeight:210,bottomInset:76});
 assert.ok(top+210<=ring.y,'card above low target, no overlap');
 // High target: card below it, still clear of the tab bar.
 const high=clampRingRect({x:16,y:90,width:358,height:70},root);
 const top2=placeOverlayCard({rootHeight:844,rect:high,cardHeight:210,bottomInset:76});
 assert.ok(top2>=high.y+high.height);
 assert.ok(top2+210<=844-76);
 // Tab target: card sits above the tab bar, never over it.
 const tab=clampRingRect({x:82,y:770,width:70,height:56},root);
 const top3=placeOverlayCard({rootHeight:844,rect:tab,cardHeight:210,bottomInset:76});
 assert.ok(top3+210<=tab.y);
 // Off-screen target: no ring.
 assert.equal(clampRingRect({x:0,y:900,width:100,height:80},root),null);
 // Whole-screen steps ring a tight tab/panel, never the page.
 const shop=GUIDE_STEPS.find(s=>s.id==='shop');
 assert.equal(guideStepTarget(shop,'play'),'tab-shop');
 assert.equal(guideStepTarget(shop,'demo'),'demo-shop');
 const collection=GUIDE_STEPS.find(s=>s.id==='collection');
 assert.equal(guideStepTarget(collection,'play'),'tab-puppies');
 const overlay=read('src/game/src/components/PupOverlay.jsx');
 assert.match(overlay,/zIndex:80/);
 assert.match(overlay,/rgba\(2,8,16,0\.48\)/);
 const snow=readFileSync(new URL('../src/pages/Christmas2026.css',import.meta.url),'utf8');
 assert.match(snow,/xmas26-snow-overlay\{[^}]*z-index:45/);
});
