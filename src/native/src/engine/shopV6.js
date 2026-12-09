import {MAX_UPGRADES_PER_ITEM} from "./balancedProgression.js";
// Part 3: Kotlin V6Shop/PuppyPupCoinShop/V6PrestigeCenter presentation
// and guest-only transaction guards. Source: PuppyClickerV6Activity.kt,
// PuppyMainScreensRevamp.kt, PuppyEconomyV7.kt, PuppyClickerV6ViewModel.kt.
import {MAX_TICKETS_PER_RARITY,UPGRADES,RARITIES,UPGRADE_PREREQUISITES,SKILL_TREE,PRESTIGE_TREE_NODES,accessoryPrices,cost,boneCost,ticketCost,ticketShopCost,prestigePointsAvailable,skillCost,skillNodeCost,skillNodeRank,skillNodeUnlocked} from './game.js';
import {parentalDiscountedPrice} from './parentalSettings.js';

export const TICKET_RARITY_PRESENTATION=Object.freeze({
 COMMON:{emoji:'🎟️',name:'Common'},
 UNCOMMON:{emoji:'🟢',name:'Uncommon'},
 RARE:{emoji:'🔵',name:'Rare'},
 EPIC:{emoji:'🟣',name:'Epic'},
 LEGENDARY:{emoji:'🟡',name:'Legendary'}
});
export const PRESTIGE_SKILL_PRESENTATION=Object.freeze({
 TAP_TRAINING:{emoji:'👆',title:'Tap Training',description:'Each CLICK upgrade bought in the Shop gains +1 extra tap power per skill level.'},
 AUTO_TRAINING:{emoji:'⚡',title:'Active Training',description:'Each ACTIVE upgrade bought in the Shop gains +1 extra Treat in the 10-tap active bonus per skill level.'},
 SMART_SHOPPER:{emoji:'🛍️',title:'Smart Shopper',description:'Shop treat prices are 5% cheaper per skill level.'},
 TICKET_SENSE:{emoji:'🎟️',title:'Ticket Sense',description:'At levels 2 and 4, matching-ticket upgrade requirements drop by 1 (minimum 1).'},
 COMBO_KEEPER:{emoji:'🔥',title:'Combo Keeper',description:'Your tap combo survives a longer pause between taps (+0.2s per level).'},
 CRIT:{emoji:'💥',title:'Critical Taps',description:'Taps can crit for 5x treats (+3% chance per level).'},
 GOLDEN_PAW:{emoji:'🐾',title:'Golden Paw',description:'Capstone: crits hit for 10x treats and crit chance rises by 3%.'},
 NAP_TIME:{emoji:'😴',title:'Nap Time',description:'Earn treats while away from your active bonus, up to 8 hours per level-scaled rate.'},
 TREAT_MACHINE:{emoji:'🤖',title:'Treat Machine',description:'Your active bonus grows by 10% per level.'},
 PACK_LEADER:{emoji:'🐺',title:'Pack Leader',description:'Capstone: at a 25+ combo, your 10-tap active bonus is doubled.'},
 BULK_BUYER:{emoji:'🧺',title:'Bulk Buyer',description:'Upgrade treat prices drop a further 3% per level.'},
 BARGAIN_FINDER:{emoji:'🔎',title:'Bargain Finder',description:'Pup Coin ticket prices drop 5% per level.'},
 BARGAIN_HOUND:{emoji:'🐶',title:'Bargain Hound',description:'Capstone: upgrade treat prices drop a further 10%.'},
 LUCKY_NOSE:{emoji:'👃',title:'Lucky Nose',description:'Tickets drop from taps more often.'},
 RARITY_SENSE:{emoji:'🌟',title:'Rarity Sense',description:'Ticket drops roll for better rarities.'},
 STREAK_SAVER:{emoji:'🛟',title:'Streak Saver',description:'Capstone: your daily streak survives one missed day.'}
});

