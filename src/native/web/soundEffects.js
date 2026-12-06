// Web-only synthesized sound effects. No audio assets, no dependencies:
// every effect is a short WebAudio tone sequence created lazily after a
// user gesture, so page load is always silent and Android is untouched
// (this module no-ops without a browser AudioContext).
import {loadWebPreferences} from './preferences.js';

const tone=(frequency,duration,{delay=0,type='sine',gain=1,slideTo=null}={})=>
 Object.freeze({frequency,duration,delay,type,gain,slideTo});

// One catalog for the website and the web game so similar actions always
// sound the same. Gains are relative; the master gain stays modest.
export const SOUND_CATALOG=Object.freeze({
 tap:Object.freeze([tone(520,.07,{type:'triangle',slideTo:760})]),
 ui:Object.freeze([tone(660,.05,{type:'triangle',gain:.55})]),
 nav:Object.freeze([tone(587,.06,{type:'triangle',gain:.6}),tone(880,.07,{delay:.045,type:'triangle',gain:.55})]),
 select:Object.freeze([tone(740,.06,{type:'sine',gain:.7}),tone(988,.08,{delay:.05,type:'sine',gain:.65})]),
 success:Object.freeze([tone(659,.09),tone(880,.12,{delay:.07})]),
 error:Object.freeze([tone(220,.14,{type:'triangle',gain:.8,slideTo:165})]),
 warning:Object.freeze([tone(440,.09,{type:'triangle',gain:.7}),tone(440,.09,{delay:.12,type:'triangle',gain:.7})]),
 reward:Object.freeze([tone(784,.09),tone(988,.09,{delay:.07}),tone(1319,.16,{delay:.14})]),
 purchase:Object.freeze([tone(988,.07,{type:'triangle'}),tone(1319,.1,{delay:.055,type:'triangle'}),tone(1568,.14,{delay:.11,type:'triangle',gain:.8})]),
 gacha:Object.freeze([tone(523,.08,{type:'triangle'}),tone(659,.08,{delay:.07,type:'triangle'}),tone(784,.08,{delay:.14,type:'triangle'}),tone(1047,.18,{delay:.21})]),
 casinoWin:Object.freeze([tone(784,.09,{type:'triangle'}),tone(988,.09,{delay:.08,type:'triangle'}),tone(1175,.09,{delay:.16,type:'triangle'}),tone(1568,.2,{delay:.24})]),
 casinoLose:Object.freeze([tone(392,.12,{type:'triangle',gain:.75}),tone(330,.12,{delay:.1,type:'triangle',gain:.75}),tone(262,.18,{delay:.2,type:'triangle',gain:.7})]),
 notification:Object.freeze([tone(880,.08,{gain:.6}),tone(1175,.12,{delay:.07,gain:.55})]),
});
export const SOUND_NAMES=Object.freeze(Object.keys(SOUND_CATALOG));

// Minimum gap between repeats of the same effect. Rapid puppy taps stay
// responsive without stacking into a harsh buzz.
const THROTTLE_MS=Object.freeze({tap:45,ui:60,nav:90,select:90,notification:400});
const MAX_VOICES=8;
const MASTER_GAIN=.32;

export function soundPreferences(preferences){
 const volume=Number(preferences?.soundEffectsVolume);
 return {
  enabled:preferences?.soundEffectsEnabled!==false,
  volume:Number.isFinite(volume)?Math.min(100,Math.max(0,Math.round(volume))):50,
 };
}

// Which effect a web-game action makes. Pure so tests can lock the mapping;
// unknown/local actions stay silent.
export function gameActionSound(action){
 switch(action?.type){
  case 'tap':return 'tap';
  case 'switch':case 'equip':case 'favorite':return 'select';
  case 'purchase':case 'ticket':case 'accessory':case 'skill':case 'exchange':return 'purchase';
  case 'daily':case 'claimDailyGoal':case 'claimAdvent':case 'claimInboxReward':
  case 'claimFreeTest':case 'parkClaim':case 'afkClaim':return 'reward';
  case 'gacha':return 'gacha';
  case 'care':case 'rename':case 'prestige':return 'success';
  case 'slotsStart':case 'rouletteStart':case 'plinkoStart':case 'scratchStart':
  case 'wheelStart':case 'blackjackStart':case 'blackjackHit':case 'blackjackStand':
  case 'blackjackDouble':case 'blackjackSplit':return 'ui';
  default:return null;
 }
}

