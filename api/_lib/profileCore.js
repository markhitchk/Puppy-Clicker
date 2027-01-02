// Pure Paw ID public-profile logic for Puppy Clicker. No DB imports so it
// can be unit-tested directly. The handler in api/gifts.js (svc=profile)
// supplies authoritative rows; nothing here trusts client-submitted stats.
export const PROFILE_SITE="puppy";
export const BANNERS=Object.freeze(["classic","dex","stars","treats"]);
export const THEMES=Object.freeze(["cyan","pink","gold","purple"]);
export const USERNAME_PATTERN=/^[A-Za-z0-9_.-]{1,40}$/;
export const validUsername=value=>typeof value==="string"&&USERNAME_PATTERN.test(value);
// Escape LIKE wildcards so an ilike lookup stays an exact match.
export const escapeIlike=value=>String(value).replace(/[%_\\]/g,"\\$&");

export class ProfileError extends Error{
 constructor(status,code){super(code);this.status=status;this.code=code;}
}

export const DEFAULT_PROFILE=Object.freeze({
 bio:"",banner:"classic",theme:"cyan",featured_pet_id:null,
 featured_achievements:[],
 privacy_profile:true,privacy_stats:true,privacy_collection:true,
 privacy_achievements:true,privacy_activity:false,privacy_online:false
});
export function normalizeProfileRow(row){
 const r=row&&typeof row==="object"?row:{};
 return {
  bio:typeof r.bio==="string"?r.bio.slice(0,280):"",
  banner:BANNERS.includes(r.banner)?r.banner:"classic",
  theme:THEMES.includes(r.theme)?r.theme:"cyan",
  featured_pet_id:typeof r.featured_pet_id==="string"?r.featured_pet_id:null,
  featured_achievements:Array.isArray(r.featured_achievements)
   ?r.featured_achievements.filter(id=>typeof id==="string").slice(0,3):[],
  privacy_profile:r.privacy_profile!==false,
  privacy_stats:r.privacy_stats!==false,
  privacy_collection:r.privacy_collection!==false,
  privacy_achievements:r.privacy_achievements!==false,
  privacy_activity:r.privacy_activity===true,
  privacy_online:r.privacy_online===true
 };
}
export const privacyOf=row=>({
 profile:row.privacy_profile,stats:row.privacy_stats,
 collection:row.privacy_collection,achievements:row.privacy_achievements,
 activity:row.privacy_activity,online:row.privacy_online
});

// Bio: plain text only. Control characters are stripped; links and HTML
// angle brackets are rejected so profiles cannot carry spam or markup.
const BIO_LINK=/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|gg|io|xyz|app|site|link|me|co|tv|dev)\b)/i;
export function validateBio(value){
 if(value==null)return "";
 if(typeof value!=="string")throw new ProfileError(400,"BIO_INVALID");
 const bio=value.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim();
 if(bio.length>280)throw new ProfileError(400,"BIO_TOO_LONG");
 if(/[<>]/.test(bio))throw new ProfileError(400,"BIO_INVALID");
 if(BIO_LINK.test(bio))throw new ProfileError(400,"BIO_LINKS_NOT_ALLOWED");
 return bio;
}

const safeCount=(value,cap=Number.MAX_SAFE_INTEGER)=>
 Number.isSafeInteger(value)&&value>=0?Math.min(value,cap):0;
export const xpLevel=xp=>Math.min(100,1+Math.floor(Math.sqrt(safeCount(xp,250000)/25)));

// Owned = (save unlocks ∩ published catalog) ∪ (bound-copy ids ∩ catalog).
// This reconciles the profile count with PupDex/inventory: bound copies
// granted outside the save still count, unpublished ids never do.
export function ownedPetIds(unlocked,boundIds,catalogIds){
 const catalog=new Set(catalogIds);
 const owned=new Set();
 for(const id of Array.isArray(unlocked)?unlocked:[])
  if(typeof id==="string"&&catalog.has(id))owned.add(id);
 for(const id of Array.isArray(boundIds)?boundIds:[])
  if(typeof id==="string"&&catalog.has(id))owned.add(id);
 return owned;
}

export function extractStats(values,ownedCount,total){
 const v=values&&typeof values==="object"?values:{};
 const playerXp=safeCount(v.player_xp_v1,250000);
 return {
  lifetimeTreats:safeCount(v.lifetime_treats),
  playerXp,level:xpLevel(playerXp),
  prestige:safeCount(v.prestige_count_v6),
  totalTaps:safeCount(v.total_taps),
  petsOwned:ownedCount,petsTotal:total
 };
}

