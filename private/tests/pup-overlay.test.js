import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 GUIDE_STEPS,guideStepBody,nextChapterStart,
 PAW_HUNT_COUNT,PAW_HUNT_REWARD_TREATS,huntSpots,huntStateForDay,
 evaluateHelp,snoozeHelp,markHelpShown,freshHelpState,inQuietHours,
 shouldAutoShowGuide,HELP_DEFAULTS,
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
