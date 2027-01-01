// Discord DM is verification-only (Mark, 2026-12-31): there is NO
// Discord DM sign-in. This file (kept under its original name because
// snapshot pushes cannot delete/rename in the same commit) asserts
// the sign-in actions are gone and signup/account verify remain.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DM_CHALLENGE_TTL_MS,DM_RATE_LIMITS,dmChallengeState,
 dmRateLimitExceeded,dmStartResponse,dmSubjectHash,dmTokenHash,
 dmTokenMatches,newBrowserToken}
 from "../supabase/functions/paw-id-auth/discordDm.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const web=read("supabase/functions/paw-id-auth/web.ts");
test("no Discord DM sign-in actions exist in paw-id-auth",()=>{
 assert.doesNotMatch(web,/body\.action==="discord-dm-signin/);
 assert.doesNotMatch(web,/discordDmSignin/);
 assert.doesNotMatch(web,/website-signin/);
 assert.doesNotMatch(web,/scheduleDmAuthNotify/);
});
test("signup + signed-in verify actions remain",()=>{
 for(const action of ["discord-dm-signup-start","discord-dm-signup-status",
   "discord-dm-verify-start","discord-dm-verify-status"])
  assert.match(web,new RegExp('body\\.action==="'+action+'"'));
 assert.match(web,/async function discordDmSignupStart/);
 assert.match(web,/async function recordDiscordDmVerified/);
});
test("signup start response shape is identical for real and decoy rows",()=>{
 const real=dmStartResponse({purpose:"signup",
  verificationId:"11111111-1111-4111-8111-111111111111",
  browserToken:"tok",expiresAt:"2027-01-01T00:10:00.000Z"});
 const decoy=dmStartResponse({purpose:"signup",
  verificationId:"22222222-2222-4222-8222-222222222222",
  browserToken:"tok2",expiresAt:"2027-01-01T00:10:00.000Z"});
 assert.deepEqual(Object.keys(real).sort(),Object.keys(decoy).sort());
 assert.equal(real.message,decoy.message);
 assert.match(real.message,/^If that Discord ID can receive DMs/);
});
test("browser token is 32 random bytes, hash-only, constant-time bound",()=>{
 const token=newBrowserToken();
 assert.equal(Buffer.from(token,"base64url").length,32);
 assert.notEqual(newBrowserToken(),token);
 const hash=dmTokenHash(token);
 assert.match(hash,/^[0-9a-f]{64}$/);
 assert.equal(dmTokenMatches(token,hash),true);
 assert.equal(dmTokenMatches(newBrowserToken(),hash),false);
 assert.equal(dmTokenMatches("",hash),false);
 assert.equal(dmTokenMatches(null,hash),false);
 assert.match(web,/browser_token_hash:dmTokenHash\(browserToken\)/);
});
test("rate limits: 5/IP and 3/subject per 10 minutes, decoys count",()=>{
 assert.deepEqual(DM_RATE_LIMITS,{ip:5,subject:3});
 assert.equal(dmRateLimitExceeded({ipCount:5,subjectCount:0}),true);
 assert.equal(dmRateLimitExceeded({ipCount:0,subjectCount:3}),true);
 assert.equal(dmRateLimitExceeded({ipCount:4,subjectCount:2}),false);
 assert.match(web,/throw new PublicError\(429,"VERIFY_RATE_LIMITED"\)/);
});
test("challenge state: used or expired is the generic expired (single-use)",()=>{
 const future=new Date(Date.now()+DM_CHALLENGE_TTL_MS).toISOString();
 assert.equal(dmChallengeState({used_at:null,expires_at:future}),"pending");
 assert.equal(dmChallengeState({used_at:new Date().toISOString(),expires_at:future}),"expired");
 assert.equal(dmChallengeState({used_at:null,expires_at:new Date(Date.now()-1000).toISOString()}),"expired");
 assert.equal(dmChallengeState(null),"expired");
 assert.match(web,/async function claimDmChallenge/);
});