export const upgradesForShopTab=tab=>{
 if(tab==='upgrades')return UPGRADES.filter(u=>!u.rarity);
 if(tab==='tickets')return UPGRADES.filter(u=>Boolean(u.rarity));
 return [];
};
export function upgradeOffer(g,upgradeId){
 const u=UPGRADES.find(x=>x.id===upgradeId);
 if(!u)return null;
 const treats=cost(g,u),bones=boneCost(u),tickets=ticketCost(g,u),owned=g.upgrades[u.id]||0;
 const inStock=!u.rarity||(g.ticketInventory[u.rarity]||0)>=tickets;
 const skill=g.prestigeSkills?.[u.effect==='CLICK'?'TAP_TRAINING':'AUTO_TRAINING']||0;
 const prereq=UPGRADE_PREREQUISITES[u.id];
 const locked=Boolean(prereq)&&owned<1&&(g.upgrades[prereq]||0)<1;
 return {upgrade:u,owned,treats,bones,tickets,skill,actualAmount:u.amount+skill,prereq:prereq||null,locked,
  canBuy:!locked&&inStock&&g.treats>=treats&&g.bones>=bones&&owned<MAX_UPGRADES_PER_ITEM};
}
export function ticketShopOffer(g,rarity){
 if(!RARITIES.includes(rarity))return null;
 const owned=g.ticketInventory[rarity]||0;
 const price=ticketShopCost(rarity,g.ticketShopPurchases[rarity]||0,5*skillNodeRank(g,'BARGAIN_FINDER'));
 return {rarity,owned,price,canBuy:owned<MAX_TICKETS_PER_RARITY&&g.pupCoins>=price};
}
export function accessoryOffer(g,name){
 if(name==='None')return {name,owned:true,equipped:g.accessory==='None',price:null,canBuy:g.accessory!=='None'};
 const price=accessoryPrices[name]===undefined?undefined:parentalDiscountedPrice(accessoryPrices[name]);
 if(price===undefined)return null;
 const owned=g.ownedAccessories.includes(name);
 return {name,price,owned,equipped:g.accessory===name,canBuy:(owned||g.pupCoins>=price)&&g.accessory!==name};
}
export function prestigeOffer(g,activeCasinoRound=false){
 const points=prestigePointsAvailable(g);
 return {points,remaining:Math.max(0,50000-g.lifetimeTreats),canPrestige:points>0&&!activeCasinoRound,
  progress:Math.min(100,Math.max(0,g.lifetimeTreats/50000*100))};
}
export const canBuySkill=(g,skill)=>{
 const level=g.prestigeSkills[skill]||0;
 return Object.hasOwn(PRESTIGE_SKILL_PRESENTATION,skill)&&level<5&&g.skillPoints>=skillCost(g,skill);
};
export const canBuySkillNode=(g,nodeId)=>{
 const price=skillNodeCost(g,nodeId);
 return price!==null&&skillNodeUnlocked(g,nodeId)&&g.skillPoints>=price;
};

