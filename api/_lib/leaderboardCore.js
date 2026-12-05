// Minimal server-owned public projection. Never serialize a raw cloud save.
export const LEADERBOARD_METRICS=Object.freeze(["treats","xp","puppies"]);
// The game's own wallet economy is designed for multi-Qa balances (see
// v6WalletFormat in the game engine, which formats 9000T-class balances as
// legitimate): a 1e15 cap silently dropped real players from the table.
// The safe-integer + non-negative checks remain the corruption guard.
const MAX_TREATS=Number.MAX_SAFE_INTEGER;
export function scoreFromVerifiedSave(save,metric){
 if(!LEADERBOARD_METRICS.includes(metric))return null;
 if(!save||typeof save!=="object"||save.save_schema==null||!Number.isInteger(Number(save.revision))||Number(save.revision)<0)return null;
 const values=save.save_data?.stores?.puppy_clicker_save?.values;
 if(!values||typeof values!=="object"||Array.isArray(values))return null;
 if(metric==="puppies"){
  const ids=values.unlocked_puppies;
  if(!Array.isArray(ids)||ids.length>500||ids.some(id=>typeof id!=="string"||id.length>100))return null;
  return new Set(ids).size;
 }
 const raw=metric==="xp"?values.player_xp_v1:values.lifetime_treats;
 if(typeof raw!=="number"||!Number.isSafeInteger(raw)||raw<0||raw>(metric==="xp"?250000:MAX_TREATS))return null;
 return raw;
}
// Parental Settings economy advantages (Easy Mode for Kids, a treats
// multiplier above 1x, or any price discount) are not comparable with
// normal play: accounts carrying one are never ranked or listed on any
// leaderboard. They can still view the board; their self row simply
// comes back null, like any non-ranked player.
export function isLeaderboardExcludedByParental(parentalSettings){
 if(!parentalSettings||typeof parentalSettings!=="object"||Array.isArray(parentalSettings))return false;
 if(parentalSettings.easyMode===true)return true;
 const multiplier=parentalSettings.earningsMultiplier;
 if(typeof multiplier==="number"&&Number.isFinite(multiplier)&&multiplier>1)return true;
 const discount=parentalSettings.priceDiscountPercent;
 if(typeof discount==="number"&&Number.isFinite(discount)&&discount>0)return true;
 return false;
}
export function rankEligible(rows){
 const sorted=[...rows].sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key));
 let last=null,lastRank=0;
 return sorted.map((row,i)=>{
  if(last!==row.score){last=row.score;lastRank=i+1;}
  return {rank:lastRank,username:row.username,displayName:row.displayName,score:row.score,internalKey:row.key};
 });
}
export function publicLeaderboard(rows,selfKey,limit=100){
 const ranked=rankEligible(rows);
 const publicRow=({rank,username,displayName,score})=>({rank,username,displayName,score});
 return {top:ranked.slice(0,limit).map(publicRow),
  self:ranked.find(row=>row.internalKey===selfKey)?publicRow(ranked.find(row=>row.internalKey===selfKey)):null,
  total:ranked.length};
}

export function publicUnifiedLeaderboard(rows,selfKey,metric="treats",limit=100){
 if(!LEADERBOARD_METRICS.includes(metric))throw Error("INVALID_METRIC");
 const eligible=rows.filter(row=>Number.isSafeInteger(row.scores?.[metric]));
 const ranked=rankEligible(eligible.map(row=>({...row,score:row.scores[metric]})));
 const byKey=new Map(eligible.map(row=>[row.key,row]));
 const project=({rank,username,displayName,internalKey})=>({rank,username,displayName,
  scores:Object.fromEntries(LEADERBOARD_METRICS.map(key=>[key,byKey.get(internalKey).scores[key]??null]))});
 return {top:ranked.slice(0,limit).map(project),self:ranked.find(row=>row.internalKey===selfKey)?project(ranked.find(row=>row.internalKey===selfKey)):null,total:ranked.length};
}
