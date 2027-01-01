import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DM_CHALLENGE_TTL_MS,DM_RATE_LIMITS,dmChallengeState,
 dmRateLimitExceeded,dmStartResponse,dmSubjectHash,dmTokenHash,
 dmTokenMatches,newBrowserToken}
 from "../supabase/functions/paw-id-auth/discordDm.ts";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const web=read("supabase/functions/paw-id-auth/web.ts");
const migration=read(
 "supabase/migrations/20261231180000_paw_id_dm_signin_challenges.sql");

test("start response shape is identical for real and decoy rows",()=>{
 const real=dmStartResponse({purpose:"signin",
  verificationId:"11111111-1111-4111-8111-111111111111",
  browserToken:"tok",expiresAt:"2027-01-01T00:10:00.000Z"});
 const decoy=dmStartResponse({purpose:"signin",
  verificationId:"22222222-2222-4222-8222-222222222222",
  browserToken:"tok2",expiresAt:"2027-01-01T00:10:00.000Z"});
 assert.deepEqual(Object.keys(real).sort(),Object.keys(decoy).sort());
 assert.equal(real.message,decoy.message);
 assert.match(real.message,/^If that account has Discord linked/);
 // Nothing in the shape can carry account existence/link state.
 assert.doesNotMatch(JSON.stringify({...real,message:""}),
  /account|discord|linked|exists/i);
 const signup=dmStartResponse({purpose:"signup",
  verificationId:"x",browserToken:"t",expiresAt:"y"});
 assert.match(signup.message,/^If that Discord ID can receive DMs/);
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
 assert.equal(dmTokenMatches(token,"not-a-hash"),false);
 assert.equal(dmTokenMatches(token,null),false);
 // Only the hash is ever written to the challenge row.
 assert.match(web,/browser_token_hash:dmTokenHash\(browserToken\)/);
 assert.doesNotMatch(web,/browser_token:(?!hash)/);
});

test("rate limits: 5/IP and 3/subject per 10 minutes, decoys count",()=>{
 assert.deepEqual(DM_RATE_LIMITS,{ip:5,subject:3});
 assert.equal(dmRateLimitExceeded({ipCount:5,subjectCount:0}),true);
 assert.equal(dmRateLimitExceeded({ipCount:0,subjectCount:3}),true);
 assert.equal(dmRateLimitExceeded({ipCount:4,subjectCount:2}),false);
 assert.equal(dmRateLimitExceeded({ipCount:0,subjectCount:0}),false);
 // Subject hashing is case-insensitive so HarleyTG/harleytg share a cap.
 assert.equal(dmSubjectHash("signin","HarleyTG"),
  dmSubjectHash("signin","harleytg"));
 assert.match(web,/throw new PublicError\(429,"VERIFY_RATE_LIMITED"\)/);
});

