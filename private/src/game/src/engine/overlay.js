// Shared overlay system logic: chaptered guide, Paw Hunt and contextual
// "Need help?" dialogs. Pure/injectable so the demo (DOM), /play
// (React Native Web) and Android share one set of steps, spots and
// trigger rules; only the rendering/measurement adapter differs.
//
// Copy rule: every number below mirrors the engine (care costs/effects in
// game.js, wellness/mood thresholds, Energy<=10 tired gate). If those
// change, change the copy here in the same commit.

export const GUIDE_CHAPTERS=Object.freeze(['Basics','Your puppies','More','Pup Care','Shop','Rewards','Extras','Finish']);

// 12 steps. `play` = where the step lives in /play (tab id, optional More
// menu / secondary screen); `demo` = demo screen id (phone tab model;
// desktop demo shows every panel, so the target is simply measured).
// `target` is an overlay-target id the screens tag on real elements.
// `requires:'care'` steps advance when the player performs any care
// action, teaching by doing instead of by Next button alone.
export const GUIDE_STEPS=Object.freeze([
 {id:'tap',chapter:'Basics',target:'puppy-tap-target',play:{tab:'play'},demo:{screen:'play'},
  title:'Tap your puppy',
  body:{play:'Tap {name} to earn Treats. Every tap counts — spend Treats on upgrades and new puppies as you go.',
        demo:'Tap {name} to earn sample Treats. This is the real tap rule from the full game, with a seeded sample wallet.'}},
 {id:'wallet',chapter:'Basics',target:'resource-strip',play:{tab:'play'},demo:{screen:'play'},
  title:'Your wallet',
  body:{play:'Treats, Bones, Pup Coins and Casino Chips live here. Treats are the main currency; Bones and tickets unlock rarer upgrades.',
        demo:'Your sample wallet: Treats, Bones and Rare/Epic tickets, seeded so every demo tier can be tried. Nothing here saves.'}},
 {id:'energy',chapter:'Basics',target:'play-energy',play:{tab:'play'},demo:{screen:'play'},
  title:'Energy and the care bonus',
  body:{play:'Energy drops as you tap — at 10% or below {name} is too tired to earn. A well-cared puppy earns bonus Treats on every tap, and Next Reward tracks today\'s goal.',
        demo:'Care bonus adds Treats to every tap when {name}\'s stats are healthy. Today\'s goals panel shows a sample daily challenge.'}},
 {id:'collection',chapter:'Your puppies',target:'current-puppy-hero',playTarget:'tab-puppies',play:{tab:'roster'},demo:{screen:'puppies'},
  title:'Meet your puppies',
  body:{play:'Your collection lives under Puppies. Check rarity, favorites and details, and pick who is on Play.',
        demo:'Five sample puppies to switch between here, including Biscuit. In the full game your real collection lives under Puppies.'}},
 {id:'accessories',chapter:'Your puppies',target:'accessory-picker',play:{tab:'roster'},demo:{screen:'puppies'},
  title:'Dress them up',
  body:{play:'Accessories you own can be equipped on your current puppy. New ones come from the Shop and events.',
        demo:'Accessory try-on is free in the demo — Bandana, Bow, Crown and Santa Hat. In the full game you own them for real.'}},
 {id:'more',chapter:'More',target:'more-care',play:{tab:'care',moreMenu:true},demo:{screen:'more'},
  title:'More to explore',
  body:{play:'Pup Care and Dog Park Adventure live here, plus Puppy Gacha, Puppy Casino, Trade Hub and Game Settings. Start with Pup Care.',
        demo:'Pup Care and the walk live under More in the demo, mirroring the full game\'s menu.'}},
 {id:'care-stats',chapter:'Pup Care',target:'care-stats',play:{tab:'care'},demo:{screen:'more'},
  title:'How your puppy feels',
  body:{play:'Happiness, Fullness, Energy, Cleanliness and Bond — every puppy keeps its own needs. Wellness 70%+ earns +1 Treat per tap; 85%+ with Bond 50%+ earns +2.',
        demo:'Happiness, Energy, Fullness, Cleanliness and Bond. Keeping them up earns a care bonus on every tap, just like the full game.'}},
 {id:'care-do',chapter:'Pup Care',target:'care-actions',play:{tab:'care'},demo:{screen:'more'},requires:'care',
  title:'Care for your puppy',
  body:{play:'Feed, Play, Clean, Rest and Cuddle keep the stats up. Try one now — Rest and Cuddle are always free.',
        demo:'Feed, Play, Clean, Rest and Cuddle keep {name}\'s stats up. Try one now — he is a sample puppy, so nothing here saves.'}},
 {id:'shop',chapter:'Shop',target:'shop-screen',playTarget:'tab-shop',demoTarget:'demo-shop',play:{tab:'shop'},demo:{screen:'shop'},
  title:'Spend Treats in Shop',
  body:{play:'Upgrades make every tap and idle second worth more. The next one you can afford is marked, so there is always a goal.',
        demo:'Six sample upgrade tiers, from Better Treats to Treat Factory. The full game has the whole skill tree behind this.'}},
 {id:'rewards',chapter:'Rewards',target:'rewards-screen',playTarget:'tab-rewards',demoTarget:'demo-goal',play:{tab:'rewards'},demo:{screen:'rewards'},
  title:'Claim Rewards',
  body:{play:'Daily goals, gifts, redeem codes and event rewards land here and in your notification inbox. Claim All grabs everything at once.',
        demo:'Finish the sample tap goal and the walk here. In the full game, daily goals and gifts pay real Treats into Rewards.'}},
 {id:'extras',chapter:'Extras',target:'more-gacha',play:{tab:'care',moreMenu:true},demo:{screen:'more',target:'demo-walk'},
  title:'Even more to play',
  body:{play:'Puppy Gacha pulls new puppies, Puppy Casino plays for chips, Trade Hub gifts and trades with friends, and Dog Park Adventure sends {name} out for Treats.',
        demo:'Send {name} for a walk: 15 seconds in the demo, 60 in the full game, Treats on return. The full game also has Gacha, Casino and Trade Hub.'}},
 {id:'finish',chapter:'Finish',target:'puppy-tap-target',play:{tab:'play'},demo:{screen:'play'},
  title:'You are ready',
  body:{play:'That is the tour. Replay it anytime from More or Help, try today\'s Paw Hunt for 100 Treats, and if a need is left too long a Need help? pop-up will point you to the fix.',
        demo:'That is the tour. Try the practice Paw Hunt here, then open the full game to keep your puppies, Treats and progress for real.'}},
]);

