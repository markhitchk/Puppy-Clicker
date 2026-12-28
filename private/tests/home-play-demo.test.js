import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cost,level} from "../src/game/src/engine/game.js";
import {isPlayDemoRoute} from "../src/lib/playDemoRoute.js";
import {
 createHomePlayDemo,reduceHomePlayDemo,HOME_DEMO_PUPPIES,
 HOME_DEMO_UPGRADE,HOME_DEMO_UPGRADES,HOME_DEMO_GOAL,
 HOME_DEMO_ACCESSORIES,HOME_DEMO_WALK_MS,
} from "../src/lib/homePlayDemoState.js";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("homepage demo uses in-memory gameplay with the real tap and upgrade economy",()=>{
 const fresh=createHomePlayDemo();
 assert.equal(fresh.treats,250,"seeded sample wallet");
 assert.equal(fresh.bones,50,"seeded sample Bones so every tier is buyable");
 assert.equal(fresh.ticketInventory.RARE,3);
 assert.equal(fresh.ticketInventory.EPIC,3);
 assert.equal(cost(fresh,HOME_DEMO_UPGRADE),35);
 assert.equal(HOME_DEMO_GOAL,25);
 let game=fresh;
 for(let n=0;n<8;n++)game=reduceHomePlayDemo(game,{type:"tap",now:1000+n*500});
 assert.equal(game.totalTaps,8);
 assert.equal(game.treats,266);
 game=reduceHomePlayDemo(game,{type:"upgrade"});
 assert.equal(game.treats,231);
 assert.equal(game.bones,49);
 assert.equal(game.clickPower,2);
 assert.equal(game.upgrades.better_treats,1);
 game=reduceHomePlayDemo(game,{type:"tap",now:9000});
 assert.equal(game.treats,234);
 assert.equal(fresh.totalTaps,0,"demo actions must not mutate prior state");
 assert.equal(createHomePlayDemo().totalTaps,0,"a new visitor starts with fresh demo state");
});

test("homepage demo changes puppies, restores energy, and resets without an account",()=>{
 let game=createHomePlayDemo();
 assert.deepEqual(HOME_DEMO_PUPPIES.map(p=>p.id),["classic","golden","poodle","spotty","v2_biscuit"]);
 game=reduceHomePlayDemo(game,{type:"switch",id:"golden",now:2000});
 assert.equal(game.puppyStyle,"golden");
 game=reduceHomePlayDemo(game,{type:"switch",id:"v2_dev_pup",now:2001});
 assert.equal(game.puppyStyle,"golden","sample roster must not unlock a dev puppy");
 game=reduceHomePlayDemo(game,{type:"rest"});
 assert.equal(game.energy,100);
 game=reduceHomePlayDemo(game,{type:"reset"});
 assert.equal(game.puppyStyle,"classic");
 assert.equal(game.energy,80);
 assert.equal(game.treats,250);
});

