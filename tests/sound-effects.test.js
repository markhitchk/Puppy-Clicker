import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 SOUND_CATALOG,SOUND_NAMES,createSoundPlayer,gameActionSound,
 installWebsiteSoundEffects,noticeSound,soundPreferences,
} from '../src/native/web/soundEffects.js';
import {
 WEB_PREFERENCE_DEFAULTS,loadWebPreferences,saveWebPreferences,updateWebPreference,
} from '../src/native/web/preferences.js';
import {QOL_PRESETS} from '../src/qol/qol.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};

function fakeAudio(){
 const made={contexts:0,oscillators:[]};
 class FakeParam{setValueAtTime(){}exponentialRampToValueAtTime(){}}
 class FakeGain{constructor(){this.gain=new FakeParam();}connect(){}disconnect(){}}
 class FakeOsc{
  constructor(){this.frequency=new FakeParam();made.oscillators.push(this);}
  connect(){}disconnect(){}start(){}stop(){this.onended?.();}
 }
 class FakeContext{
  constructor(){made.contexts++;this.state='running';this.currentTime=0;this.destination={};}
  createGain(){return new FakeGain();}
  createOscillator(){return new FakeOsc();}
  resume(){this.state='running';return Promise.resolve();}
 }
 return {made,environment:{AudioContext:FakeContext}};
}

test('sound preferences default on at modest volume and validate',()=>{
 assert.equal(WEB_PREFERENCE_DEFAULTS.soundEffectsEnabled,true);
 assert.equal(WEB_PREFERENCE_DEFAULTS.soundEffectsVolume,50);
 const storage=mem();
 assert.equal(loadWebPreferences(storage).soundEffectsVolume,50);
 saveWebPreferences({...WEB_PREFERENCE_DEFAULTS,soundEffectsEnabled:false,soundEffectsVolume:25},storage);
 const loaded=loadWebPreferences(storage);
 assert.equal(loaded.soundEffectsEnabled,false);assert.equal(loaded.soundEffectsVolume,25);
 assert.equal(updateWebPreference(loaded,'soundEffectsVolume',101),loaded);
 assert.equal(updateWebPreference(loaded,'soundEffectsVolume',12.5),loaded);
 assert.equal(updateWebPreference(loaded,'soundEffectsEnabled','yes'),loaded);
 assert.deepEqual(soundPreferences({soundEffectsVolume:999}),{enabled:true,volume:100});
 assert.deepEqual(soundPreferences(null),{enabled:true,volume:50});
});

test('presets never re-enable sound or raise volume',()=>{
 for(const preset of Object.values(QOL_PRESETS)){
  assert.equal(preset.patch.soundEffectsEnabled,undefined);
  if('soundEffectsVolume' in preset.patch)assert.ok(preset.patch.soundEffectsVolume<=35);
 }
});

test('catalog covers game and website effects with short tones',()=>{
 for(const name of ['tap','ui','nav','select','success','error','warning','reward','purchase','gacha','casinoWin','casinoLose','notification'])
  assert.ok(SOUND_NAMES.includes(name),name);
 for(const notes of Object.values(SOUND_CATALOG))
  for(const note of notes){assert.ok(note.frequency>=150&&note.frequency<=1700);assert.ok(note.duration<=.25);}
});

test('player is gesture-gated, throttled, capped and preference-aware',()=>{
 const {made,environment}=fakeAudio();
 let clock=1000,prefs={soundEffectsEnabled:true,soundEffectsVolume:50};
 const player=createSoundPlayer({environment,getPreferences:()=>prefs,now:()=>clock,random:()=>.5});
 // No context (and no sound) before a user gesture: page load stays silent.
 assert.equal(player.play('notification'),false);assert.equal(made.contexts,0);
 assert.equal(player.play('tap',{fromGesture:true}),true);assert.equal(made.contexts,1);
 // Rapid taps throttle instead of stacking.
 assert.equal(player.play('tap',{fromGesture:true}),false);
 clock+=50;assert.equal(player.play('tap',{fromGesture:true}),true);
 // Disabled / muted preferences silence everything.
 prefs={soundEffectsEnabled:false,soundEffectsVolume:50};
 clock+=1000;assert.equal(player.play('success',{fromGesture:true}),false);
 prefs={soundEffectsEnabled:true,soundEffectsVolume:0};
 assert.equal(player.play('success',{fromGesture:true}),false);
 assert.equal(player.play('nope',{fromGesture:true}),false);
 // Context is reused, never recreated per sound.
 prefs={soundEffectsEnabled:true,soundEffectsVolume:50};
 clock+=1000;assert.equal(player.play('reward',{fromGesture:true}),true);
 assert.equal(made.contexts,1);
});

