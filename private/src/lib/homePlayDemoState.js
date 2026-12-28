// Homepage-only sample game. The state is held in React memory and is NEVER
// linked to Supabase, a Pup Account, browser storage, or /play cloud progress.
import roster from "../data/roster.js";
import {
 UPGRADES,freshGame,tap,purchase,care,switchPuppy,startPark,claimPark,
} from "../game/src/engine/game.js";

// Biscuit is redeem-only in the full game; playing her here is a sample
// only and unlocks nothing on any real account.
export const HOME_DEMO_PUPPY_IDS=["classic","golden","poodle","spotty","v2_biscuit"];
export const HOME_DEMO_PUPPIES=roster.filter(p=>HOME_DEMO_PUPPY_IDS.includes(p.id));
// The treat/bone upgrade chain plus the two rarity tiers. The rarity tiers
// also charge tickets in purchase(), so the demo seeds visible sample
// Bones and Rare/Epic tickets (see createHomePlayDemo) — every upgrade
// shown in the demo shop is actually buyable in a demo session.
export const HOME_DEMO_UPGRADE_IDS=[
 "better_treats","chew_toy","golden_bowl","playmate","dog_park_crew","treat_factory",
];
export const HOME_DEMO_UPGRADES=HOME_DEMO_UPGRADE_IDS
 .map(id=>UPGRADES.find(u=>u.id===id)).filter(Boolean);
export const HOME_DEMO_UPGRADE=HOME_DEMO_UPGRADES[0];
export const HOME_DEMO_GOAL=25;
// Free accessory try-on in the demo: equipping never spends Pup Coins and
// never writes ownedAccessories, here or anywhere else.
export const HOME_DEMO_ACCESSORIES=["None","Bandana","Bow","Crown","Santa Hat","2027 Party Hat","Star Glasses"];
// The full game's park trip takes 60s; the demo walk is shortened so a
// visitor can finish one. Only the demo reducer overrides the ready time.
export const HOME_DEMO_WALK_MS=15000;

export function createHomePlayDemo(){
 const fresh=freshGame();
 return {
  ...fresh,
  puppyName:"Buddy",
  puppyStyle:"classic",
  unlockedPuppies:[...HOME_DEMO_PUPPY_IDS],
  // Sample wallet: seeded so visitors can try the upgrade tiers, Pup Care
  // and the walk without a long grind. It exists only in this page's
  // memory and is never saved or merged into a Pup Account.
  treats:250,
  lifetimeTreats:250,
  bones:50,
  ticketInventory:{...fresh.ticketInventory,RARE:3,EPIC:3},
  accessory:"None",
  energy:80,
  happiness:86,
  fullness:92,
  cleanliness:95,
  bond:25,
 };
}

export function reduceHomePlayDemo(state,action){
 if(action.type==="reset")return createHomePlayDemo();
 const next=structuredClone(state);
 switch(action.type){
  case "tap":
   // Use the real game's tap rules without allowing a sample ticket drop.
   tap(next,action.now,()=>0.5);
   break;
  case "upgrade":{
   const upgrade=HOME_DEMO_UPGRADES.find(u=>u.id===(action.id||HOME_DEMO_UPGRADE.id));
   if(!upgrade)return state;
   purchase(next,upgrade);
   break;
  }
  case "care":
   care(next,action.kind);
   break;
  case "rest":
   care(next,"rest");
   break;
  case "walk-start":
   if(startPark(next,action.now))next.parkReadyAtMs=action.now+HOME_DEMO_WALK_MS;
   break;
  case "walk-claim":
   claimPark(next,action.now);
   break;
  case "hunt-reward":
   // Practice Paw Hunt pays sample Treats only, in demo memory.
   {const amount=Number.isFinite(action.amount)?action.amount:100;next.treats+=amount;next.lifetimeTreats+=amount;}
   break;
  case "accessory":
   if(!HOME_DEMO_ACCESSORIES.includes(action.name))return state;
   next.accessory=action.name;
   break;
  case "switch":
   if(HOME_DEMO_PUPPY_IDS.includes(action.id))switchPuppy(next,action.id,action.now);
   break;
  default:
   return state;
 }
 return next;
}