// Mirrors private/src/game/src/engine/progression.js ACHIEVEMENTS (ids,
// titles, emoji, descriptions, targets). Progress reads authoritative save
// value keys; a few achievements have no plain save counter (skill tree,
// click power, casino serial) and rely on achievement_rewarded_v1.
const num=(v,key)=>safeCount(v?.[key]);
const ACH_DEFS=[
 ["first_treat","First Treat","🐾",1,"Earn your first lifetime Treat.",v=>num(v,"lifetime_treats")],
 ["snack_stash","Snack Stash","🍪",100,"Earn 100 lifetime Treats.",v=>num(v,"lifetime_treats")],
 ["puppy_pro","Puppy Pro","🏆",1000,"Earn 1,000 lifetime Treats.",v=>num(v,"lifetime_treats")],
 ["combo_hero","Combo Hero","🔥",20,"Reach a 20 tap combo.",v=>num(v,"best_combo")],
 ["ticket_hunter","Ticket Hunter","🎟️",1,"Find your first Upgrade Ticket.",v=>num(v,"total_tickets_found")],
 ["big_taps","Big Taps","💪",25,"Reach 25 Treats per tap.",()=>0],
 ["auto_pup","Bone Collector","🦴",50,"Collect 50 Bones through active play.",v=>num(v,"bones_v7")],
 ["happy_home","Happy Home","💖",90,"Keep all four care meters at 90 or higher.",
  v=>Math.min(num(v,"happiness"),num(v,"fullness"),num(v,"energy"),num(v,"cleanliness_v5"))],
 ["level_ten","Best Friend","💜",10,"Reach player level 10.",v=>xpLevel(v?.player_xp_v1)],
 ["treat_hoard","Treat Hoard","🧺",10000,"Earn 10,000 lifetime Treats.",v=>num(v,"lifetime_treats")],
 ["treat_tycoon","Treat Tycoon","💰",100000,"Earn 100,000 lifetime Treats.",v=>num(v,"lifetime_treats")],
 ["treat_millionaire","Treat Millionaire","👑",1000000,"Earn 1,000,000 lifetime Treats.",v=>num(v,"lifetime_treats")],
 ["treat_billionaire","Treat Billionaire","💎",1000000000,"Earn 1,000,000,000 lifetime Treats.",v=>num(v,"lifetime_treats")],
 ["treat_trillionaire","Treat Trillionaire","🚀",1000000000000,"Earn 1,000,000,000,000 lifetime Treats.",v=>num(v,"lifetime_treats")],
 ["treat_legend","Treat Legend","🌌",1000000000000000,"Earn 1,000,000,000,000,000 lifetime Treats.",v=>num(v,"lifetime_treats")],
 ["busy_paws","Busy Paws","👆",1000,"Tap 1,000 times.",v=>num(v,"total_taps")],
 ["tap_storm","Tap Storm","⚡",10000,"Tap 10,000 times.",v=>num(v,"total_taps")],
 ["relentless_taps","Relentless","🔁",100000,"Tap 100,000 times.",v=>num(v,"total_taps")],
 ["combo_master","Combo Master","💥",50,"Reach a 50 tap combo.",v=>num(v,"best_combo")],
 ["combo_legend","Combo Legend","☄️",100,"Reach a 100 tap combo.",v=>num(v,"best_combo")],
 ["level_twentyfive","Loyal Companion","💙",25,"Reach player level 25.",v=>xpLevel(v?.player_xp_v1)],
 ["level_fifty","Legendary Friend","🌈",50,"Reach player level 50.",v=>xpLevel(v?.player_xp_v1)],
 ["level_hundred","Max Level Legend","⭐",100,"Reach player level 100.",v=>xpLevel(v?.player_xp_v1)],
 ["care_helper","Care Helper","🧼",25,"Take 25 care actions.",v=>num(v,"care_actions_v5")],
 ["care_pro","Care Pro","🛁",100,"Take 100 care actions.",v=>num(v,"care_actions_v5")],
 ["care_legend","Care Legend","🩷",500,"Take 500 care actions.",v=>num(v,"care_actions_v5")],
 ["inseparable","Inseparable","💞",100,"Reach a bond of 100 with your puppy.",v=>num(v,"bond_v5")],
 ["streak_week","Week Streak","📅",7,"Reach a 7 day reward streak.",v=>num(v,"daily_streak_v5")],
 ["streak_month","Month Streak","🗓️",30,"Reach a 30 day reward streak.",v=>num(v,"daily_streak_v5")],
 ["first_prestige","New Beginning","🔄",1,"Prestige for the first time.",v=>num(v,"prestige_count_v6")],
 ["prestige_five","Prestige Pro","🎖️",5,"Prestige 5 times.",v=>num(v,"prestige_count_v6")],
 ["prestige_twentyfive","Prestige Legend","🏵️",25,"Prestige 25 times.",v=>num(v,"prestige_count_v6")],
 ["tree_first_steps","First Steps","🌱",1,"Buy your first skill tree node.",()=>0],
 ["tree_invested","Invested","📈",10,"Spend 10 skill points in the skill tree.",()=>0],
 ["tree_deep_roots","Deep Roots","🌳",40,"Spend 40 skill points in the skill tree.",()=>0],
 ["tree_branch_master","Branch Master","🌟",1,"Complete a skill tree capstone.",()=>0],
 ["puppies_ten","Puppy Collector","🐶",10,"Unlock 10 puppies.",(v,owned)=>owned],
 ["puppies_twentyfive","Puppy Squad","🐕",25,"Unlock 25 puppies.",(v,owned)=>owned],
 ["puppies_fifty","Half the Pack","🦮",50,"Unlock 50 puppies.",(v,owned)=>owned],
 ["puppies_seventyfive","Pack Master","🐺",75,"Unlock 75 puppies.",(v,owned)=>owned],
 ["puppies_hundred","Puppy Completionist","🏅",100,"Unlock 100 puppies.",(v,owned)=>owned],
 ["gacha_ten","Capsule Fan","💊",10,"Pull the Puppy Gacha 10 times.",v=>num(v,"beta_gacha_pulls_v1")],
 ["gacha_hundred","Capsule Collector","🎁",100,"Pull the Puppy Gacha 100 times.",v=>num(v,"beta_gacha_pulls_v1")],
 ["gacha_250","Capsule Legend","💠",250,"Pull the Puppy Gacha 250 times.",v=>num(v,"beta_gacha_pulls_v1")],
 ["casino_ten","Casino Pup","🎲",10,"Play 10 Puppy Casino rounds.",()=>0],
 ["casino_hundred","High Roller","🎰",100,"Play 100 Puppy Casino rounds.",()=>0],
 ["casino_250","Casino Legend","🃏",250,"Play 250 Puppy Casino rounds.",()=>0],
 ["tickets_ten","Ticket Collector","🎫",10,"Find 10 Upgrade Tickets.",v=>num(v,"total_tickets_found")],
 ["tickets_hundred","Ticket Baron","🎟️",100,"Find 100 Upgrade Tickets.",v=>num(v,"total_tickets_found")],
 ["tickets_250","Ticket Legend","✨",250,"Find 250 Upgrade Tickets.",v=>num(v,"total_tickets_found")]
];
export const ACHIEVEMENT_DEFS=Object.freeze(ACH_DEFS.map(
 ([id,title,emoji,target,description])=>({id,title,emoji,target,description})));