test('game action and notice mappings avoid double sounds',()=>{
 assert.equal(gameActionSound({type:'tap'}),'tap');
 assert.equal(gameActionSound({type:'switch'}),'select');
 assert.equal(gameActionSound({type:'purchase'}),'purchase');
 assert.equal(gameActionSound({type:'claimInboxReward'}),'reward');
 assert.equal(gameActionSound({type:'gacha'}),'gacha');
 assert.equal(gameActionSound({type:'slotsStart'}),'ui');
 assert.equal(gameActionSound({type:'setPreference'}),null);
 assert.equal(noticeSound('🐶 NEW PUPPY: Frost'),'gacha');
 assert.equal(noticeSound('🎰 Jackpot · +500 Casino Chips'),'casinoWin');
 assert.equal(noticeSound('🎰 No win · +0 Casino Chips'),'casinoLose');
 assert.equal(noticeSound('🎟️ Common Upgrade Ticket found!'),'reward');
 assert.equal(noticeSound('This action is already pending.'),'warning');
 assert.equal(noticeSound('Not enough Pup Coins'),'error');
 // Immediate action sounds already covered these confirmations.
 assert.equal(noticeSound('🛍️ Upgrade purchased'),null);
 assert.equal(noticeSound('Reward claimed: Gift'),null);
 assert.equal(noticeSound(''),null);
});

test('website listener classifies nav vs ui and skips disabled/no-sound',()=>{
 const played=[];let handler=null;
 const doc={addEventListener:(type,fn)=>{handler=fn;},removeEventListener:()=>{}};
 const el=(attrs={})=>({disabled:attrs.disabled,getAttribute:k=>attrs[k]??null,
  closest:sel=>sel.includes('data-no-sound')?(attrs.noSound?{}:null):el(attrs)});
 const cleanup=installWebsiteSoundEffects({environment:{document:doc},play:(name,opts)=>played.push([name,opts])});
 handler({target:el({href:'/rewards'})});
 handler({target:el({href:'#browser-sound'})});
 handler({target:el({})});
 handler({target:el({disabled:true})});
 handler({target:el({noSound:true})});
 assert.deepEqual(played.map(p=>p[0]),['nav','ui','ui']);
 assert.ok(played.every(p=>p[1].fromGesture===true));
 cleanup();
});

test('web-only wiring: settings UI, game guard, non-game website listener',()=>{
 const browser=read('src/pages/BrowserSettings.jsx');
 assert.match(browser,/Sound effects/);assert.match(browser,/sound-effects-volume/);
 assert.match(browser,/Test sound/);
 const game=read('src/native/src/components/SettingsScreen.jsx');
 assert.match(game,/web\?<>\s*\{toggle\('soundEffectsEnabled'/);
 assert.match(game,/SOUND VOLUME/);
 const native=read('src/native/App.jsx');
 assert.match(native,/Platform\.OS==='web'\)\{const sound=gameActionSound/);
 const app=read('src/App.jsx');
 assert.match(app,/gameRoute\?undefined:installWebsiteSoundEffects\(\)/);
 assert.match(read('src/pages/RedeemPage.jsx'),/playWebSound\("reward"\)/);
 // Shared Android preference model gains no sound fields.
 assert.doesNotMatch(read('src/native/src/engine/settings.js'),/soundEffects/);
});
