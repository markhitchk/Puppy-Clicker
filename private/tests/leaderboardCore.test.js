import test from "node:test";
import assert from "node:assert/strict";
import {scoreFromVerifiedSave,publicLeaderboard,publicUnifiedLeaderboard} from "../../api/_lib/leaderboardCore.js";
const save=values=>({save_schema:3,revision:4,save_data:{stores:{puppy_clicker_save:{values}}}});
test("leaderboard reads only validated cloud-save fields",()=>{
 assert.equal(scoreFromVerifiedSave(save({lifetime_treats:420,player_xp_v1:250000,unlocked_puppies:["v1_classic","v1_classic","v2_moon"]}),"treats"),420);
 assert.equal(scoreFromVerifiedSave(save({player_xp_v1:250000}),"xp"),250000);
 assert.equal(scoreFromVerifiedSave(save({unlocked_puppies:["a","a","b"]}),"puppies"),2);
 assert.equal(scoreFromVerifiedSave(save({lifetime_treats:"900000"}),"treats"),null);
 assert.equal(scoreFromVerifiedSave(save({player_xp_v1:250001}),"xp"),null);
 assert.equal(scoreFromVerifiedSave({save_data:{}},"treats"),null);
});
test("score ties share rank and private account IDs never reach response",()=>{
 const rows=[{key:"a",username:"a",displayName:"A",score:12},{key:"b",username:"b",displayName:"B",score:12},{key:"c",username:"c",displayName:"C",score:2}];
 const out=publicLeaderboard(rows,"c",2);
 assert.deepEqual(out.top.map(x=>x.rank),[1,1]);
 assert.equal(out.self.rank,3);
 assert.equal(JSON.stringify(out).includes("internalKey"),false);
 assert.equal(JSON.stringify(out).includes('"key"'),false);
});

test("unified leaderboard keeps all three scores while changing rank order",()=>{
 const rows=[{key:"private-a",username:"a",displayName:"A",scores:{treats:12,xp:1,puppies:2}},
 {key:"private-b",username:"b",displayName:"B",scores:{treats:2,xp:9,puppies:3}},
 {key:"private-c",username:"c",displayName:"C",scores:{treats:6,xp:null,puppies:1}}];
 const out=publicUnifiedLeaderboard(rows,"private-a","xp");
 assert.deepEqual(out.top.map(r=>r.username),["b","a"]);
 assert.deepEqual(out.top[0].scores,{treats:2,xp:9,puppies:3});
 assert.equal(out.self.rank,2);
 assert.equal(publicUnifiedLeaderboard(rows,"private-a","treats").top[0].username,"a");
 assert.ok(!JSON.stringify(out).includes("private-"));
});

test("easy-mode advantaged accounts are excluded from ranking",async ()=>{
 const {isLeaderboardExcludedByParental}=await import("../../api/_lib/leaderboardCore.js");
 // The exclusion rule: easyMode OR multiplier > 1 OR discount > 0.
 assert.equal(isLeaderboardExcludedByParental({easyMode:true,earningsMultiplier:10,priceDiscountPercent:90}),true);
 assert.equal(isLeaderboardExcludedByParental({easyMode:false,earningsMultiplier:2,priceDiscountPercent:0}),true);
 assert.equal(isLeaderboardExcludedByParental({easyMode:false,earningsMultiplier:1,priceDiscountPercent:50}),true);
 // Non-economy parental settings alone do not exclude.
 assert.equal(isLeaderboardExcludedByParental({easyMode:false,earningsMultiplier:1,priceDiscountPercent:0,lockCasino:true,hideDonationMessages:true,noWaiting:true}),false);
 assert.equal(isLeaderboardExcludedByParental({}),false);
 assert.equal(isLeaderboardExcludedByParental(null),false);
 assert.equal(isLeaderboardExcludedByParental(undefined),false);
 // The row-building filter used by the leaderboard action drops a boosted
 // row before ranking: it is absent from top, total and its own self row,
 // while a normal row is untouched.
 const accounts=[
  {key:"kid",username:"laurenbear",displayName:"Lauren",parental_settings:{easyMode:true,earningsMultiplier:10,priceDiscountPercent:90},scores:{treats:667,xp:10,puppies:7}},
  {key:"dev",username:"harleytg",displayName:"HarleyTG",parental_settings:{},scores:{treats:9000000013202787,xp:250000,puppies:101}},
  {key:"plain",username:"plainpup",displayName:"Plain",parental_settings:{earningsMultiplier:1,priceDiscountPercent:0},scores:{treats:50,xp:5,puppies:4}}
 ];
 const eligible=accounts.filter(a=>!isLeaderboardExcludedByParental(a.parental_settings));
 const out=publicLeaderboard(eligible.filter(a=>a.scores.treats!==null).map(a=>({...a,score:a.scores.treats})),"kid",100);
 assert.deepEqual(out.top.map(r=>r.username),["harleytg","plainpup"]);
 assert.equal(out.self,null);
 assert.equal(out.total,2);
 const unified=publicUnifiedLeaderboard(eligible,"kid","treats",100);
 assert.equal(unified.self,null);
 assert.equal(unified.top[0].username,"harleytg");
 assert.equal(publicUnifiedLeaderboard(eligible,"dev","treats",100).self.rank,1);
});