// Skill tree presentation (Stage 2): branch groupings for the Shop and
// Prestige screens. Chains are ordered by prerequisite depth so each branch
// renders root-first as a vertical chain.
export const UPGRADE_BRANCH_PRESENTATION=Object.freeze({
 click:{emoji:'🍪',title:'Tap upgrades'},
 auto:{emoji:'⚡',title:'Auto upgrades'},
 tickets:{emoji:'🎟️',title:'Ticket upgrades'}
});
export const PRESTIGE_BRANCH_PRESENTATION=Object.freeze({
 tap:{emoji:'👆',title:'Tap branch'},
 auto:{emoji:'⚡',title:'Auto branch'},
 shop:{emoji:'🛍️',title:'Shop branch'},
 ticket:{emoji:'🎟️',title:'Ticket branch'}
});
const chainDepth=(node,byId)=>{
 let depth=0,seen=new Set([node.id]),current=node;
 while(current.prereq){
  const need=Object.keys(current.prereq)[0];
  if(seen.has(need))break;
  seen.add(need);depth++;
  current=byId.get(need);
  if(!current)break;
 }
 return depth;
};
export function upgradeBranchesForShopTab(tab){
 if(tab!=='upgrades'&&tab!=='tickets')return [];
 const tree=SKILL_TREE.filter(n=>n.kind==='upgrade');
 const byId=new Map(tree.map(n=>[n.id,n]));
 const inTab=u=>tab==='upgrades'?!u.rarity:Boolean(u.rarity);
 return ['click','auto','tickets'].map(branch=>{
  const nodes=tree.filter(n=>n.branch===branch)
   .sort((a,b)=>chainDepth(a,byId)-chainDepth(b,byId))
   .map(n=>UPGRADES.find(u=>u.id===n.id))
   .filter(u=>u&&inTab(u));
  return {branch,...UPGRADE_BRANCH_PRESENTATION[branch],upgrades:nodes};
 }).filter(group=>group.upgrades.length>0);
}
export function prestigeBranches(){
 const byId=new Map(PRESTIGE_TREE_NODES.map(n=>[n.id,n]));
 return ['tap','auto','shop','ticket'].map(branch=>({
  branch,...PRESTIGE_BRANCH_PRESENTATION[branch],
  nodes:PRESTIGE_TREE_NODES.filter(n=>n.branch===branch)
   .sort((a,b)=>(a.tier-b.tier)||(chainDepth(a,byId)-chainDepth(b,byId)))
 }));
}
export function skillNodeNeeds(g,nodeId){
 const node=PRESTIGE_TREE_NODES.find(n=>n.id===nodeId);
 if(!node||!node.prereq)return [];
 return Object.entries(node.prereq)
  .filter(([need,rank])=>skillNodeRank(g,need)<rank)
  .map(([need,rank])=>({id:need,rank,have:skillNodeRank(g,need),
   title:PRESTIGE_SKILL_PRESENTATION[need]?.title||need}));
}

// Visual skill tree layout (Stage 4): fixed canvas coordinates for the
// Prestige screen's node graph. Positions derive from each node's tier
// inside its branch — tier 0 root centered at the top, tier 1 follow-ons
// split left/right, tier 2 capstone centered at the bottom — so geometry
// follows the branch/tier structure instead of per-node hand tuning.
// Coordinates are node centers inside one branch panel; edges connect
// each node to every prerequisite node in the same branch.
export const SKILL_TREE_PANEL_WIDTH=330;
export const SKILL_TREE_PANEL_HEIGHT=292;
export const SKILL_TREE_NODE_SIZE=56;
export const SKILL_TREE_CAPSTONE_SIZE=68;
const SKILL_TREE_TIER_SLOTS=[
 [{x:165,y:48}],
 [{x:82,y:150},{x:248,y:150}],
 [{x:165,y:248}]
];
export function skillTreeLayout(){
 return prestigeBranches().map(group=>{
  const tierSeen={};
  const nodes=group.nodes.map(node=>{
   const slot=tierSeen[node.tier]||0;
   tierSeen[node.tier]=slot+1;
   const pos=SKILL_TREE_TIER_SLOTS[node.tier]?.[slot]||SKILL_TREE_TIER_SLOTS[node.tier]?.[0];
   return {...node,x:pos.x,y:pos.y,
    size:node.capstone?SKILL_TREE_CAPSTONE_SIZE:SKILL_TREE_NODE_SIZE};
  });
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const edges=[];
  for(const node of nodes){
   if(!node.prereq)continue;
   for(const need of Object.keys(node.prereq)){
    const from=byId.get(need);
    if(from)edges.push({from:from.id,to:node.id,x1:from.x,y1:from.y,x2:node.x,y2:node.y});
   }
  }
  return {branch:group.branch,title:group.title,emoji:group.emoji,nodes,edges};
 });
}
