// Presentation helpers for Rewards HQ v2 (render E, all-folded cards).
// Pure functions only — counts and summaries always come from the real
// rewards-overview payload, never invented.

export const REWARD_CARDS=["waiting","claimed","codes"];
export const REWARDS_FOLD_KEY="pup-rewards-hq-fold-v1";
export const CLAIMED_PAGE_SIZE=7;

// All three cards start folded. A stored value only ever opens a card the
// player opened themselves; anything unreadable falls back to all-folded.
export function defaultFoldState(){
 return {waiting:false,claimed:false,codes:false};
}
export function parseFoldState(raw){
 const state=defaultFoldState();
 if(!raw)return state;
 try{
  const parsed=typeof raw==="string"?JSON.parse(raw):raw;
  if(!parsed||typeof parsed!=="object")return state;
  for(const card of REWARD_CARDS)if(typeof parsed[card]==="boolean")state[card]=parsed[card];
  return state;
 }catch{
  return state;
 }
}
export function readFoldState(storage){
 try{
  return parseFoldState(storage?.getItem(REWARDS_FOLD_KEY));
 }catch{
  return defaultFoldState();
 }
}
export function writeFoldState(storage,state){
 try{
  storage?.setItem(REWARDS_FOLD_KEY,JSON.stringify(parseFoldState(state)));
 }catch{
  // Private browsing / quota: folding still works for this visit.
 }
}

// Reward-type icon inference from the label the server already sends.
export function rewardIcon(label){
 const text=String(label||"").toLowerCase();
 if(/ticket/.test(text))return {icon:"fa-ticket",tone:"ticket"};
 if(/casino|chip/.test(text))return {icon:"fa-coins",tone:"chips"};
 if(/pup coin|coin/.test(text))return {icon:"fa-circle-dollar-to-slot",tone:"coins"};
 if(/treat/.test(text))return {icon:"fa-bone",tone:"treats"};
 if(/bone/.test(text))return {icon:"fa-bone",tone:"bones"};
 if(/hat|glasses|accessor|collar|bow|scarf|bandana/.test(text))return {icon:"fa-hat-wizard",tone:"accessory"};
 if(/puppy|pup\b|dog/.test(text))return {icon:"fa-dog",tone:"puppy"};
 return {icon:"fa-gift",tone:"gift"};
}

export function waitingHero(count){
 if(count>0)return {
  count,
  title:count===1?"reward waiting to claim":"rewards waiting to claim",
  detail:"Claimed in the game, straight to your collection and balances.",
 };
 return {
  count:0,
  title:"No rewards waiting right now",
  detail:"Redeem a Puppy Code or open an Advent door to earn a reward — pending claims wait here until you claim them in the game.",
 };
}

const sourceText=(item,labels)=>labels?.[item?.source]||item?.source||"";
export function waitingSummary(pending,labels){
 if(!pending?.length)return "Nothing waiting right now";
 const first=pending[0];
 const source=sourceText(first,labels);
 return pending.length===1
  ? `${first.label}${source?` · ${source}`:""}`
  : `${pending.length} rewards · latest ${first.label}${source?` · ${source}`:""}`;
}
export function claimedSummary(claimed,labels,when){
 if(!claimed?.length)return "Nothing claimed yet";
 const latest=claimed[0];
 const source=sourceText(latest,labels);
 const date=when?when(latest.claimedAt):"";
 return `Latest: ${latest.label}${source?` · ${source}`:""}${date?` · ${date}`:""}`;
}
export function codesSummary(redemptions,when){
 if(!redemptions?.length)return "No codes redeemed yet";
 const latest=redemptions[0];
 const date=when?when(latest.redeemedAt):"";
 return `Latest: ${latest.message}${date?` · ${date}`:""}`;
}

// History shows the first page until "Show all" — but a filter always
// shows every match so nothing matching stays hidden behind the fold.
export function visibleClaimed(claimed,{showAll=false,filtering=false}={}){
 if(showAll||filtering)return claimed;
 return claimed.slice(0,CLAIMED_PAGE_SIZE);
}
export function showAllLabel(total){
 return `Show all ${total} claimed rewards`;
}