export function deriveAchievements(values,ownedCount){
 const v=values&&typeof values==="object"?values:{};
 const rewarded=new Set(Array.isArray(v.achievement_rewarded_v1)
  ?v.achievement_rewarded_v1.filter(id=>typeof id==="string"):[]);
 const unlocked=[];
 for(const [id,title,emoji,target,description,progress] of ACH_DEFS){
  let value=0;
  try{value=safeCount(progress(v,ownedCount));}catch{value=0;}
  if(value>=target||rewarded.has(id))
   unlocked.push({id,title,emoji,description,target});
 }
 return unlocked;
}
export function featuredAchievementIds(stored,unlocked){
 const ids=new Set(unlocked.map(a=>a.id));
 const picked=(Array.isArray(stored)?stored:[]).filter(id=>ids.has(id)).slice(0,3);
 if(picked.length)return picked;
 return [...unlocked].sort((a,b)=>b.target-a.target).slice(0,3).map(a=>a.id);
}

// Derived milestones only — never auth/activity-log entries or timestamps.
export function activityMilestones(stats,unlockedCount){
 const items=[];
 if(stats.petsTotal>0&&stats.petsOwned>=stats.petsTotal)
  items.push({id:"dex_complete",title:"PupDex complete",
   detail:`Collected all ${stats.petsTotal} puppies.`});
 else if(stats.petsOwned>0)
  items.push({id:"pets_owned",title:"Growing pack",
   detail:`${stats.petsOwned} of ${stats.petsTotal} puppies collected.`});
 if(stats.level>=100)items.push({id:"level_100",title:"Max level",detail:"Reached player level 100."});
 else if(stats.level>=50)items.push({id:"level_50",title:"Level 50+",detail:`Reached player level ${stats.level}.`});
 else if(stats.level>=10)items.push({id:"level_10",title:"Level 10+",detail:`Reached player level ${stats.level}.`});
 if(stats.prestige>=1)items.push({id:"prestige",title:"Prestige",
  detail:`Prestiged ${stats.prestige} time${stats.prestige===1?"":"s"}.`});
 if(unlockedCount>0)items.push({id:"achievements",title:"Achievements",
  detail:`${unlockedCount} achievement${unlockedCount===1?"":"s"} unlocked.`});
 return items;
}

