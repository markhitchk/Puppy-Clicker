import {MAX_UPGRADES_PER_ITEM,MAX_REWARD_STREAK_DAYS,xpLevel,boundedXp,cappedTapReward,cappedActiveBonus} from "./balancedProgression.js";
import {sanitizeInbox} from './inbox.js';
import {sanitizeCasinoTicketLedger} from './casinoTicketRewards.js';
// Android-derived V7 browser engine from Puppy-Clicker merge ddadb7f; provisional, not authoritative.
// Ported from pup-clinker/Web and Android's GameViewModel: web-specific schema v1.
import {validPendingScratch} from './scratch.js';
import {validPendingSlots} from './slotsV6.js';
import {validPendingRoulette} from './rouletteV6.js';
import {validPendingPlinko} from './plinkoV6.js';
import {validPendingWheel} from './wheelV6.js';
import {localEpochDay} from './monthlyRewards.js';
import {DEFAULT_PREFERENCES,sanitizePreferences} from './settings.js';
import {getParentalSettings,parentalDiscountedPrice} from './parentalSettings.js';
import {BUNDLED_ROSTER} from './bundledRoster.js';
// Kotlin PuppyCasinoRewardEngine.MAX_TICKETS_PER_RARITY.
export const MAX_TICKETS_PER_RARITY=9999;
export const SOURCE = 'https://raw.githubusercontent.com/markhitchk/pup-clinker/main/assets';
export const logo = SOURCE + '/logos/puppy_clicker.png';
// Kotlin EXTRA_PUPPY_STYLES generated from assets/test/manifest.json.
// Only these two manifest-declared free TEST puppies are eligible for preview
// local Gacha; this never unlocks protected, redeem or Discord entitlements.
export const KOTLIN_FREE_TEST_PUPPIES=[
 {id:'test_v1_crash_dummy',name:'Crash Test Pup V1',emoji:'🧪',description:'Free test roster puppy.',free:true,redeemOnly:false,groupId:'test',groupTitle:'Test Puppies',groupOrder:2147483647,number:1,image:SOURCE+'/test/v1_test_crash_dummy.png'},
 {id:'test_v2_crash_dummy',name:'Crash Test Pup V2',emoji:'🧪',description:'Free test roster puppy.',free:true,redeemOnly:false,groupId:'test',groupTitle:'Test Puppies',groupOrder:2147483647,number:2,image:SOURCE+'/test/v2_test_crash_dummy.png'}
];
// The full roster ships bundled (BUNDLED_ROSTER is generated from the asset
// manifests by scripts/gen-roster.mjs) so first-run and offline play see
// every puppy; dynamicRoster.mergeRoster layers downloaded updates over it.
export const ROSTER = [...BUNDLED_ROSTER, ...KOTLIN_FREE_TEST_PUPPIES];
export const UPGRADES = [
  {id:'better_treats',name:'Better Treats',emoji:'🦴',description:'+1 per tap',effect:'CLICK',amount:1,base:35},
  {id:'chew_toy',name:'Chew Toy',emoji:'🧸',description:'+1 bonus every 10 active taps',effect:'AUTO',amount:1,base:100},
  {id:'golden_bowl',name:'Golden Bowl',emoji:'🥣',description:'+5 per tap',effect:'CLICK',amount:5,base:750},
  {id:'playmate',name:'Playmate',emoji:'🐕',description:'+5 bonus every 10 active taps',effect:'AUTO',amount:5,base:1500},
  {id:'lucky_collar',name:'Lucky Collar',emoji:'🍀',description:'+3 per tap',effect:'CLICK',amount:3,base:75,rarity:'COMMON',tickets:2},
  {id:'training_whistle',name:'Training Whistle',emoji:'📯',description:'+5 bonus every 10 active taps',effect:'AUTO',amount:5,base:125,rarity:'UNCOMMON',tickets:2},
  {id:'puppy_power',name:'Puppy Power',emoji:'⚡',description:'+25 per tap',effect:'CLICK',amount:25,base:250,rarity:'RARE',tickets:2},
  {id:'dog_park_crew',name:'Dog Park Crew',emoji:'🌳',description:'+25 bonus every 10 active taps',effect:'AUTO',amount:25,base:350,rarity:'RARE',tickets:3},
  {id:'treat_factory',name:'Treat Factory',emoji:'🏭',description:'+100 bonus every 10 active taps',effect:'AUTO',amount:100,base:600,rarity:'EPIC',tickets:3},
  {id:'legendary_snacks',name:'Legendary Snacks',emoji:'✨',description:'+100 per tap',effect:'CLICK',amount:100,base:900,rarity:'LEGENDARY',tickets:2},
];

