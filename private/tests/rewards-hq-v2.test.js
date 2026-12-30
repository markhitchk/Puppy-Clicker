import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 CLAIMED_PAGE_SIZE,REWARDS_FOLD_KEY,claimedSummary,codesSummary,
 defaultFoldState,parseFoldState,readFoldState,rewardIcon,showAllLabel,
 visibleClaimed,waitingHero,waitingSummary,writeFoldState,
} from "../src/lib/rewardsPresentation.js";

const page=readFileSync(new URL("../src/pages/RewardsPage.jsx",import.meta.url),"utf8");
const LABELS={advent:"Advent gift",admin:"System gift"};

test("all three cards fold by default (render E)",()=>{
 assert.deepEqual(defaultFoldState(),{waiting:false,claimed:false,codes:false});
 assert.deepEqual(parseFoldState(null),defaultFoldState());
 assert.deepEqual(parseFoldState("not json"),defaultFoldState());
 assert.deepEqual(parseFoldState('{"waiting":"yes","claimed":1}'),defaultFoldState());
});

test("fold state persists per card and survives broken storage",()=>{
 const store=new Map();
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 writeFoldState(storage,{waiting:true,claimed:false,codes:true});
 assert.ok(store.has(REWARDS_FOLD_KEY));
 assert.deepEqual(readFoldState(storage),{waiting:true,claimed:false,codes:true});
 const broken={getItem(){throw new Error("denied")},setItem(){throw new Error("denied")}};
 assert.deepEqual(readFoldState(broken),defaultFoldState());
 writeFoldState(broken,{waiting:true}); // must not throw
 assert.deepEqual(readFoldState(null),defaultFoldState());
});

test("filter auto-opens cards with matches, fold headers are real buttons",()=>{
 assert.match(page,/const isOpen=\(id,matches\)=>fold\[id\]\|\|\(filtering&&matches\.length>0\)/);
 assert.match(page,/<button type="button" className="rewards-card-toggle" aria-expanded=\{open\}/);
 assert.match(page,/aria-controls=\{"rewards-card-"\+id\}/);
 // Filter matching logic is the original label/message/source normalizeText check.
 assert.match(page,/normalizeText\(\[item\.label,item\.message,item\.source\]/);
});

test("history shows first page, show-all only past the page size, filter shows all matches",()=>{
 const claimed=Array.from({length:23},(_,i)=>({id:i,label:`Reward ${i}`}));
 assert.equal(visibleClaimed(claimed).length,CLAIMED_PAGE_SIZE);
 assert.equal(visibleClaimed(claimed,{showAll:true}).length,23);
 assert.equal(visibleClaimed(claimed,{filtering:true}).length,23);
 assert.equal(showAllLabel(23),"Show all 23 claimed rewards");
 assert.match(page,/claimedMatches\.length>CLAIMED_PAGE_SIZE/);
});

test("reward icon inference covers tickets, currencies, puppy, accessory, fallback",()=>{
 assert.equal(rewardIcon("1 Rare Upgrade Ticket").tone,"ticket");
 assert.equal(rewardIcon("10,000 Treats").tone,"treats");
 assert.equal(rewardIcon("10 Pup Coins").tone,"coins");
 assert.equal(rewardIcon("5 Bones").tone,"bones");
 assert.equal(rewardIcon("100 Casino Chips").tone,"chips");
 assert.equal(rewardIcon("Puppy: v2 bunny").tone,"puppy");
 assert.equal(rewardIcon("Santa Hat").tone,"accessory");
 assert.equal(rewardIcon("Star Glasses").tone,"accessory");
 assert.deepEqual(rewardIcon("Mystery box"),{icon:"fa-gift",tone:"gift"});
 assert.equal(rewardIcon("").tone,"gift");
});

test("0 waiting hero is truthful, counts come from the payload",()=>{
 assert.equal(waitingHero(0).title,"No rewards waiting right now");
 assert.equal(waitingHero(1).title,"reward waiting to claim");
 assert.equal(waitingHero(3).title,"rewards waiting to claim");
 assert.match(page,/waitingHero\(state\.pending\.length\)/);
 assert.match(page,/state\.pending\.length/);
 assert.match(page,/state\.redemptions\.length/);
 assert.match(page,/state\.claimed\.length/);
});

test("folded summaries are computed from real first/latest rows",()=>{
 const pending=[{label:"1 Rare Upgrade Ticket",source:"advent"},{label:"5 Bones",source:"advent"},{label:"10 Pup Coins",source:"admin"}];
 assert.equal(waitingSummary(pending,LABELS),"3 rewards · latest 1 Rare Upgrade Ticket · Advent gift");
 assert.equal(waitingSummary([pending[0]],LABELS),"1 Rare Upgrade Ticket · Advent gift");
 assert.equal(waitingSummary([],LABELS),"Nothing waiting right now");
 const when=()=>"Dec 26, 2026";
 assert.equal(claimedSummary([{label:"10,000 Treats",source:"advent",claimedAt:"x"}],LABELS,when),
  "Latest: 10,000 Treats · Advent gift · Dec 26, 2026");
 assert.equal(claimedSummary([],LABELS,when),"Nothing claimed yet");
 assert.equal(codesSummary([{message:"Code ABC redeemed",redeemedAt:"x"}],when),
  "Latest: Code ABC redeemed · Dec 26, 2026");
 assert.equal(codesSummary([],when),"No codes redeemed yet");
});

test("preserved behavior: fetch, links, signed-out, error retry, empty states, expiry",()=>{
 assert.match(page,/pupRewardsApi\(\{action:"rewards-overview"\}\)/);
 assert.match(page,/href="\/redeem"/);
 assert.match(page,/href="\/play"/);
 assert.match(page,/href="\/pupdex"/);
 assert.match(page,/href="\/account"/);
 assert.match(page,/href="\/register"/);
 assert.match(page,/href="\/help\?topic=rewards"/);
 assert.match(page,/SIGN_IN_REQUIRED/);
 assert.match(page,/Your rewards could not be loaded\. Try again\./);
 assert.match(page,/onClick=\{retry\}>Try again/);
 assert.match(page,/Nothing waiting right now/);
 assert.match(page,/No codes redeemed yet/);
 assert.match(page,/Nothing claimed yet/);
 assert.match(page,/timeUntilLabel\(item\.expiresAt\)/);
 assert.match(page,/Loading your rewards…/);
});