export const guideStepBody=(step,surface,puppyName='your puppy')=>
 String(step?.body?.[surface]||step?.body?.play||'').replaceAll('{name}',puppyName);
export const guideStepTarget=(step,surface)=>
 (surface==='demo'?(step?.demoTarget||step?.demo?.target):step?.playTarget)
 ||step?.target||null;
// Ring geometry: clamp the measured target to the overlay root so the
// spotlight never spans the card/tab bar or runs off-screen (Mark's
// 2026-12-27 screenshot: Step 4 ring enclosed card + tab bar). Tall
// sections ring only their top portion; the card flips opposite.
export function clampRingRect(rect,root){
 if(!rect||!root?.width||!root?.height)return null;
 const pad=4,maxH=Math.max(56,Math.min(root.height*0.46,340));
 let {x,y,width,height}=rect;
 if(y+height<pad||y>root.height-pad||x+width<pad||x>root.width-pad)return null;
 x=Math.max(pad,Math.min(x,root.width-pad-24));
 y=Math.max(pad,Math.min(y,root.height-pad-24));
 width=Math.min(width,root.width-x-pad);
 height=Math.min(height,maxH,root.height-y-pad);
 if(width<24||height<24)return null;
 return {x,y,width,height};
}
// Card placement: below the target when that fits clear of the tab bar,
// otherwise above it; never overlapping target or tab bar when either
// side fits, clamped inside the root as a last resort.
export function placeOverlayCard({rootHeight,rect,cardHeight=210,
 bottomInset=76,topInset=12}={}){
 const floor=Math.max(topInset,rootHeight-bottomInset-cardHeight);
 if(!rect)return floor;
 const below=rect.y+rect.height+14;
 if(below<=floor)return below;
 const above=rect.y-cardHeight-14;
 if(above>=topInset)return above;
 const spaceBelow=rootHeight-bottomInset-(rect.y+rect.height);
 const spaceAbove=rect.y-topInset;
 return Math.max(topInset,Math.min(
  spaceBelow>=spaceAbove?below:above,floor));
}
// First step of the next chapter after `index`, or GUIDE_STEPS.length.
export function nextChapterStart(index){
 const chapter=GUIDE_STEPS[index]?.chapter;
 for(let i=index+1;i<GUIDE_STEPS.length;i++)
  if(GUIDE_STEPS[i].chapter!==chapter)return i;
 return GUIDE_STEPS.length;
}

