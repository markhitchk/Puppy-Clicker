import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const app=readFileSync(new URL('../src/game/App.jsx',import.meta.url),'utf8');
const gate=readFileSync(new URL('../src/game/web/AccountGate.jsx',import.meta.url),'utf8');

// Mark 2026-12-17: no alert may sit in-flow on Play squeezing the game
// or blocking buttons. Banners/toasts overlay; layout never shrinks.
test('Play banners overlay instead of squeezing the stage',()=>{
 assert.match(app,/playBannerOverlay:\{position:'absolute',top:96/);
 assert.match(app,/pointerEvents="box-none" style=\{\[styles\.playBannerOverlay/);
 assert.doesNotMatch(app,/layout\.portrait=Math\.max\(170,layout\.portrait-42\)/);
 // Announcement banner only (no Christmas banner on Play, Mark
 // 2026-12-30), web only.
 assert.match(app,/\{Platform\.OS==='web'\?<AnnouncementBanner announcement=\{announcement\} compact\/>:null\}/);
 assert.doesNotMatch(app,/ChristmasEventBanner/);
 // Dismiss target is 44px and titles wrap instead of truncating.
 assert.equal((app.match(/width:44,height:44,marginRight:-8/g)||[]).length,1);
 assert.match(app,/numberOfLines=\{2\}[^>]*>\{announcement\.title\}/);
});

test('save, state and PupEye alerts are bottom overlay toasts above the tabs',()=>{
 assert.match(app,/playAlertStack:\{position:'absolute',left:8,right:8,bottom:76,zIndex:60/);
 assert.match(app,/pointerEvents="box-none" style=\{\[styles\.playAlertStack/);
 const stack=app.slice(app.indexOf('styles.playAlertStack'));
 assert.match(stack,/saveStatusPresentation\(syncStatus/);
 assert.match(stack,/Retry sync/);
 assert.match(stack,/act\(\{type:'dismiss'\}\)/);
 assert.match(stack,/fairplayBanner/);
 // The old in-flow notice bars above the Play viewport are gone.
 assert.doesNotMatch(app,/showBanner\?<View accessibilityRole="alert" style=\{styles\.notice\}/);
 assert.doesNotMatch(app,/state\.notice\?<Pressable accessibilityRole="alert" onPress=\{\(\)=>act\(\{type:'dismiss'\}\)\} style=\{styles\.notice\}/);
});

test('session-expiry toast clears the Play bottom tab bar',()=>{
 assert.match(gate,/pathname==='\/play'/);
 assert.match(gate,/calc\(84px \+ env\(safe-area-inset-bottom/);
 assert.match(gate,/Stay signed in/);
});

test('session expiry refreshes silently; warning only if refresh fails',()=>{
 // Silent refresh at the 10-minute mark instead of an hourly nag.
 assert.match(gate,/remaining>=10\*60\*1000/);
 assert.match(gate,/client\.auth\.refreshSession\(\)/);
 // One attempt per token expiry, backed-off retries, in-flight guard.
 assert.match(gate,/guard\.expiry!==sessionExpiresAt/);
 assert.match(gate,/attempt\.tries>=4/);
 assert.match(gate,/60000\*2\*\*\(attempt\.tries-1\)/);
 assert.match(gate,/guard\.busy/);
 // Banner requires a failed silent refresh for this exact token, and
 // the wording says so; manual Stay Signed In remains as the retry.
 assert.match(gate,/expiryRefreshFailed===sessionExpiresAt/);
 assert.match(gate,/Couldn't refresh your session automatically/);
 assert.doesNotMatch(gate,/Your session ends in about/);
 // TOKEN_REFRESHED updates the countdown to the new token expiry.
 assert.match(gate,/onAuthStateChange\(\(event,session\)/);
 assert.match(gate,/session\?\.expires_at\)setSessionExpiresAt\(session\.expires_at\*1000\)/);
});