// Build the public projection. Private sections are omitted entirely.
// Returns null when the profile must read as unavailable.
export function buildPublicProfile({account,row,values,catalog,boundIds,avatarUrl,online}){
 const profile=normalizeProfileRow(row);
 if(!profile.privacy_profile)return null;
 const catalogRows=Array.isArray(catalog)?catalog:[];
 const catalogIds=catalogRows.map(r=>r.puppy_id).filter(id=>typeof id==="string");
 const rarity=new Map(catalogRows.map(r=>[r.puppy_id,r.rarity||null]));
 const v=values&&typeof values==="object"?values:{};
 const owned=ownedPetIds(v.unlocked_puppies,boundIds,catalogIds);
 const stats=extractStats(v,owned.size,catalogIds.length);
 const favorites=(Array.isArray(v.favorite_puppies)?v.favorite_puppies:[])
  .filter(id=>owned.has(id)).slice(0,8)
  .map(id=>({id,rarity:rarity.get(id)||null}));
 const activeId=typeof v.puppy_style==="string"?v.puppy_style:null;
 const featuredId=profile.featured_pet_id&&owned.has(profile.featured_pet_id)
  ?profile.featured_pet_id
  :activeId&&owned.has(activeId)?activeId
  :favorites[0]?.id||null;
 const unlocked=deriveAchievements(v,owned.size);
 const out={
  site:PROFILE_SITE,
  username:account.username,
  displayName:account.display_name||account.username,
  avatarUrl:avatarUrl||null,
  createdAt:account.created_at||null,
  bio:profile.bio,banner:profile.banner,theme:profile.theme
 };
 if(profile.privacy_online)out.online=online===true;
 if(profile.privacy_stats)out.stats=stats;
 if(profile.privacy_collection)out.collection={
  owned:owned.size,total:catalogIds.length,favorites,
  featured:featuredId?{id:featuredId,rarity:rarity.get(featuredId)||null,
   name:typeof v.puppy_name==="string"&&featuredId===activeId?v.puppy_name:null}:null
 };
 if(profile.privacy_achievements)out.achievements={
  unlocked:unlocked.map(({id,title,emoji,description})=>({id,title,emoji,description})),
  total:ACHIEVEMENT_DEFS.length,
  featured:featuredAchievementIds(profile.featured_achievements,unlocked)
 };
 if(profile.privacy_activity)out.activity=activityMilestones(stats,unlocked.length);
 return out;
}

// Validate an owner update against authoritative owned/unlocked sets.
// Site is fixed server-side and never read from the body.
export function validateProfileUpdate(body,{ownedIds,unlockedIds}){
 const b=body&&typeof body==="object"?body:{};
 const bio=validateBio(b.bio);
 if(!BANNERS.includes(b.banner))throw new ProfileError(400,"BANNER_INVALID");
 if(!THEMES.includes(b.theme))throw new ProfileError(400,"THEME_INVALID");
 let featuredPetId=null;
 if(b.featuredPetId!=null){
  if(typeof b.featuredPetId!=="string"||!ownedIds.has(b.featuredPetId))
   throw new ProfileError(400,"FEATURED_PET_NOT_OWNED");
  featuredPetId=b.featuredPetId;
 }
 const featured=b.featuredAchievements;
 if(!Array.isArray(featured)||featured.length>3||
    featured.some(id=>typeof id!=="string")||
    new Set(featured).size!==featured.length||
    featured.some(id=>!unlockedIds.has(id)))
  throw new ProfileError(400,"FEATURED_ACHIEVEMENTS_INVALID");
 const p=b.privacy&&typeof b.privacy==="object"?b.privacy:{};
 const privacy={};
 for(const key of ["profile","stats","collection","achievements","activity","online"]){
  if(typeof p[key]!=="boolean")throw new ProfileError(400,"PRIVACY_INVALID");
  privacy["privacy_"+key]=p[key];
 }
 return {bio,banner:b.banner,theme:b.theme,featured_pet_id:featuredPetId,
  featured_achievements:featured,...privacy};
}