// --- Paw Hunt -------------------------------------------------------------
export const PAW_HUNT_REWARD_TREATS=100;
export const PAW_HUNT_COUNT=3;
// Spots anchor to real UI per surface; `anchor` is a fraction inside the
// measured target rect. Three daily variants rotate the hiding places so
// the hunt is not identical every day (UTC day, like the game economy).
const PLAY_SPOTS=[
 [{screen:'play',target:'play-stage',anchor:[0.86,0.10],clue:'It is keeping watch by the Current Puppy badge…'},
  {screen:'care',target:'care-stats',anchor:[0.93,0.06],clue:'Check how your puppy feels — something gold is hiding by the meters…'},
  {screen:'rewards',target:'rewards-screen',anchor:[0.08,0.05],clue:'Rewards are not the only thing waiting to be claimed…'}],
 [{screen:'play',target:'resource-strip',anchor:[0.05,0.85],clue:'It is sniffing around your wallet…'},
  {screen:'roster',target:'current-puppy-hero',anchor:[0.93,0.12],clue:'One of your puppies is hiding something gold…'},
  {screen:'shop',target:'shop-screen',anchor:[0.92,0.06],clue:'Window shopping, up high in the Shop…'}],
 [{screen:'play',target:'play-next-reward',anchor:[0.94,0.20],clue:'It is sitting on your Next Reward…'},
  {screen:'care',target:'care-actions',anchor:[0.50,0.04],clue:'It wants some care too — check the care actions…'},
  {screen:'play',target:'tab-more',anchor:[0.50,-0.55],clue:'It is peeking over the More tab…'}],
];
const DEMO_SPOTS=[
 [{screen:'play',target:'demo-scene',anchor:[0.88,0.10],clue:'It is keeping watch by the Current Puppy badge…'},
  {screen:'more',target:'demo-care',anchor:[0.93,0.05],clue:'Check Pup Care — something gold is hiding by the meters…'},
  {screen:'shop',target:'demo-shop',anchor:[0.08,0.05],clue:'Window shopping in the Upgrade shop…'}],
 [{screen:'play',target:'demo-wallet',anchor:[0.06,0.85],clue:'It is sniffing around the sample wallet…'},
  {screen:'puppies',target:'demo-roster',anchor:[0.93,0.15],clue:'One of the sample puppies is hiding something gold…'},
  {screen:'rewards',target:'demo-goal',anchor:[0.92,0.10],clue:'It is sitting on Today\'s goals…'}],
 [{screen:'play',target:'demo-tap',anchor:[0.94,0.15],clue:'It is right by the Tap button…'},
  {screen:'more',target:'demo-walk',anchor:[0.92,0.12],clue:'It wants to go for a walk…'},
  {screen:'play',target:'demo-accessories',anchor:[0.08,0.10],clue:'It is trying on accessories…'}],
];
// Golden Paw Hunt (New Year 2027): 7 gold paws, Dec 31–Jan 1 in the
// player's local timezone, one hunt per account, 270 Treats. Same
// engine/spots system as the daily hunt, wider route.
export const GOLDEN_PAW_HUNT_COUNT=7;
export const GOLDEN_PAW_HUNT_REWARD_TREATS=270;
const GOLDEN_PLAY_SPOTS=[
 {screen:'play',target:'play-stage',anchor:[0.86,0.10],clue:'It is keeping watch by the Current Puppy badge…'},
 {screen:'play',target:'resource-strip',anchor:[0.05,0.85],clue:'It is sniffing around your wallet…'},
 {screen:'roster',target:'current-puppy-hero',anchor:[0.93,0.12],clue:'One of your puppies is hiding something gold…'},
 {screen:'shop',target:'shop-screen',anchor:[0.92,0.06],clue:'Window shopping, up high in the Shop…'},
 {screen:'care',target:'care-stats',anchor:[0.93,0.06],clue:'Check how your puppy feels — something gold is hiding by the meters…'},
 {screen:'care',target:'care-actions',anchor:[0.50,0.04],clue:'It wants some care too — check the care actions…'},
 {screen:'rewards',target:'rewards-screen',anchor:[0.08,0.05],clue:'Rewards are not the only thing waiting to be claimed…'},
];
const GOLDEN_DEMO_SPOTS=[
 {screen:'play',target:'demo-scene',anchor:[0.88,0.10],clue:'It is keeping watch by the Current Puppy badge…'},
 {screen:'play',target:'demo-wallet',anchor:[0.06,0.85],clue:'It is sniffing around the sample wallet…'},
 {screen:'puppies',target:'demo-roster',anchor:[0.93,0.15],clue:'One of the sample puppies is hiding something gold…'},
 {screen:'shop',target:'demo-shop',anchor:[0.08,0.05],clue:'Window shopping in the Upgrade shop…'},
 {screen:'more',target:'demo-care',anchor:[0.93,0.05],clue:'Check Pup Care — something gold is hiding by the meters…'},
 {screen:'more',target:'demo-walk',anchor:[0.92,0.12],clue:'It wants to go for a walk…'},
 {screen:'rewards',target:'demo-goal',anchor:[0.92,0.10],clue:"It is sitting on Today's goals…"},
];
export function goldenHuntSpots(surface){
 const sets=surface==='demo'?GOLDEN_DEMO_SPOTS:GOLDEN_PLAY_SPOTS;
 return sets.map((spot,i)=>({id:'gold-'+i,...spot}));
}
export const freshGoldenHuntState=()=>
 ({day:'golden-2027',found:[],claimed:false,pendingClaim:false,startedAt:0});