export const RARITIES = ['COMMON','UNCOMMON','RARE','EPIC','LEGENDARY'];
export const PRESTIGE_SKILLS = ['TAP_TRAINING','AUTO_TRAINING','SMART_SHOPPER','TICKET_SENSE'];
const cap=(value,min=0,max=Number.MAX_SAFE_INTEGER)=>Math.max(min,Math.min(max,Number.isFinite(+value)?Math.trunc(+value):min));
// Unified skill tree (Stage 1, engine only). The Shop UPGRADES form two
// treat-bought lines plus a ticket side branch; the PRESTIGE_SKILLS form
// four skill-point branches, each with two follow-on nodes and a capstone.
// Upgrade nodes keep their legacy store (g.upgrades, rank = purchase level,
// cap MAX_UPGRADES_PER_ITEM) and legacy cost curve; prestige roots keep
// g.prestigeSkills (0-5, skillCost); follow-ons/capstones live in
// g.skillTree. New purchases enforce prerequisites; legacy ownership is
// grandfathered and never removed. Every new effect is implemented in
// tap/cost/passive/claimDailyReward/ticketShopCost below and bounded by
// the balancedProgression caps.
export const UPGRADE_PREREQUISITES={golden_bowl:'better_treats',puppy_power:'golden_bowl',legendary_snacks:'puppy_power',playmate:'chew_toy',dog_park_crew:'playmate',treat_factory:'dog_park_crew'};
export const PRESTIGE_TREE_NODES=[
 {id:'TAP_TRAINING',branch:'tap',tier:0,store:'prestigeSkills',maxRank:5,prereq:null},
 {id:'COMBO_KEEPER',branch:'tap',tier:1,store:'tree',maxRank:3,prereq:{TAP_TRAINING:3}},
 {id:'CRIT',branch:'tap',tier:1,store:'tree',maxRank:3,prereq:{TAP_TRAINING:3}},
 {id:'GOLDEN_PAW',branch:'tap',tier:2,store:'tree',maxRank:1,capstone:true,prereq:{COMBO_KEEPER:1,CRIT:1}},
 {id:'AUTO_TRAINING',branch:'auto',tier:0,store:'prestigeSkills',maxRank:5,prereq:null},
 {id:'NAP_TIME',branch:'auto',tier:1,store:'tree',maxRank:3,prereq:{AUTO_TRAINING:3}},
 {id:'TREAT_MACHINE',branch:'auto',tier:1,store:'tree',maxRank:3,prereq:{AUTO_TRAINING:3}},
 {id:'PACK_LEADER',branch:'auto',tier:2,store:'tree',maxRank:1,capstone:true,prereq:{NAP_TIME:1,TREAT_MACHINE:1}},
 {id:'SMART_SHOPPER',branch:'shop',tier:0,store:'prestigeSkills',maxRank:5,prereq:null},
 {id:'BULK_BUYER',branch:'shop',tier:1,store:'tree',maxRank:3,prereq:{SMART_SHOPPER:3}},
 {id:'BARGAIN_FINDER',branch:'shop',tier:1,store:'tree',maxRank:3,prereq:{SMART_SHOPPER:3}},
 {id:'BARGAIN_HOUND',branch:'shop',tier:2,store:'tree',maxRank:1,capstone:true,prereq:{BULK_BUYER:1,BARGAIN_FINDER:1}},
 {id:'TICKET_SENSE',branch:'ticket',tier:0,store:'prestigeSkills',maxRank:5,prereq:null},
 {id:'LUCKY_NOSE',branch:'ticket',tier:1,store:'tree',maxRank:3,prereq:{TICKET_SENSE:3}},
 {id:'RARITY_SENSE',branch:'ticket',tier:1,store:'tree',maxRank:3,prereq:{TICKET_SENSE:3}},
 {id:'STREAK_SAVER',branch:'ticket',tier:2,store:'tree',maxRank:1,capstone:true,prereq:{LUCKY_NOSE:1,RARITY_SENSE:1}}
];
export const SKILL_TREE=[
 ...UPGRADES.map(u=>({id:u.id,kind:'upgrade',branch:(u.id==='lucky_collar'||u.id==='training_whistle')?'tickets':u.effect==='CLICK'?'click':'auto',store:'upgrades',maxRank:MAX_UPGRADES_PER_ITEM,prereq:UPGRADE_PREREQUISITES[u.id]?{[UPGRADE_PREREQUISITES[u.id]]:1}:null})),
 ...PRESTIGE_TREE_NODES.map(n=>({kind:'prestige',...n}))
];
const prestigeNode=id=>PRESTIGE_TREE_NODES.find(n=>n.id===id);
export const skillNodeRank=(g,id)=>{
 const node=prestigeNode(id);
 if(node)return node.store==='prestigeSkills'?cap(g?.prestigeSkills?.[id],0,node.maxRank):cap(g?.skillTree?.[id],0,node.maxRank);
 if(UPGRADES.some(u=>u.id===id))return cap(g?.upgrades?.[id],0,MAX_UPGRADES_PER_ITEM);
 return 0;
};
export const skillNodeUnlocked=(g,id)=>{
 const node=prestigeNode(id);
 if(!node||!node.prereq)return Boolean(node);
 return Object.entries(node.prereq).every(([need,rank])=>skillNodeRank(g,need)>=rank);
};
export const skillNodeCost=(g,id)=>{
 const node=prestigeNode(id);
 if(!node)return null;
 const rank=skillNodeRank(g,id);
 if(rank>=node.maxRank)return null;
 return node.capstone?3:1+Math.floor(rank/2);
};
const treeRank=(g,id)=>cap(g?.skillTree?.[id],0,3);
// Derived stats, shared by sanitizeGame/purchase/buySkillNode/respec so
// every path computes identically. With all tree ranks at 0 these reduce
// exactly to the legacy formulas.
const deriveClickPower=g=>cappedTapReward(1+UPGRADES.filter(u=>u.effect==='CLICK').reduce((n,u)=>n+(u.amount+cap(g.prestigeSkills?.TAP_TRAINING,0,5))*Math.min(MAX_UPGRADES_PER_ITEM,g.upgrades?.[u.id]||0),0));
const deriveActiveBonus=g=>cappedActiveBonus(Math.floor(UPGRADES.filter(u=>u.effect==='AUTO').reduce((n,u)=>n+(u.amount+cap(g.prestigeSkills?.AUTO_TRAINING,0,5))*Math.min(MAX_UPGRADES_PER_ITEM,g.upgrades?.[u.id]||0),0)*(1+0.1*treeRank(g,'TREAT_MACHINE'))));
const careFields=['happiness','fullness','energy','cleanliness','bond'];
export const freshProfile=()=>({happiness:100,fullness:100,energy:100,cleanliness:100,bond:10});
export const freshGame=()=>({
  puppyName:'Buddy',puppyNames:{},puppyStyle:'classic',unlockedPuppies:['classic','golden','poodle','spotty'],
  favoritePuppies:[],accessory:'None',ownedAccessories:['None'],
  treats:0,lifetimeTreats:0,bones:0,pupCoins:0,casinoChips:0,
  clickPower:1,activeBonus:0,autoPerSecond:0,legitimateTaps:0,
  upgrades:Object.fromEntries(UPGRADES.map(u=>[u.id,0])),
  ticketInventory:Object.fromEntries(RARITIES.map(r=>[r,0])),
  ticketShopPurchases:Object.fromEntries(RARITIES.map(r=>[r,0])),
  totalTicketsFound:0,ticketDropSerial:0,lastTicketDrop:null,
  casinoRoundSerial:0,casinoTicketLedger:{evaluatedRoundIds:[],dailyEpochDay:null,dailyTicketAwards:0},
  totalTaps:0,combo:0,bestCombo:0,lastTapMs:0,
  ...freshProfile(),careProfiles:{},careUpdatedAtByPuppy:{},
  xp:0,achievementRewardedIds:[],gachaPulls:0,casinoRound:null,pendingScratch:null,pendingSlots:null,pendingRoulette:null,pendingPlinko:null,pendingWheel:null,
  onboardingComplete:false,onboardingStep:0,guestName:'Guest Puppy Fan',birthdayMonth:0,birthdayDay:0,notificationsOptIn:false,
  ...DEFAULT_PREFERENCES,notificationInbox:[],notificationSeenIds:[],cooldownUntilMs:0,
  careActions:0,totalShopPurchases:0,purchaseHistory:[],
  dailyStreak:0,lastDailyClaimDay:null,claimedDailyTasks:[],
  dailyDay:null,dailyTapStart:0,dailyCareStart:0,dailyShopStart:0,
  prestigeCount:0,skillPoints:0,totalPrestigePointsEarned:0,
  prestigeSkills:Object.fromEntries(PRESTIGE_SKILLS.map(s=>[s,0])),
  skillTree:Object.fromEntries(PRESTIGE_TREE_NODES.filter(n=>n.store==='tree').map(n=>[n.id,0])),
  parkActive:false,parkReadyAtMs:0,redeemedCodeIds:[],
  lastActiveAt:Date.now()
});
export function sanitizeGame(input){
  const b=freshGame();
  if(!input||typeof input!=='object'||Array.isArray(input))return b;
  for(const key of Object.keys(b))if(Object.hasOwn(input,key))b[key]=input[key];
  const counters=['treats','lifetimeTreats','bones','pupCoins','casinoChips','clickPower','activeBonus','legitimateTaps','totalTicketsFound','ticketDropSerial','casinoRoundSerial','totalTaps','combo','bestCombo','lastTapMs','careActions','totalShopPurchases','xp','gachaPulls','onboardingStep','prestigeCount','skillPoints','totalPrestigePointsEarned','lastActiveAt','parkReadyAtMs','cooldownUntilMs','dailyStreak','dailyTapStart','dailyCareStart','dailyShopStart'];
  for(const key of counters)b[key]=cap(b[key],key==='clickPower'?1:0);
  b.xp=boundedXp(b.xp);
  for(const key of careFields)b[key]=cap(b[key],0,100);
  const ids=new Set(ROSTER.map(p=>p.id));
  // Kotlin loadState unions saved entitlements with DEFAULT_V6_PUPPIES.
  // A malformed/older guest save must never lock the four starter puppies.
  b.unlockedPuppies=[...new Set(['classic','golden','poodle','spotty',...(Array.isArray(b.unlockedPuppies)?b.unlockedPuppies.filter(id=>typeof id==='string'&&/^[a-z0-9_]{1,80}$/.test(id)):[])])];
  b.favoritePuppies=[...new Set(Array.isArray(b.favoritePuppies)?b.favoritePuppies.filter(id=>ids.has(id)):[])];
  if(!b.unlockedPuppies.includes(b.puppyStyle))b.puppyStyle='classic';
  b.puppyName=String(b.puppyName||'Buddy').trim().replace(/\n/g,' ').slice(0,18).trim()||'Buddy';
  // Kotlin persists puppy_name_for_<styleId>. Preserve names independently;
  // older guest saves contain only puppyName for the currently selected puppy.
  const names=b.puppyNames&&typeof b.puppyNames==='object'&&!Array.isArray(b.puppyNames)?b.puppyNames:{};
  b.puppyNames=Object.fromEntries(Object.entries(names).filter(([id,name])=>ids.has(id)&&typeof name==='string').map(([id,name])=>[id,name.trim().replace(/\n/g,' ').slice(0,18).trim()]).filter(([,name])=>name));
  if(!b.puppyNames[b.puppyStyle])b.puppyNames[b.puppyStyle]=b.puppyName;
  b.puppyName=b.puppyNames[b.puppyStyle];
  b.upgrades=Object.fromEntries(UPGRADES.map(u=>[u.id,cap(b.upgrades?.[u.id],0,1000)])); // Preserve legacy ownership.
  b.ticketInventory=Object.fromEntries(RARITIES.map(r=>[r,cap(b.ticketInventory?.[r],0,MAX_TICKETS_PER_RARITY)]));
  b.ticketShopPurchases=Object.fromEntries(RARITIES.map(r=>[r,cap(b.ticketShopPurchases?.[r])]));
  b.prestigeSkills=Object.fromEntries(PRESTIGE_SKILLS.map(s=>[s,cap(b.prestigeSkills?.[s],0,5)]));
  b.skillTree=Object.fromEntries(PRESTIGE_TREE_NODES.filter(n=>n.store==='tree').map(n=>[n.id,cap(b.skillTree?.[n.id],0,n.maxRank)]));
  b.ownedAccessories=[...new Set(['None',...(Array.isArray(b.ownedAccessories)?b.ownedAccessories:[]).filter(s=>['Bandana','Bow','Crown','Santa Hat','2027 Party Hat','Star Glasses'].includes(s))])];
  if(!b.ownedAccessories.includes(b.accessory))b.accessory='None';
  b.careProfiles=Object.fromEntries(Object.entries(b.careProfiles&&typeof b.careProfiles==='object'?b.careProfiles:{}).filter(([id])=>ids.has(id)).map(([id,p])=>[id,Object.fromEntries(careFields.map(k=>[k,cap(p?.[k],0,100)]))]));
  b.achievementRewardedIds=Array.isArray(b.achievementRewardedIds)?[...new Set(b.achievementRewardedIds.filter(id=>typeof id==='string'&&id.length<60))].slice(0,50):[];
  b.careUpdatedAtByPuppy=Object.fromEntries(Object.entries(b.careUpdatedAtByPuppy&&typeof b.careUpdatedAtByPuppy==='object'?b.careUpdatedAtByPuppy:{}).filter(([id])=>ids.has(id)).map(([id,at])=>[id,cap(at)]));
  b.claimedDailyTasks=Array.isArray(b.claimedDailyTasks)?b.claimedDailyTasks.filter(v=>typeof v==='string').slice(0,50):[];
  b.redeemedCodeIds=Array.isArray(b.redeemedCodeIds)?b.redeemedCodeIds.filter(v=>typeof v==='string').slice(0,100):[];
  b.onboardingComplete=b.onboardingComplete===true;
  b.onboardingStep=Math.min(5,cap(b.onboardingStep,0,5));
  b.guestName=String(b.guestName||'Guest Puppy Fan').replace(/\s+/g,' ').trim().slice(0,24)||'Guest Puppy Fan';
  b.birthdayMonth=cap(b.birthdayMonth,0,12);b.birthdayDay=cap(b.birthdayDay,0,31);
  b.notificationsOptIn=b.notificationsOptIn===true;
  b.hapticsEnabled=b.hapticsEnabled!==false;
  b.animationsEnabled=b.animationsEnabled!==false;
  b.compactNumbers=b.compactNumbers!==false;
  Object.assign(b,sanitizePreferences(b));
  b.notificationInbox=sanitizeInbox(b.notificationInbox);
  b.purchaseHistory=Array.isArray(b.purchaseHistory)?b.purchaseHistory.filter(e=>e&&typeof e.label==='string'&&Number.isSafeInteger(e.at)).slice(0,30).map(e=>({at:e.at,label:e.label.slice(0,80),detail:typeof e.detail==='string'?e.detail.slice(0,120):''})):[];
  b.notificationSeenIds=Array.isArray(b.notificationSeenIds)?[...new Set(b.notificationSeenIds.filter(id=>typeof id==='string'&&id.length<=100))].slice(0,500):[];
  b.autoPerSecond=0;
  // Kotlin PuppyClickerV6ViewModel.loadState derives tap strength from the
  // purchased CLICK upgrades and permanent TAP_TRAINING skill, never a stored
  // clickPower field. Rebuild it on every guest load as Kotlin does.
  b.clickPower=deriveClickPower(b);
  b.activeBonus=deriveActiveBonus(b);
  if(b.dailyDay!==null)b.dailyDay=cap(b.dailyDay);
  if(b.lastDailyClaimDay!==null)b.lastDailyClaimDay=cap(b.lastDailyClaimDay);
  b.casinoTicketLedger=sanitizeCasinoTicketLedger(b.casinoTicketLedger);
  b.pendingScratch=validPendingScratch(b.pendingScratch)?b.pendingScratch:null;
  b.pendingSlots=validPendingSlots(b.pendingSlots)?b.pendingSlots:null;
  b.pendingRoulette=validPendingRoulette(b.pendingRoulette)?b.pendingRoulette:null;
  b.pendingPlinko=validPendingPlinko(b.pendingPlinko)?b.pendingPlinko:null;
  b.pendingWheel=validPendingWheel(b.pendingWheel)?b.pendingWheel:null;
  return b;
}
export const level=g=>xpLevel(g.xp);
export const wellness=g=>Math.floor((g.happiness+g.fullness+g.energy+g.cleanliness)/4);
export const careTapBonus=g=>wellness(g)>=85&&g.bond>=50?2:wellness(g)>=70?1:0;
export const mood=g=>wellness(g)>=90&&g.bond>=70?'Best friend':wellness(g)>=85?'Thrilled':wellness(g)>=65?'Happy':wellness(g)>=40?'Okay':wellness(g)>=20?'Needs care':'Very tired';
export const format=n=>new Intl.NumberFormat('en-US',{notation:Math.abs(n)>=10000?'compact':'standard',maximumFractionDigits:1}).format(Math.floor(n||0));
export function withGain(g,amount){const gain=cap(amount*getParentalSettings().earningsMultiplier);g.treats=cap(g.treats+gain);g.lifetimeTreats=cap(g.lifetimeTreats+gain);}
export function tap(g,now=Date.now(),rng=Math.random){
  // Android refuses tired-puppy taps. Browser fair play is not PupEye attestation.
  // Parental Settings noWaiting lifts the tired-puppy gate (server mirrors this).
  if((!getParentalSettings().noWaiting&&g.energy<=10)||now<(g.cooldownUntilMs||0))return null;
  const next=g.totalTaps=cap(g.totalTaps+1);g.legitimateTaps=cap(g.legitimateTaps+1);
  g.combo=now-g.lastTapMs<=900+200*treeRank(g,'COMBO_KEEPER')?Math.min(50,g.combo+1):1;
  g.bestCombo=Math.max(g.bestCombo,g.combo);g.lastTapMs=now;
  const bonus=g.legitimateTaps%10===0?g.activeBonus*(treeRank(g,'PACK_LEADER')>=1&&g.combo>=25?2:1):0;
  let tapAmount=g.clickPower+careTapBonus(g)+bonus;
  const critRank=treeRank(g,'CRIT');
  if(critRank>0&&rng()<0.03*critRank+(treeRank(g,'GOLDEN_PAW')>=1?0.03:0))tapAmount*=treeRank(g,'GOLDEN_PAW')>=1?10:5;
  withGain(g,cappedTapReward(tapAmount));
  if(g.legitimateTaps%20===0)g.bones=cap(g.bones+1);
  if(g.legitimateTaps%250===0)g.pupCoins=cap(g.pupCoins+1);
  if(!getParentalSettings().noWaiting&&next%12===0)g.energy=Math.max(0,g.energy-1);
  if(next%15===0)g.happiness=Math.min(100,g.happiness+1);
  if(Math.floor(rng()*(500-40*treeRank(g,'LUCKY_NOSE')))===0){
    const roll=Math.min(9999,Math.floor(rng()*10000)+200*treeRank(g,'RARITY_SENSE'));
    const rarity=roll<7800?'COMMON':roll<9350?'UNCOMMON':roll<9850?'RARE':roll<9980?'EPIC':'LEGENDARY';
    g.ticketInventory[rarity]=cap(g.ticketInventory[rarity]+1,0,MAX_TICKETS_PER_RARITY);
    g.totalTicketsFound=cap(g.totalTicketsFound+1);
    g.ticketDropSerial=cap(g.ticketDropSerial+1);g.lastTicketDrop=rarity;
    return rarity;
  }
  return null;
}
export function passive(g,seconds=0){
  g.autoPerSecond=0;g.lastActiveAt=Date.now();
  // NAP_TIME is the only offline earner: a bounded fraction of the active
  // bonus per second away, elapsed time capped at 8 hours. Rank 0 keeps
  // the legacy behavior (passive production fully disabled).
  const rank=treeRank(g,'NAP_TIME');
  if(rank<1)return;
  const secs=Math.min(8*3600,Math.max(0,Math.floor(Number(seconds)||0)));
  const gain=Math.floor(secs*(g.activeBonus||0)*0.005*rank);
  if(gain>0)withGain(g,gain);
}
// Integer-only V7 cost growth (ceil at each purchase level).
export function cost(g,u){
  // PuppyEconomyV7.growCost uses 64-bit integer ceil at each owned level.
  // Double-precision multiplication diverges from Kotlin for high shop tiers.
  // BigInt keeps the exact Long semantics with no additional Expo dependency.
  const LONG_MAX=(1n<<63n)-1n;
  const rate=BigInt(u.rarity?135:155);
  let grown=BigInt(Math.max(1,Math.trunc(u.base)));
  for(let i=0;i<cap(g.upgrades[u.id],0,1000);i++){
    if(grown>(LONG_MAX-99n)/rate){grown=LONG_MAX;break;}
    grown=(grown*rate+99n)/100n;
  }
  const discount=BigInt(Math.max(50,100-5*cap(g.prestigeSkills?.SMART_SHOPPER,0,5)-3*treeRank(g,'BULK_BUYER')-10*treeRank(g,'BARGAIN_HOUND')));
  let adjusted=grown>LONG_MAX/discount?LONG_MAX:grown*discount/100n;
  // Parental Settings discount stacks after Smart Shopper, floor 1 treat.
  const parentalDiscount=getParentalSettings().priceDiscountPercent;
  if(parentalDiscount>0)adjusted=adjusted*BigInt(100-parentalDiscount)/100n;
  // The React guest wallet can hold only safe JS integers. An unpurchasable
  // Kotlin Long price may be approximated for display, but never charged.
  return Number(adjusted>0n?adjusted:1n);
}
export const boneCost=u=>(u.amount>=100?12:u.amount>=25?7:u.amount>=5?3:1)*(u.rarity?2:1);
export function ticketCost(g,u){
  if(!u.rarity)return 0;
  const base=u.tickets+Math.min(2,Math.floor((g.upgrades[u.id]||0)/3));
  const sense=cap(g.prestigeSkills?.TICKET_SENSE,0,5);
  return Math.max(1,base-(sense>=2?1:0)-(sense>=4?1:0));
}
export function purchase(g,selected){
  // Always use the canonical V5 source-derived upgrade. Guest UI data must
  // never be able to invent an effect, currency price or amount.
  const u=UPGRADES.find(item=>item.id===selected?.id);
  if(!u||(g.upgrades[u.id]||0)>=MAX_UPGRADES_PER_ITEM)return false;
  // Skill tree gate: a chained upgrade needs rank >= 1 of the previous
  // node. Legacy ownership is grandfathered: an already-owned node can
  // always be bought further, even if its prerequisite is unmet.
  const prereq=UPGRADE_PREREQUISITES[u.id];
  if(prereq&&(g.upgrades[u.id]||0)<1&&(g.upgrades[prereq]||0)<1)return false;
  const amount=cost(g,u),bones=boneCost(u),tickets=ticketCost(g,u);
  if(!Number.isSafeInteger(amount)||amount<=0||g.treats<amount||g.bones<bones||(u.rarity&&(g.ticketInventory[u.rarity]||0)<tickets))return false;
  g.treats-=amount;g.bones-=bones;if(u.rarity)g.ticketInventory[u.rarity]-=tickets;
  g.upgrades[u.id]=(g.upgrades[u.id]||0)+1;
  const tapSkill=cap(g.prestigeSkills?.TAP_TRAINING,0,5);
  if(u.effect==='CLICK')g.clickPower=cappedTapReward(g.clickPower+u.amount+tapSkill);
  g.activeBonus=deriveActiveBonus(g);
  g.autoPerSecond=0;g.totalShopPurchases++;g.happiness=Math.min(100,g.happiness+2);
  g.purchaseHistory=[{at:Date.now(),label:u.name||u.id,detail:'Rank '+g.upgrades[u.id]+' · '+amount.toLocaleString('en-US')+' Treats + '+bones+' Bones'},...(Array.isArray(g.purchaseHistory)?g.purchaseHistory:[])].slice(0,30);
  return true;
}
export const CARE_COSTS={feed:20,play:1,wash:10,rest:0,cuddle:0};
export function care(g,kind){
  if(!(kind in CARE_COSTS))return false;
  if(kind==='feed'){
    const feedCost=parentalDiscountedPrice(CARE_COSTS.feed);
    if(g.treats<feedCost||g.fullness>=100)return false;
    g.treats-=feedCost;g.fullness=Math.min(100,g.fullness+25);g.happiness=Math.min(100,g.happiness+5);
    g.bond=Math.min(100,g.bond+1);g.cleanliness=Math.max(0,g.cleanliness-1);
  }else if(kind==='play'){
    if(g.bones<1||g.energy<12||(g.happiness>=100&&g.bond>=100))return false;
    g.bones--;g.happiness=Math.min(100,g.happiness+20);g.fullness=Math.max(0,g.fullness-4);
    g.energy-=12;g.cleanliness=Math.max(0,g.cleanliness-3);g.bond=Math.min(100,g.bond+3);
  }else if(kind==='wash'){
    const washCost=parentalDiscountedPrice(CARE_COSTS.wash);
    if(g.treats<washCost||g.cleanliness>=100)return false;
    g.treats-=washCost;g.cleanliness=Math.min(100,g.cleanliness+35);
    g.happiness=Math.min(100,g.happiness+4);g.bond=Math.min(100,g.bond+2);
  }else if(kind==='rest'){
    if(g.energy>=100)return false;
    g.energy=Math.min(100,g.energy+30);g.happiness=Math.min(100,g.happiness+3);
  }else if(kind==='cuddle'){
    if(g.happiness>=100&&g.bond>=100)return false;
    g.happiness=Math.min(100,g.happiness+8);g.bond=Math.min(100,g.bond+2);
  }
  g.careActions=cap(g.careActions+1);
  return true;
}
export function switchPuppy(g,id){
  if(!g.unlockedPuppies.includes(id)||(!ROSTER.some(p=>p.id===id)&&!/^v[12]_creator_[a-f0-9]{24}$/.test(id)))return false;
  g.careProfiles[g.puppyStyle]=Object.fromEntries(careFields.map(k=>[k,g[k]]));
  const profile=g.careProfiles[id]||freshProfile();
  for(const key of careFields)g[key]=profile[key];
  if(!g.puppyNames||typeof g.puppyNames!=='object')g.puppyNames={};
  g.puppyNames[g.puppyStyle]=g.puppyName;
  g.puppyStyle=id;g.puppyName=g.puppyNames[id]||(ROSTER.find(p=>p.id===id)?.name||'Puppy').split(' / ')[0];
  return true;
}
export function convertTreatsToChips(g,amount){
  if(!Number.isSafeInteger(amount)||amount<=0||amount%10!==0||g.treats<amount)return false;
  g.treats-=amount;g.casinoChips=cap(g.casinoChips+amount/10);return true;
}
export function casinoSpend(g,chips){
  if(!Number.isSafeInteger(chips)||chips<=0||g.casinoChips<chips)return false;
  g.casinoChips-=chips;return true;
}
export function casinoPayout(g,chips){g.casinoChips=cap(g.casinoChips+cap(chips));}
export const ticketShopCost=(rarity,purchased,discountPercent=0)=>{
  const base={COMMON:250,UNCOMMON:750,RARE:2500,EPIC:7500,LEGENDARY:25000}[rarity];
  if(!base)return null;
  const grown=Math.floor(base*Math.min(24,4+Math.max(0,Math.floor(purchased)))/4);
  const discounted=discountPercent>0?Math.max(1,Math.floor(grown*(100-Math.min(45,Math.floor(discountPercent)))/100)):grown;
  return parentalDiscountedPrice(discounted);
};
export function buyUpgradeTicket(g,rarity){
  const price=ticketShopCost(rarity,g.ticketShopPurchases[rarity]||0,5*treeRank(g,'BARGAIN_FINDER'));
  if(price===null||g.pupCoins<price||!Number.isSafeInteger(g.ticketInventory[rarity])||g.ticketInventory[rarity]>=MAX_TICKETS_PER_RARITY)return false;
  g.pupCoins-=price;g.ticketInventory[rarity]++;g.ticketShopPurchases[rarity]++;return true;
}
// Santa Hat is the free Christmas accessory: 0 Pup Coins, owned forever
// once claimed from the Shop.
export const accessoryPrices={Bandana:150,Bow:250,Crown:1000,'Santa Hat':0,'2027 Party Hat':0,'Star Glasses':0};
export function buyAccessory(g,name){
  if(name==='None')return true;
  if(!(name in accessoryPrices))return false;
  if(g.ownedAccessories.includes(name))return true;
  const price=parentalDiscountedPrice(accessoryPrices[name]);
  if(g.pupCoins<price)return false;
  g.pupCoins-=price;g.ownedAccessories.push(name);return true;
}
export function claimDailyReward(g,epochDay=Math.floor(Date.now()/86400000)){
  if(g.lastDailyClaimDay===epochDay)return false;
  const streak=g.lastDailyClaimDay===epochDay-1||(treeRank(g,'STREAK_SAVER')>=1&&g.lastDailyClaimDay===epochDay-2)?Math.min(365,g.dailyStreak+1):1;
  const reward=150+Math.min(MAX_REWARD_STREAK_DAYS,streak)*25+level(g)*10;
  withGain(g,reward);g.bones=cap(g.bones+2);g.pupCoins=cap(g.pupCoins+3);
  g.lastDailyClaimDay=epochDay;g.dailyStreak=streak;g.happiness=Math.min(100,g.happiness+8);g.bond=Math.min(100,g.bond+1);
  return true;
}
export function startPark(g,now=Date.now()){
  if(g.parkActive||g.energy<20)return false;
  g.parkActive=true;g.parkReadyAtMs=getParentalSettings().noWaiting?now:now+60000;g.energy-=20;return true;
}
export function claimPark(g,now=Date.now()){
  if(!g.parkActive||(!getParentalSettings().noWaiting&&now<g.parkReadyAtMs))return false;
  withGain(g,250+level(g)*50);
  g.happiness=Math.min(100,g.happiness+12);
  g.fullness=Math.max(0,g.fullness-5);g.cleanliness=Math.max(0,g.cleanliness-5);
  g.bond=Math.min(100,g.bond+3);g.parkActive=false;g.parkReadyAtMs=0;return true;
}
export function drawCard(){return 1+Math.floor(Math.random()*13);}
export function handValue(cards){
  let aces=0,score=0;
  for(const card of cards){if(card===1){aces++;score+=11;}else score+=Math.min(card,10);}
  while(score>21&&aces){score-=10;aces--;}return score;
}