test("challenge state: used or expired is the generic expired (single-use)",()=>{
 const future=new Date(Date.now()+DM_CHALLENGE_TTL_MS).toISOString();
 assert.equal(dmChallengeState({used_at:null,expires_at:future}),"pending");
 assert.equal(dmChallengeState(
  {used_at:new Date().toISOString(),expires_at:future}),"expired");
 assert.equal(dmChallengeState({used_at:null,
  expires_at:new Date(Date.now()-1000).toISOString()}),"expired");
 assert.equal(dmChallengeState(null),"expired");
 // Redemption claims atomically before minting: unused+unexpired only.
 assert.match(web,/async function claimDmChallenge/);
 assert.match(web,/\.is\("used_at",null\)\s*\n\s*\.gt\("expires_at"/);
});

test("signin start is unauthenticated, decoy-shaped, bot purpose fallback",()=>{
 for(const action of ["discord-dm-signin-start","discord-dm-signin-status",
   "discord-dm-signup-start","discord-dm-signup-status"])
  assert.match(web,new RegExp('body\\.action==="'+action+'"'));
 const start=web.slice(web.indexOf("async function discordDmSigninStart"),
  web.indexOf("async function discordDmSigninStatus"));
 // No session requirement, sanctioned-tolerant gate, generic 200.
 assert.doesNotMatch(start,/currentSession/);
 assert.match(start,/accountAllowed\(data,true\)/);
 assert.match(start,/return json\(200,await createDmChallenge/);
 assert.match(start,/\["website-signin","website"\]/);
 const signup=web.slice(web.indexOf("async function discordDmSignupStart"),
  web.indexOf("async function discordDmSignupStatus"));
 assert.match(signup,/\["website-signup","link"\]/);
 // Already-linked Discord IDs are decoys, never DM'd.
 assert.match(signup,/alreadyLinked\?null/);
});

test("signin status mints like passkey and ends older sessions",()=>{
 const status=web.slice(web.indexOf("async function discordDmSigninStatus"),
  web.indexOf("async function discordDmSignupStart"));
 assert.match(status,/dmTokenMatches|loadDmChallenge\(body,"signin"\)/);
 assert.match(status,/botDmConfirmed\(row\)/);
 assert.match(status,/claimDmChallenge\(row\)/);
 assert.match(status,/accountAllowed\(account,true\)/);
 assert.match(status,/assertIpAllowed\(req\)/);
 assert.match(status,/linkedAuthUser\(account\)/);
 assert.match(status,/generateLink\(\{\s*\n?\s*type:"magiclink"/);
 assert.match(status,/endOtherWebSessions\(account\.id,browserSessionId\(req\)\)/);
 assert.match(status,/status:"confirmed",token_hash:hashed/);
 assert.match(status,/otp_type:"magiclink"/);
 // Every failure is the same generic expired, never a second token.
 assert.match(status,/const expired=\(\)=>json\(200,\{status:"expired"\},origin\)/);
});

test("register only links Discord with a confirmed unused signup token",()=>{
 assert.match(web,/body\.discordDmToken==null/);
 assert.match(web,/validateDiscordDmSignupToken\(discordDmToken\)/);
 assert.match(web,/DISCORD_DM_TOKEN_INVALID/);
 assert.match(web,/PUP_DISCORD_ALREADY_LINKED/);
 const redeem=web.slice(
  web.indexOf("async function redeemDiscordDmSignupToken"),
  web.indexOf("// Web signup is for NEW identities only"));
 // Atomic single-use claim, link only while unlinked, rollback.
 assert.match(redeem,/\.is\("signup_token_used_at",null\)/);
 assert.match(redeem,/\.is\("discord_user_id",null\)/);
 assert.match(redeem,/discord_user_id:null/);
 for(const table of ["pup_accounts","pup_web_auth_links","pupeye_players"])
  assert.match(redeem,new RegExp('"'+table+'"'));
 // Normal signup fields/password are still required.
 assert.match(web,/required\(body\.password/);
});

test("auth-log notify: Discord DM method, confirmed flows only",()=>{
 const hook=read("supabase/functions/_shared/auth-discord-webhook.ts");
 assert.match(hook,/'discord_dm'/);
 assert.match(hook,/\*\*Method:\*\*|n\.provider==='discord_dm'\?'Discord DM'/);
 assert.match(web,/provider:"discord_dm"/);
 assert.match(web,/scheduleDmAuthNotify\(\{req,origin,status:"success"/);
 // Start handlers never notify: probes/decoys stay silent.
 const starts=web.slice(web.indexOf("async function discordDmSigninStart"),
  web.indexOf("async function discordDmSignupStatus"));
 assert.doesNotMatch(
  starts.slice(0,starts.indexOf("async function discordDmSigninStatus")),
  /scheduleDmAuthNotify/);
});

test("migration: dedicated service-role-only challenge table",()=>{
 assert.match(migration,
  /create table if not exists public\.paw_id_dm_signin_challenges/);
 assert.match(migration,/purpose in \('signin','signup'\)/);
 assert.match(migration,/browser_token_hash text not null/);
 assert.match(migration,/bot_verification_id bigint/);
 assert.match(migration,/signup_token_hash/);
 assert.match(migration,/enable row level security/);
 assert.match(migration,
  /revoke all on public\.paw_id_dm_signin_challenges from public, anon, authenticated/);
 assert.match(migration,/grant all on public\.paw_id_dm_signin_challenges to service_role/);
});

test("verified state persists on account for all DM purposes",()=>{
 const web=readFileSync(new URL(
  "../supabase/functions/paw-id-auth/web.ts",import.meta.url),"utf8");
 const mig=readFileSync(new URL(
  "../supabase/migrations/20261231190000_paw_id_discord_dm_verified.sql",
  import.meta.url),"utf8");
 assert.match(mig,/alter table puppy_accounts\.pup_accounts/);
 assert.match(mig,/discord_dm_verified_at timestamptz/);
 assert.match(mig,/create or replace view public\.pup_accounts/);
 assert.match(mig,/create or replace view public\.paw_ids/);
 assert.match(web,/async function recordDiscordDmVerified/);
 assert.match(web,/recordDiscordDmVerified\(\s*account\.id,account\.discord_user_id,"signin"\)/);
 assert.match(web,/recordDiscordDmVerified\(account\.id,discordId,"signup"\)/);
 assert.match(web,/account\.discord_user_id,"account",verifiedAt\)/);
 // status API exposes it only while the verified ID is still linked
 assert.match(web,/discordDmVerifiedAt:account\.discord_user_id&&/);
 assert.match(web,/discord_dm_verified_discord_user_id/);
});