export const huntDayKey=(now=Date.now())=>new Date(now).toISOString().slice(0,10);
export function huntSpots(surface,now=Date.now()){
 const sets=surface==='demo'?DEMO_SPOTS:PLAY_SPOTS;
 const day=Math.floor(now/86400000);
 return sets[((day%sets.length)+sets.length)%sets.length]
  .map((spot,i)=>({id:'paw-'+i,...spot}));
}
export const freshHuntState=(now=Date.now())=>
 ({day:huntDayKey(now),found:[],claimed:false,pendingClaim:false,startedAt:0});
// Returns the state for today, resetting a stale day. Demo hunts are
// per-session practice, so callers pass a fixed day key there.
export function huntStateForDay(state,now=Date.now()){
 const day=huntDayKey(now);
 if(state&&state.day===day&&Array.isArray(state.found))return state;
 return freshHuntState(now);
}

// --- Contextual help dialogs ----------------------------------------------
// Need + duration: a stat must stay under its threshold for the surface
// duration before the dialog deploys (critical values on return prompt
// immediately). Energy<=10 is the existing too-tired gate, so it prompts
// without the wait. Defaults are Mark-tunable constants, not magic inline.
export const HELP_DEFAULTS=Object.freeze({
 threshold:25,critical:15,bondThreshold:20,
 durationMs:10*60*1000,demoDurationMs:60*1000,
 snoozeMs:60*60*1000,maxDismissals:3,
});
export const HELP_TIPS=Object.freeze({
 tired:{need:'tired',stat:'energy',kind:'rest',screen:'care',target:'care-rest',
  title:name=>name+' is too tired',
  body:(name,g)=>'Energy is down to '+Math.round(g.energy)+'%. At 10% or below, '+name+' is too tired to earn Treats. Rest is free and gives +30 Energy.',
  actionLabel:'Rest now',showLabel:'Show me'},
 hungry:{need:'hungry',stat:'fullness',kind:'feed',screen:'care',target:'care-feed',
  title:name=>name+' is hungry',
  body:(name,g)=>'Fullness is down to '+Math.round(g.fullness)+'% and has stayed low for a while. Feed in Pup Care costs 20 Treats and gives +25 Fullness.',
  actionLabel:'Feed now',showLabel:'Show me'},
 dirty:{need:'dirty',stat:'cleanliness',kind:'wash',screen:'care',target:'care-wash',
  title:name=>name+' needs a clean',
  body:(name,g)=>'Cleanliness is down to '+Math.round(g.cleanliness)+'% and has stayed low for a while. Clean in Pup Care costs 10 Treats and gives +35 Cleanliness.',
  actionLabel:'Clean now',showLabel:'Show me'},
 sad:{need:'sad',stat:'happiness',kind:'cuddle',screen:'care',target:'care-cuddle',
  title:name=>name+' feels sad',
  body:(name,g)=>'Happiness is down to '+Math.round(g.happiness)+'% and has stayed low for a while. Cuddle is free (+8 Happiness, +2 Bond), and Play helps too.',
  actionLabel:'Cuddle now',showLabel:'Show me'},
 bond:{need:'bond',stat:'bond',kind:'play',screen:'care',target:'care-play',
  title:name=>'Bond with '+name,
  body:(name,g)=>'Bond is '+Math.round(g.bond)+'%. Playing together (1 Bone) gives +20 Happiness and +3 Bond — a strong bond unlocks the +2 care bonus.',
  actionLabel:'Play now',showLabel:'Show me'},
 rewards:{need:'rewards',stat:null,kind:null,screen:'rewards',target:'tab-rewards',demoTarget:'demo-goal',
  title:()=>'Rewards waiting',
  body:()=>'You have rewards waiting to claim. Open Rewards and Claim All grabs everything at once.',
  actionLabel:'Open Rewards',showLabel:'Show me'},
 upgrade:{need:'upgrade',stat:null,kind:null,screen:'shop',target:'tab-shop',demoTarget:'demo-shop',
  title:()=>'Upgrade ready',
  body:()=>'You can afford your next Shop upgrade. Upgrades make every tap worth more.',
  actionLabel:'Open Shop',showLabel:'Show me'},
 walk:{need:'walk',stat:null,kind:null,screen:'more',target:'more-park',demoTarget:'demo-walk',
  title:name=>name+' is back',
  body:name=>name+' is back from Dog Park Adventure. Collect the Treats from the More menu.',
  actionLabel:'Collect',showLabel:'Show me'},
});
const TIP_PRIORITY=['tired','hungry','dirty','sad','bond','walk','rewards','upgrade'];
export const freshHelpState=()=>({lowSince:{},snoozedUntil:{},dismissals:{},shownThisSession:[]});
const isLow=(tip,g)=>{
 if(!tip.stat)return false;
 const value=Number(g?.[tip.stat]);
 if(!Number.isFinite(value))return false;
 if(tip.need==='tired')return value<=10;
 if(tip.need==='bond')return value<HELP_DEFAULTS.bondThreshold&&(g.careActions||0)>=10;
 return value<HELP_DEFAULTS.threshold;
};
// Pure trigger evaluation. `flags` carries non-care needs the caller can
// see (unclaimedRewards, affordableUpgrade, walkReady). Returns the next
// persisted state plus at most one tip to deploy now.
export function evaluateHelp({game,now=Date.now(),surface='play',state,flags={},
 enabled=true,quiet=false,blocked=false,parentalNoWaiting=false,returned=false}={}){
 const next={lowSince:{...(state?.lowSince||{})},
  snoozedUntil:{...(state?.snoozedUntil||{})},
  dismissals:{...(state?.dismissals||{})},
  shownThisSession:[...(state?.shownThisSession||[])]};
 if(!game||!enabled||quiet||blocked)return {state:next,tip:null};
 const duration=surface==='demo'?HELP_DEFAULTS.demoDurationMs:HELP_DEFAULTS.durationMs;
 const active={
  rewards:flags.unclaimedRewards===true,
  upgrade:flags.affordableUpgrade===true,
  walk:flags.walkReady===true,
 };
 let tip=null;
 for(const need of TIP_PRIORITY){
  const def=HELP_TIPS[need];
  const careNeed=Boolean(def.stat);
  // Parental noWaiting stops decay entirely, so care needs never trigger.
  const low=careNeed?!parentalNoWaiting&&isLow(def,game):active[need]===true;
  if(!low){delete next.lowSince[need];continue;}
  if(!next.lowSince[need])next.lowSince[need]=now;
  if(tip)continue;
  if(next.shownThisSession.includes(need))continue;
  if((next.dismissals[need]||0)>=HELP_DEFAULTS.maxDismissals)continue;
  if((next.snoozedUntil[need]||0)>now)continue;
  const value=def.stat?Number(game[def.stat]):null;
  const waited=now-next.lowSince[need];
  const due=need==='tired'||need==='walk'
   ||(returned&&value!==null&&value<HELP_DEFAULTS.critical)
   ||waited>=duration;
  if(due)tip={...def,value};
 }
 return {state:next,tip};
}
export function snoozeHelp(state,need,now=Date.now()){
 return {...state,
  snoozedUntil:{...(state?.snoozedUntil||{}),[need]:now+HELP_DEFAULTS.snoozeMs},
  dismissals:{...(state?.dismissals||{}),
   [need]:((state?.dismissals?.[need])||0)+1},
  shownThisSession:[...new Set([...(state?.shownThisSession||[]),need])]};
}
export function markHelpShown(state,need){
 return {...state,shownThisSession:[...new Set([...(state?.shownThisSession||[]),need])]};
}
// Quiet-hours check mirroring engine/inbox.js quietShift semantics.
export function inQuietHours(g,now=Date.now()){
 if(g?.quietHoursEnabled!==true)return false;
 const start=Number.isInteger(g.quietHoursStart)?g.quietHoursStart:22;
 const end=Number.isInteger(g.quietHoursEnd)?g.quietHoursEnd:8;
 if(start===end)return false;
 const hour=new Date(now).getHours();
 return start<end?hour>=start&&hour<end:hour>=start||hour<end;
}
// New-player detection for guide auto-show: no stored record and barely
// any progress. Veterans with no record are marked done silently by the
// caller instead of being nagged with a tour they no longer need.
export function shouldAutoShowGuide(record,game){
 if(record&&record.status)return false;
 return (game?.totalTaps||0)<50&&(game?.careActions||0)<5;
}