export const prestigePointsAvailable=g=>g.lifetimeTreats<50000?0:Math.min(8,1+Math.floor((g.lifetimeTreats-50000)/100000));
export const skillCost=(g,skill)=>1+Math.floor((g.prestigeSkills[skill]||0)/2);
export function prestige(g,epochDay=localEpochDay(new Date())){
  const points=prestigePointsAvailable(g);
  if(points<=0)return false;
  g.treats=0;g.lifetimeTreats=0;g.bones=0;g.clickPower=1;g.activeBonus=0;g.autoPerSecond=0;
  g.legitimateTaps=0;g.upgrades=Object.fromEntries(UPGRADES.map(u=>[u.id,0]));
  g.totalShopPurchases=0;g.ticketInventory=Object.fromEntries(RARITIES.map(r=>[r,0]));
  g.lastTicketDrop=null;
  for(const field of ['happiness','fullness','energy','cleanliness'])g[field]=100;
  g.careProfiles[g.puppyStyle]={happiness:100,fullness:100,energy:100,cleanliness:100,bond:g.bond};
  g.careActions=0;g.totalTaps=0;g.combo=0;g.bestCombo=0;g.lastTapMs=0;
  g.parkActive=false;g.parkReadyAtMs=0;g.lastDailyClaimDay=null;g.dailyStreak=0;g.cooldownUntilMs=0;
  g.dailyTapStart=0;g.dailyCareStart=0;g.dailyShopStart=0;g.claimedDailyTasks=[];
  // Kotlin prestige starts a clean daily baseline for LocalDate.now().
  g.dailyDay=epochDay;
  g.prestigeCount=cap(g.prestigeCount+1);g.skillPoints=cap(g.skillPoints+points);
  g.totalPrestigePointsEarned=cap(g.totalPrestigePointsEarned+points);
  // Pup Coins, Casino Chips, accessories, unlocked puppies and permanent skills survive.
  return true;
}
export function buyPrestigeSkill(g,skill){
  if(!PRESTIGE_SKILLS.includes(skill))return false;
  const current=g.prestigeSkills[skill]||0,price=skillCost(g,skill);
  if(current>=5||g.skillPoints<price)return false;
  g.skillPoints-=price;g.prestigeSkills[skill]=current+1;
  return true;
}
// Unified tree purchase for prestige-branch nodes. Roots delegate to
// buyPrestigeSkill so the legacy path is byte-identical; follow-ons and
// capstones additionally enforce their tree prerequisites.
export function buySkillNode(g,id){
  const node=prestigeNode(id);
  if(!node)return false;
  if(node.store==='prestigeSkills')return buyPrestigeSkill(g,id);
  const rank=skillNodeRank(g,id),price=skillNodeCost(g,id);
  if(price===null||!skillNodeUnlocked(g,id)||g.skillPoints<price)return false;
  g.skillPoints-=price;
  if(!g.skillTree||typeof g.skillTree!=='object'||Array.isArray(g.skillTree))g.skillTree={};
  g.skillTree[id]=rank+1;
  if(id==='TREAT_MACHINE')g.activeBonus=deriveActiveBonus(g);
  return true;
}
const cumulativeNodeCost=rank=>{let total=0;for(let i=0;i<rank;i++)total+=1+Math.floor(i/2);return total;};
export const prestigeTreePointsSpent=g=>PRESTIGE_TREE_NODES.reduce((sum,n)=>sum+(n.capstone?3*skillNodeRank(g,n.id):cumulativeNodeCost(skillNodeRank(g,n.id))),0);
// Respec: refund every skill point spent in the prestige branch (roots,
// follow-ons, capstones) and reset those nodes. Upgrade nodes are bought
// with treats and are never touched. Requires at least one prestige.
export function respecPrestigeTree(g){
  if(cap(g.prestigeCount,0)<1)return false;
  const refund=prestigeTreePointsSpent(g);
  g.prestigeSkills=Object.fromEntries(PRESTIGE_SKILLS.map(s=>[s,0]));
  g.skillTree=Object.fromEntries(PRESTIGE_TREE_NODES.filter(n=>n.store==='tree').map(n=>[n.id,0]));
  g.skillPoints=cap(g.skillPoints+refund);
  g.clickPower=deriveClickPower(g);
  g.activeBonus=deriveActiveBonus(g);
  return true;
}
