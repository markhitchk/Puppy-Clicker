import test from "node:test";
import assert from "node:assert/strict";
import {fairplayPresentation,accountStandingPresentation,gameplayPresentation,androidConnectionPresentation} from "../src/lib/pupeyeStatusPresentation.js";

test("clear is strictly a no-active-warning statement, not a permanent clean bill",()=>{
 const result=fairplayPresentation({status:"clear",riskScore:200,secret:"keep-private"});
 assert.equal(result.status,"clear");
 assert.match(result.detail,/Routine server-side checks still apply/);
 assert.doesNotMatch(JSON.stringify(result),/riskScore|keep-private/);
});
test("warning and temporary tap holds are distinct from permanent bans",()=>{
 assert.equal(fairplayPresentation({status:"warning"}).status,"warning");
 assert.match(fairplayPresentation({status:"restricted"}).detail,/limited time/);
 assert.equal(accountStandingPresentation({status:"BANNED"}).tone,"danger");
 assert.equal(accountStandingPresentation({status:"REVIEW"}).tone,"warning");
 assert.match(accountStandingPresentation({status:"REVIEW"}).detail,/Support review/);
 assert.equal(gameplayPresentation({status:"REVIEW"}).tone,"warning");
});
test("unknown data never appears as a verified clear result",()=>{
 assert.equal(fairplayPresentation(undefined).status,"unavailable");
 assert.equal(fairplayPresentation({status:"abc"}).status,"unavailable");
 assert.equal(gameplayPresentation({status:"VERIFIED"}).title,"Not confirmed");
});
test("website origin and Android attestation are explicitly distinct",()=>{
 assert.match(androidConnectionPresentation({webOnly:true}).detail,/not Android device attestation/);
 assert.equal(androidConnectionPresentation({linkedFromPlay:true}).title,"Android-linked");
 assert.equal(gameplayPresentation({status:"BANNED",gameplayWritable:true}).tone,"danger");
});
import {statusHeroPresentation,accountChipPresentation} from "../src/lib/pupeyeStatusPresentation.js";

test("hero pill only says all clear for verified + server-clear",()=>{
 assert.deepEqual(statusHeroPresentation({account:{status:"VERIFIED"},fairplay:{status:"clear"}}),
  {tone:"good",label:"All clear — no active warning"});
 assert.equal(statusHeroPresentation({account:{},fairplay:{status:"clear"}}).tone,"neutral");
 assert.equal(statusHeroPresentation({account:{status:"VERIFIED"},fairplay:null,loading:true}).label,"Checking PupEye…");
 assert.equal(statusHeroPresentation({account:{status:"VERIFIED"},fairplay:null,problem:true}).tone,"neutral");
});
test("hero pill distinguishes warning, hold, review and ban",()=>{
 assert.equal(statusHeroPresentation({account:{status:"VERIFIED"},fairplay:{status:"warning"}}).tone,"warning");
 assert.match(statusHeroPresentation({account:{status:"VERIFIED"},fairplay:{status:"warning"}}).label,/not a ban/);
 assert.equal(statusHeroPresentation({account:{status:"VERIFIED"},fairplay:{status:"restricted"}}).tone,"hold");
 assert.equal(statusHeroPresentation({account:{status:"REVIEW"},fairplay:{status:"clear"}}).tone,"warning");
 assert.equal(statusHeroPresentation({account:{status:"BANNED"},fairplay:{status:"clear"}}).tone,"danger");
});
test("account chip tells the truth about standing",()=>{
 assert.deepEqual(accountChipPresentation({status:"VERIFIED"}),{tone:"good",label:"✓ Verified"});
 assert.equal(accountChipPresentation({status:"BANNED"}).label,"Restricted");
 assert.equal(accountChipPresentation({status:"REVIEW"}).label,"Under review");
 assert.equal(accountChipPresentation({}).label,"Not verified");
});
