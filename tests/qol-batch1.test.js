import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {saveStatusPresentation,formatLastSaved} from '../src/native/web/saveStatus.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('save status wording is consistent and never leaks raw codes',()=>{
 assert.equal(saveStatusPresentation({state:'SAVED'}).label,'Saved');
 assert.equal(saveStatusPresentation({state:'SAVING'}).showBanner,false);
 const offline=saveStatusPresentation({state:'QUEUED_OFFLINE'},{pendingActions:3,queuedTaps:2});
 assert.match(offline.label,/Offline — progress is queued/);
 assert.equal(offline.detail,'2 taps queued · 1 action queued');
 assert.equal(offline.canRetry,true);
 assert.equal(offline.hasUnsavedWork,true);
 const blocked=saveStatusPresentation({state:'BLOCKED',errorCode:'PUP_LOCAL_CACHE_UNAVAILABLE'});
 assert.match(blocked.label,/Save needs attention/);
 assert.doesNotMatch(blocked.label,/PUP_/);
 assert.equal(saveStatusPresentation({state:'REJECTED'}).canRetry,false);
 assert.equal(saveStatusPresentation({state:'WHATEVER_NEW'}).kind,'loading');
 assert.equal(saveStatusPresentation(null).kind,'loading');
 assert.equal(saveStatusPresentation({state:'SAVED'}).hasUnsavedWork,false);
});

test('last saved formatting is honest when unknown',()=>{
 assert.equal(formatLastSaved(null),'');
 assert.equal(formatLastSaved(0),'');
 const now=1_700_000_000_000;
 assert.equal(formatLastSaved(now-2_000,now),'Last saved just now');
 assert.equal(formatLastSaved(now-45_000,now),'Last saved 45s ago');
 assert.equal(formatLastSaved(now-5*60_000,now),'Last saved 5m ago');
 assert.match(formatLastSaved(now-3*3600_000,now),/^Last saved /);
});

test('game surfaces offline/retrying/blocked save state with retry on web',()=>{
 const app=read('src/native/App.jsx');
 assert.match(app,/saveStatusPresentation\(syncStatus,\{pendingActions,queuedTaps\}\)/);
 assert.match(app,/Platform\.OS==='web'/);
 assert.match(app,/Retry sync/);
 const game=read('src/native/src/state/useGame.js');
 assert.match(game,/window\.addEventListener\("offline",offline\)/);
 assert.match(game,/state:"QUEUED_OFFLINE"/);
 assert.match(game,/beforeunload/);
 assert.match(game,/lastSavedAt,pendingActions,/);
});

test('settings shows cloud backup status on web too, with last saved',()=>{
 const settings=read('src/native/src/components/SettingsScreen.jsx');
 assert.match(settings,/\(betaMode\|\|webMode\)\?<View/);
 assert.match(settings,/formatLastSaved\(lastSavedAt\)/);
 assert.match(settings,/saveStatusPresentation\(syncStatus/);
});

test('website pages get a compact offline banner outside the game',()=>{
 const app=read('src/App.jsx');
 assert.match(app,/import OfflineBanner from "\.\/components\/OfflineBanner\.jsx"/);
 assert.match(app,/\{!gameRoute&&<OfflineBanner\/>\}/);
 const banner=read('src/components/OfflineBanner.jsx');
 assert.match(banner,/addEventListener\("offline"/);
 assert.match(banner,/addEventListener\("online"/);
 assert.match(banner,/role="status"/);
});

test('rewards empty states use the shared component with a next action',()=>{
 const rewards=read('src/pages/RewardsPage.jsx');
 assert.equal((rewards.match(/<WebEmptyState/g)||[]).length,3);
 assert.match(rewards,/actionHref="\/redeem"/);
});
