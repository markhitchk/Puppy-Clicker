import {xpLevel,addBoundedXp} from "./balancedProgression.js";
import {PRESTIGE_TREE_NODES,prestigeTreePointsSpent,skillNodeRank} from "./game.js";
// Source parity: PuppyAchievementsV6.kt and PuppyProgression.kt.
// This XP belongs solely to the isolated, untrusted guest preview.
const bounded=n=>Number.isFinite(n)?Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,Math.trunc(n))):0;
const eventXp={MANUAL_TAP:1,CARE_ACTION:5,DAILY_TASK:25,ACHIEVEMENT:50,NEW_PUPPY:100,EVENT_REWARD:50};
export const guestLevel=g=>xpLevel(g.xp);
// Later-game achievement progress derives only from fields that exist on a
// fresh save; skill-tree progress reuses the engine's own rank/spent helpers
// so the list can never drift from the tree the player actually owns.
const treeNodesOwned=g=>PRESTIGE_TREE_NODES.reduce((n,node)=>n+(skillNodeRank(g,node.id)>0?1:0),0);
const treeCapstonesOwned=g=>PRESTIGE_TREE_NODES.reduce((n,node)=>n+(node.capstone&&skillNodeRank(g,node.id)>0?1:0),0);
const puppiesOwned=g=>Array.isArray(g.unlockedPuppies)?g.unlockedPuppies.length:0;
export const ACHIEVEMENTS=[
 {id:'first_treat',title:'First Treat',emoji:'🐾',target:1,description:'Earn your first lifetime Treat.',progress:g=>g.lifetimeTreats},
 {id:'snack_stash',title:'Snack Stash',emoji:'🍪',target:100,description:'Earn 100 lifetime Treats.',progress:g=>g.lifetimeTreats},
 {id:'puppy_pro',title:'Puppy Pro',emoji:'🏆',target:1000,description:'Earn 1,000 lifetime Treats.',progress:g=>g.lifetimeTreats},
 {id:'combo_hero',title:'Combo Hero',emoji:'🔥',target:20,description:'Reach a 20 tap combo.',progress:g=>g.bestCombo},
 {id:'ticket_hunter',title:'Ticket Hunter',emoji:'🎟️',target:1,description:'Find your first Upgrade Ticket.',progress:g=>g.totalTicketsFound},
 {id:'big_taps',title:'Big Taps',emoji:'💪',target:25,description:'Reach 25 Treats per tap.',progress:g=>g.clickPower},
 {id:'auto_pup',title:'Bone Collector',emoji:'🦴',target:50,description:'Collect 50 Bones through active play.',progress:g=>g.bones},
 {id:'happy_home',title:'Happy Home',emoji:'💖',target:90,description:'Keep all four care meters at 90 or higher.',progress:g=>Math.min(g.happiness,g.fullness,g.energy,g.cleanliness)},
 {id:'level_ten',title:'Best Friend',emoji:'💜',target:10,description:'Reach player level 10.',progress:g=>guestLevel(g)},
 {id:'treat_hoard',title:'Treat Hoard',emoji:'🧺',target:10000,description:'Earn 10,000 lifetime Treats.',progress:g=>g.lifetimeTreats},
 {id:'treat_tycoon',title:'Treat Tycoon',emoji:'💰',target:100000,description:'Earn 100,000 lifetime Treats.',progress:g=>g.lifetimeTreats},
 {id:'treat_millionaire',title:'Treat Millionaire',emoji:'👑',target:1000000,description:'Earn 1,000,000 lifetime Treats.',progress:g=>g.lifetimeTreats},
 {id:'treat_billionaire',title:'Treat Billionaire',emoji:'💎',target:1000000000,description:'Earn 1,000,000,000 lifetime Treats.',progress:g=>g.lifetimeTreats},
 {id:'treat_trillionaire',title:'Treat Trillionaire',emoji:'🚀',target:1000000000000,description:'Earn 1,000,000,000,000 lifetime Treats.',progress:g=>g.lifetimeTreats},
 {id:'treat_legend',title:'Treat Legend',emoji:'🌌',target:1000000000000000,description:'Earn 1,000,000,000,000,000 lifetime Treats.',progress:g=>g.lifetimeTreats},
 {id:'busy_paws',title:'Busy Paws',emoji:'👆',target:1000,description:'Tap 1,000 times.',progress:g=>g.totalTaps},
 {id:'tap_storm',title:'Tap Storm',emoji:'⚡',target:10000,description:'Tap 10,000 times.',progress:g=>g.totalTaps},
 {id:'relentless_taps',title:'Relentless',emoji:'🔁',target:100000,description:'Tap 100,000 times.',progress:g=>g.totalTaps},
 {id:'combo_master',title:'Combo Master',emoji:'💥',target:50,description:'Reach a 50 tap combo.',progress:g=>g.bestCombo},
 {id:'combo_legend',title:'Combo Legend',emoji:'☄️',target:100,description:'Reach a 100 tap combo.',progress:g=>g.bestCombo},
 {id:'level_twentyfive',title:'Loyal Companion',emoji:'💙',target:25,description:'Reach player level 25.',progress:g=>guestLevel(g)},
 {id:'level_fifty',title:'Legendary Friend',emoji:'🌈',target:50,description:'Reach player level 50.',progress:g=>guestLevel(g)},
 {id:'level_hundred',title:'Max Level Legend',emoji:'⭐',target:100,description:'Reach player level 100.',progress:g=>guestLevel(g)},
 {id:'care_helper',title:'Care Helper',emoji:'🧼',target:25,description:'Take 25 care actions.',progress:g=>g.careActions},
 {id:'care_pro',title:'Care Pro',emoji:'🛁',target:100,description:'Take 100 care actions.',progress:g=>g.careActions},
 {id:'care_legend',title:'Care Legend',emoji:'🩷',target:500,description:'Take 500 care actions.',progress:g=>g.careActions},
 {id:'inseparable',title:'Inseparable',emoji:'💞',target:100,description:'Reach a bond of 100 with your puppy.',progress:g=>g.bond},
 {id:'streak_week',title:'Week Streak',emoji:'📅',target:7,description:'Reach a 7 day reward streak.',progress:g=>g.dailyStreak},
 {id:'streak_month',title:'Month Streak',emoji:'🗓️',target:30,description:'Reach a 30 day reward streak.',progress:g=>g.dailyStreak},
 {id:'first_prestige',title:'New Beginning',emoji:'🔄',target:1,description:'Prestige for the first time.',progress:g=>g.prestigeCount},
 {id:'prestige_five',title:'Prestige Pro',emoji:'🎖️',target:5,description:'Prestige 5 times.',progress:g=>g.prestigeCount},
 {id:'prestige_twentyfive',title:'Prestige Legend',emoji:'🏵️',target:25,description:'Prestige 25 times.',progress:g=>g.prestigeCount},
 {id:'tree_first_steps',title:'First Steps',emoji:'🌱',target:1,description:'Buy your first skill tree node.',progress:g=>treeNodesOwned(g)},
 {id:'tree_invested',title:'Invested',emoji:'📈',target:10,description:'Spend 10 skill points in the skill tree.',progress:g=>prestigeTreePointsSpent(g)},
 {id:'tree_deep_roots',title:'Deep Roots',emoji:'🌳',target:40,description:'Spend 40 skill points in the skill tree.',progress:g=>prestigeTreePointsSpent(g)},
 {id:'tree_branch_master',title:'Branch Master',emoji:'🌟',target:1,description:'Complete a skill tree capstone.',progress:g=>treeCapstonesOwned(g)},
 {id:'puppies_ten',title:'Puppy Collector',emoji:'🐶',target:10,description:'Unlock 10 puppies.',progress:g=>puppiesOwned(g)},
 {id:'puppies_twentyfive',title:'Puppy Squad',emoji:'🐕',target:25,description:'Unlock 25 puppies.',progress:g=>puppiesOwned(g)},
 {id:'puppies_fifty',title:'Half the Pack',emoji:'🦮',target:50,description:'Unlock 50 puppies.',progress:g=>puppiesOwned(g)},
 {id:'puppies_seventyfive',title:'Pack Master',emoji:'🐺',target:75,description:'Unlock 75 puppies.',progress:g=>puppiesOwned(g)},
 {id:'puppies_hundred',title:'Puppy Completionist',emoji:'🏅',target:100,description:'Unlock 100 puppies.',progress:g=>puppiesOwned(g)},
 {id:'gacha_ten',title:'Capsule Fan',emoji:'💊',target:10,description:'Pull the Puppy Gacha 10 times.',progress:g=>g.gachaPulls},
 {id:'gacha_hundred',title:'Capsule Collector',emoji:'🎁',target:100,description:'Pull the Puppy Gacha 100 times.',progress:g=>g.gachaPulls},
 {id:'gacha_250',title:'Capsule Legend',emoji:'💠',target:250,description:'Pull the Puppy Gacha 250 times.',progress:g=>g.gachaPulls},
 {id:'casino_ten',title:'Casino Pup',emoji:'🎲',target:10,description:'Play 10 Puppy Casino rounds.',progress:g=>g.casinoRoundSerial},
 {id:'casino_hundred',title:'High Roller',emoji:'🎰',target:100,description:'Play 100 Puppy Casino rounds.',progress:g=>g.casinoRoundSerial},
 {id:'casino_250',title:'Casino Legend',emoji:'🃏',target:250,description:'Play 250 Puppy Casino rounds.',progress:g=>g.casinoRoundSerial},
 {id:'tickets_ten',title:'Ticket Collector',emoji:'🎫',target:10,description:'Find 10 Upgrade Tickets.',progress:g=>g.totalTicketsFound},
 {id:'tickets_hundred',title:'Ticket Baron',emoji:'🎟️',target:100,description:'Find 100 Upgrade Tickets.',progress:g=>g.totalTicketsFound},
 {id:'tickets_250',title:'Ticket Legend',emoji:'✨',target:250,description:'Find 250 Upgrade Tickets.',progress:g=>g.totalTicketsFound}
].map(x=>({...x,xpReward:50}));
export function grantGuestXp(g,event){
 const amount=eventXp[event];
 if(!amount)return false;
 g.xp=addBoundedXp(g.xp,amount);
 return true;
}
export const achievementStatuses=g=>{
 const rewarded=new Set(Array.isArray(g.achievementRewardedIds)?g.achievementRewardedIds:[]);
 return ACHIEVEMENTS.map(a=>{
  const progress=bounded(a.progress(g));
  return {...a,progress,completed:progress>=a.target,xpRewarded:rewarded.has(a.id)};
 });
};
export function settleGuestAchievements(g){
 if(!Array.isArray(g.achievementRewardedIds))g.achievementRewardedIds=[];
 const rewarded=new Set(g.achievementRewardedIds);
 const granted=[];
 // XP from an achievement can itself cause level ten; re-evaluate until fixed point.
 for(let pass=0;pass<ACHIEVEMENTS.length;pass++){
  let any=false;
  for(const a of ACHIEVEMENTS){
   if(rewarded.has(a.id)||bounded(a.progress(g))<a.target)continue;
   rewarded.add(a.id);granted.push(a.id);grantGuestXp(g,'ACHIEVEMENT');any=true;
  }
  if(!any)break;
 }
 g.achievementRewardedIds=[...rewarded];
 return granted;
}