test("the demo lives at /demo and is not embedded in the homepage",()=>{
 const app=(read("src/App.jsx")+read("src/components/SiteHeader.jsx")+read("src/components/SiteFooter.jsx")+read("src/pages/Home.jsx")+read("src/pages/InfoPages.jsx")+read("src/account/AccountDashboard.jsx")),demo=read("src/pages/HomePlayDemo.jsx");
 const state=read("src/lib/homePlayDemoState.js"),styles=read("src/styles/shared/demo.css")+read("src/styles/mobile/demo.css");
 const home=read("src/pages/Home.jsx").slice(read("src/pages/Home.jsx").indexOf("export default function Home({christmasDecor=false,newYearDecor=false}){"));
 assert.match(app,/import HomePlayDemo from "\.\/HomePlayDemo\.jsx"/);
 assert.match(app,/function TryDemoLink\(\)/);
 assert.match(app,/access==="guest"\?<a className="cta cta-secondary" href="\/demo"/);
 assert.match(app,/function DemoPage\(\{christmasDecor=false,newYearDecor=false\}\)/);
 assert.match(app,/"demo":\(\)=><DemoPage christmasDecor=\{christmasDecorOn\} newYearDecor=\{newYearDecorOn\}\/>/);
 assert.match(app,/window.location.replace\("\/play"\)/);
 assert.doesNotMatch(home,/<HomePlayDemo/);
 assert.match(demo,/data-testid="home-play-demo"/);
 assert.match(demo,/href="\/play"/);
 assert.match(demo,/Reset demo/);
 assert.match(demo,/Demo only/);
 assert.match(demo,/HOME_DEMO_UPGRADES/);
 assert.match(styles,/night-yard-v1\.webp/);
 assert.match(styles,/@media\(max-width:650px\)/);
 for(const source of [demo,state]){
  const executable=source.split("\n").filter(line=>!line.trimStart().startsWith("//")).join("\n");
  assert.doesNotMatch(executable,/(?:localStorage|sessionStorage|supabase|functions\.invoke|fetch\()/i);
 }
});

test("only /demo (or the older /play demo links) opens the public demo",()=>{
 assert.equal(isPlayDemoRoute("/demo",""),true);
 assert.equal(isPlayDemoRoute("/demo/",""),true);
 assert.equal(isPlayDemoRoute("/demo","?source=home"),true);
 assert.equal(isPlayDemoRoute("/play","?demo=1"),true);
 assert.equal(isPlayDemoRoute("/play","?=demo"),true);
 assert.equal(isPlayDemoRoute("/play","?=demo&source=home"),true);
 for(const [path,search] of [
  ["/play",""],["/play","?demo"],["/play","?demo=true"],["/play","?demo=1&demo=1"],["/play","?demo=0"],["/play","?demo=1&=demo"],["/account","?demo=1"],["/play/","?demo=1"],
  ["/play","?=Demo"],["/play","?=demo&=demo"],
  ["/account","?=demo"],["/pupdex","?=demo"],["/puppies","?=demo"],["/play/","?=demo"],
  ["/play","?=demo%20"]
 ])assert.equal(isPlayDemoRoute(path,search),false,path+" "+search);
});

test("explicit demo route bypasses only its own frontend screen, never the live game gate",()=>{
 const app=(read("src/App.jsx")+read("src/components/SiteHeader.jsx")+read("src/components/SiteFooter.jsx")+read("src/pages/Home.jsx")+read("src/pages/InfoPages.jsx")+read("src/account/AccountDashboard.jsx"));
 const demo=read("src/pages/HomePlayDemo.jsx");
 assert.match(app,/\["\/play","play"\]/);
 assert.match(app,/"demo":\(\)=><DemoPage christmasDecor=\{christmasDecorOn\} newYearDecor=\{newYearDecorOn\}\/>/);
 assert.match(app,/"error":\(\)=><WebErrorPage/);
 assert.match(app,/href="\/demo"/);
 assert.match(demo,/standalone=false/);
 assert.match(demo,/href="\/demo"/);
 assert.doesNotMatch(read("src/lib/playDemoRoute.js"),/(?:import .*AccountGate|verifyPuppySession|signInPupUsername|functions\.invoke)/i);
});

test("demo roster includes Biscuit as a sample only",()=>{
 let game=createHomePlayDemo();
 game=reduceHomePlayDemo(game,{type:"switch",id:"v2_biscuit",now:3000});
 assert.equal(game.puppyStyle,"v2_biscuit");
 assert.equal(game.puppyName,"Biscuit");
 assert.equal(HOME_DEMO_PUPPIES.find(p=>p.id==="v2_biscuit").name,"Biscuit");
});

test("every shown demo upgrade tier is purchasable and prereq-gated",()=>{
 assert.deepEqual(HOME_DEMO_UPGRADES.map(u=>u.id),
  ["better_treats","chew_toy","golden_bowl","playmate","dog_park_crew","treat_factory"]);
 let game={...createHomePlayDemo(),treats:100000};
 // Prerequisite chain blocks out-of-order buys.
 for(const id of ["golden_bowl","playmate","dog_park_crew","treat_factory"]){
  const blocked=reduceHomePlayDemo(game,{type:"upgrade",id});
  assert.equal(blocked.upgrades[id],0,id+" must wait for its prerequisite");
 }
 for(const upgrade of HOME_DEMO_UPGRADES){
  const before={treats:game.treats,bones:game.bones,
   rare:game.ticketInventory.RARE,epic:game.ticketInventory.EPIC};
  game=reduceHomePlayDemo(game,{type:"upgrade",id:upgrade.id});
  assert.equal(game.upgrades[upgrade.id],1,upgrade.id+" must be buyable in the demo");
  assert.ok(game.treats<before.treats,upgrade.id+" charges Treats");
  assert.ok(game.bones<before.bones,upgrade.id+" charges Bones");
  if(upgrade.id==="dog_park_crew")assert.equal(game.ticketInventory.RARE,before.rare-3);
  if(upgrade.id==="treat_factory")assert.equal(game.ticketInventory.EPIC,before.epic-3);
 }
 assert.ok(game.clickPower>1,"click tiers raise tap power");
 assert.ok(game.activeBonus>0,"auto tiers raise the 10-tap active bonus");
 const unknown=reduceHomePlayDemo(game,{type:"upgrade",id:"legendary_snacks"});
 assert.equal(unknown,game,"upgrades outside the demo list are refused");
});

test("demo Pup Care applies engine effects and respects costs",()=>{
 let game={...createHomePlayDemo(),happiness:50,fullness:50,cleanliness:50,energy:80,bond:25};
 game=reduceHomePlayDemo(game,{type:"care",kind:"feed"});
 assert.deepEqual([game.treats,game.fullness,game.happiness,game.bond],[230,75,55,26]);
 game=reduceHomePlayDemo(game,{type:"care",kind:"play"});
 assert.deepEqual([game.bones,game.happiness,game.energy,game.bond],[49,75,68,29]);
 game=reduceHomePlayDemo(game,{type:"care",kind:"wash"});
 assert.deepEqual([game.treats,game.cleanliness,game.happiness,game.bond],[220,81,79,31]);
 game=reduceHomePlayDemo(game,{type:"care",kind:"rest"});
 assert.deepEqual([game.energy,game.happiness],[98,82]);
 game=reduceHomePlayDemo(game,{type:"care",kind:"cuddle"});
 assert.deepEqual([game.happiness,game.bond],[90,33]);
 const broke={...createHomePlayDemo(),treats:0,bones:0,fullness:50,cleanliness:50,energy:5};
 for(const kind of ["feed","play","wash"]){
  const after=reduceHomePlayDemo(broke,{type:"care",kind});
  assert.deepEqual([after.treats,after.bones,after.fullness,after.cleanliness],
   [0,0,50,50],kind+" must not run without its cost");
 }
});

test("demo walk uses the shortened timer and claim pays Treats",()=>{
 let game=createHomePlayDemo();
 game=reduceHomePlayDemo(game,{type:"walk-start",now:100000});
 assert.equal(game.parkActive,true);
 assert.equal(game.energy,60,"walk costs 20 energy");
 assert.equal(game.parkReadyAtMs,100000+HOME_DEMO_WALK_MS);
 const early=reduceHomePlayDemo(game,{type:"walk-claim",now:100000+HOME_DEMO_WALK_MS-1});
 assert.equal(early.parkActive,true,"claim before the timer does nothing");
 assert.equal(early.treats,250);
 const reward=250+level(game)*50;
 game=reduceHomePlayDemo(game,{type:"walk-claim",now:100000+HOME_DEMO_WALK_MS});
 assert.equal(game.parkActive,false);
 assert.equal(game.treats,250+reward);
 const tired={...createHomePlayDemo(),energy:19};
 assert.equal(reduceHomePlayDemo(tired,{type:"walk-start",now:200000}).parkActive,false);
});

test("accessory try-on is free, demo-only, and reset clears the expansion",()=>{
 let game=createHomePlayDemo();
 assert.deepEqual(HOME_DEMO_ACCESSORIES,["None","Bandana","Bow","Crown","Santa Hat","2027 Party Hat","Star Glasses"]);
 for(const name of HOME_DEMO_ACCESSORIES){
  game=reduceHomePlayDemo(game,{type:"accessory",name});
  assert.equal(game.accessory,name);
  assert.equal(game.pupCoins,0,"try-on never spends Pup Coins");
  assert.deepEqual(game.ownedAccessories,["None"],"try-on never grants ownership");
 }
 assert.equal(reduceHomePlayDemo(game,{type:"accessory",name:"Jetpack"}),game);
 game=reduceHomePlayDemo(game,{type:"switch",id:"v2_biscuit",now:4000});
 game=reduceHomePlayDemo(game,{type:"upgrade",id:"better_treats"});
 game=reduceHomePlayDemo(game,{type:"walk-start",now:5000});
 game=reduceHomePlayDemo(game,{type:"reset"});
 assert.deepEqual(game,createHomePlayDemo(),"reset restores the exact initial demo state");
});

test("mobile demo has dedicated screens mirroring the full game tabs",()=>{
 const demo=read("src/pages/HomePlayDemo.jsx");
 const shared=read("src/styles/shared/demo.css"),mobile=read("src/styles/mobile/demo.css");
 // Tab order/labels mirror Play / Puppies / Shop / Rewards / More.
 const screens=demo.slice(demo.indexOf("DEMO_SCREENS"),demo.indexOf("];",demo.indexOf("DEMO_SCREENS")));
 assert.deepEqual([...screens.matchAll(/\["(\w+)","(\w+)"/g)].map(m=>m[2]),
  ["Play","Puppies","Shop","Rewards","More"]);
 assert.match(demo,/data-screen=\{screen\}/);
 assert.match(demo,/aria-label="Demo screens"/);
 // Tab bar lives inside the demo window, not floating over the page:
 // it renders after the window's bottom row and before the demo footer.
 const tabAt=demo.indexOf("home-play-demo__tabbar");
 assert.ok(tabAt>demo.indexOf("home-play-demo__bottom")
  &&tabAt<demo.indexOf("home-play-demo__footer"),
  "tab bar is inside the demo window");
 assert.doesNotMatch(mobile,/\.home-play-demo__tabbar\{position:fixed/,
  "tab bar is not fixed to the viewport");
 assert.match(demo,/aria-pressed=\{screen===id\}/);
 // Desktop keeps the single-page layout: tab bar hidden outside mobile CSS.
 assert.match(shared,/\.home-play-demo__tabbar[^{]*\{display:none\}/);
 // Per-screen filtering is phone-scoped only.
 assert.match(mobile,/@media\(max-width:650px\)\{[^]*data-screen="puppies"/);
 assert.match(mobile,/data-screen="rewards"/);
 assert.match(mobile,/data-screen="more"/);
});