// Async outcome notices (casino settlement, capsule reveal, failures).
// Immediate action sounds already covered purchases/claims/care, so those
// confirmation notices intentionally return null to avoid double sounds.
export function noticeSound(message){
 const text=String(message??'');
 if(!text)return null;
 if(/NEW PUPPY|Duplicate capsule/.test(text))return 'gacha';
 const payout=text.match(/\+(\d[\d,]*)\s+(?:Casino\s+)?Chips/);
 if(payout&&/[🎰🎡🔵🃏🎟️]/.test(text))
  return Number(payout[1].replaceAll(',',''))>0?'casinoWin':'casinoLose';
 if(/Upgrade Ticket found|achievement.*earned/.test(text))return 'reward';
 if(/already pending|temporary tap hold|Tap hold|unavailable|needs attention/i.test(text))return 'warning';
 if(/could not|Not enough|incomplete or already claimed|requires Treats|Need \d|Finish your current|was not sent|blocked/i.test(text))return 'error';
 return null;
}

export function createSoundPlayer({
 environment=globalThis,
 getPreferences=()=>loadWebPreferences(),
 now=()=>Date.now(),
 random=Math.random,
}={}){
 let context=null,master=null,voices=0;
 const lastPlayed=new Map();
 const audioCtor=()=>environment?.AudioContext||environment?.webkitAudioContext||null;
 function ensureContext(fromGesture){
  if(context)return context;
  // Autoplay policy + politeness: only a real user gesture may create the
  // context. Async notices before any gesture stay silent.
  if(!fromGesture)return null;
  const Ctor=audioCtor();
  if(!Ctor)return null;
  try{
   context=new Ctor();
   master=context.createGain();
   master.connect(context.destination);
  }catch{context=null;master=null;return null;}
  return context;
 }
 function play(name,{fromGesture=false}={}){
  const notes=SOUND_CATALOG[name];
  if(!notes)return false;
  const prefs=soundPreferences(getPreferences());
  if(!prefs.enabled||prefs.volume<=0)return false;
  const at=now();
  if(at-(lastPlayed.get(name)??-Infinity)<(THROTTLE_MS[name]??120))return false;
  if(voices>=MAX_VOICES)return false;
  const ctx=ensureContext(fromGesture);
  if(!ctx||!master)return false;
  lastPlayed.set(name,at);
  try{
   if(ctx.state==='suspended')void ctx.resume?.();
   master.gain.value=MASTER_GAIN*(prefs.volume/100);
   // Light pitch variation keeps rapid taps organic, never startling.
   const vary=name==='tap'?.94+random()*.14:1;
   for(const note of notes){
    const start=ctx.currentTime+note.delay;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type=note.type;
    osc.frequency.setValueAtTime(note.frequency*vary,start);
    if(note.slideTo)osc.frequency.exponentialRampToValueAtTime(note.slideTo*vary,start+note.duration);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,note.gain),start+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,start+note.duration);
    osc.connect(gain);gain.connect(master);
    voices++;
    osc.onended=()=>{voices=Math.max(0,voices-1);try{osc.disconnect();gain.disconnect();}catch{}};
    osc.start(start);osc.stop(start+note.duration+.02);
   }
   return true;
  }catch{return false;}
 }
 return Object.freeze({
  play,
  get unlocked(){return Boolean(context);},
  get activeVoices(){return voices;},
 });
}

let sharedPlayer=null;
export function playWebSound(name,options){
 if(typeof window==='undefined')return false;
 sharedPlayer??=createSoundPlayer();
 return sharedPlayer.play(name,options);
}

// One delegated listener for website pages (not the game route, where the
// action dispatcher makes the specific sounds). Capture-phase click runs
// inside the user gesture; disabled controls and data-no-sound stay silent,
// and nested handlers cannot double-fire because only this listener plays.
export function installWebsiteSoundEffects({environment=globalThis,play=playWebSound}={}){
 const doc=environment?.document;
 if(!doc?.addEventListener)return ()=>{};
 const onClick=event=>{
  const target=event?.target;
  const el=target?.closest?.('a[href],button,[role="button"],input[type="checkbox"],input[type="radio"],summary');
  if(!el||el.disabled||el.getAttribute?.('aria-disabled')==='true')return;
  if(el.closest?.('[data-no-sound]'))return;
  const href=el.getAttribute?.('href');
  play(href&&!href.startsWith('#')?'nav':'ui',{fromGesture:true});
 };
 doc.addEventListener('click',onClick,true);
 return ()=>doc.removeEventListener('click',onClick,true);
}

