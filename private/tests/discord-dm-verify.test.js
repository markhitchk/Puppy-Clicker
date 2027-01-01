import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dmVerifyErrorMessage,dmVerifyPollDelay,normalizeDmVerifyStatus,
 dmVerifySecondsLeft,formatDmVerifyCountdown} from '../src/lib/discordDmVerify.js';

const dashboard=readFileSync(new URL('../src/account/AccountDashboard.jsx',import.meta.url),'utf8');
const card=readFileSync(new URL('../src/account/DiscordDmVerify.jsx',import.meta.url),'utf8');

test('dm verify error mapping is plain and specific',()=>{
 assert.match(dmVerifyErrorMessage('DISCORD_NOT_LINKED'),/Link your Discord account first/);
 assert.match(dmVerifyErrorMessage('DM_FAILED'),/allow direct messages/);
 assert.match(dmVerifyErrorMessage('VERIFY_RATE_LIMITED'),/Too many/);
 assert.match(dmVerifyErrorMessage('RATE_LIMITED'),/Too many/);
 assert.match(dmVerifyErrorMessage('PAW_BOT_UNAVAILABLE'),/temporarily unavailable/);
 assert.match(dmVerifyErrorMessage('WHATEVER'),/Please try again/);
});
test('dm verify polling backs off from 2s',()=>{
 assert.equal(dmVerifyPollDelay(0),2000);
 assert.equal(dmVerifyPollDelay(2),2000);
 assert.ok(dmVerifyPollDelay(3)>2000);
 assert.equal(dmVerifyPollDelay(99),5000);
});
test('dm verify status + countdown helpers',()=>{
 assert.equal(normalizeDmVerifyStatus({status:'confirmed'}),'confirmed');
 assert.equal(normalizeDmVerifyStatus({status:'expired'}),'expired');
 assert.equal(normalizeDmVerifyStatus({status:'pending'}),'pending');
 assert.equal(normalizeDmVerifyStatus({}),'unknown');
 const now=Date.parse('2027-01-01T00:00:00Z');
 assert.equal(dmVerifySecondsLeft('2027-01-01T00:10:00Z',now),600);
 assert.equal(dmVerifySecondsLeft('2026-12-31T23:59:00Z',now),0);
 assert.equal(dmVerifySecondsLeft(null,now),null);
 assert.equal(formatDmVerifyCountdown(600),'10:00');
 assert.equal(formatDmVerifyCountdown(65),'1:05');
});
test('account page mounts the DM verify card without bot secrets',()=>{
 assert.match(dashboard,/DiscordDmVerify/);
 assert.match(card,/Verify with Discord DM/);
 assert.match(card,/discord-dm-verify-start/);
 assert.match(card,/discord-dm-verify-status/);
 assert.match(card,/aria-live="polite"/);
 assert.doesNotMatch(card+dashboard,/apps\.bot-hosting\.cloud|X-Paw-Secret|PAW_BOT_API_SECRET/);
});

const gate=readFileSync(new URL('../src/game/web/AccountGate.jsx',import.meta.url),'utf8');
const signin=readFileSync(new URL('../src/account/DiscordDmSignIn.jsx',import.meta.url),'utf8');
const register=readFileSync(new URL('../src/account/WebRegister.jsx',import.meta.url),'utf8');
const signup=readFileSync(new URL('../src/account/DiscordDmSignup.jsx',import.meta.url),'utf8');
test('sign-in screen has NO Discord DM sign-in (verify only)',()=>{
 assert.doesNotMatch(gate,/DiscordDmSignIn/);
 assert.doesNotMatch(gate,/Sign in with Discord DM/);
 assert.doesNotMatch(signin,/discord-dm-signin/);
 assert.match(gate,/Sign in with Discord/); // OAuth remains
 assert.match(gate,/Sign in with a passkey/);
});
test('create account offers optional Discord DM verify, normal signup still required',()=>{
 assert.match(register,/DiscordDmSignup/);
 assert.match(register,/discordDmToken/);
 assert.match(signup,/Verify Discord via DM \(optional\)/);
 assert.match(signup,/discord-dm-signup-start/);
 assert.match(signup,/no account is created|still required|skip/i);
});
test('persisted verified state shows on account page with re-verify',async()=>{
 const {formatDmVerifiedDate}=await import('../src/lib/discordDmVerify.js');
 // Pin the zone so the result does not depend on the machine running the test.
 const previousTz=process.env.TZ;process.env.TZ='UTC';
 try{assert.equal(formatDmVerifiedDate('2027-01-01T02:05:00Z'),'Jan 1, 2027, 2:05 AM');}
 finally{if(previousTz===undefined)delete process.env.TZ;else process.env.TZ=previousTz;}
 assert.equal(formatDmVerifiedDate(null),'');
 assert.equal(formatDmVerifiedDate('junk'),'');
 assert.match(dashboard,/discordDmVerifiedAt/);
 assert.doesNotMatch(dashboard,/Verified via Discord DM<\/strong>/); // badge lives under 2 · Verify, not the collapsed header
 assert.match(dashboard,/<h3>2 · Verify<\/h3>[\s\S]*?<DiscordDmVerify/);
 assert.match(card,/Verified via Discord DM/);
 assert.match(card,/Re-verify with Discord DM/);
 assert.match(card,/initialVerifiedAt/);
});
test('verified badge on create-account after confirm only',()=>{
 assert.match(signup,/Verified via Discord DM/);
 assert.match(signup,/discordDmVerifiedAt/);
});

test('DM verify advances step bar to 2 · Verify with badge under it',()=>{
 const gate=readFileSync(new URL('../src/game/web/AccountGate.jsx',import.meta.url),'utf8');
 const flow=readFileSync(new URL('../src/account/AuthFlow.jsx',import.meta.url),'utf8');
 assert.match(gate,/dmVerify\.phase==="waiting"[\s\S]*?\?2:1/);
 assert.match(gate,/<AuthStepBar[\s\S]*?dmVerify\.phase==="confirmed"[\s\S]*?fa-check[\s\S]*?\{dmVerify\.message\}/);
 assert.doesNotMatch(gate,/DiscordDmSignIn/); // verify only, never DM sign-in
 assert.match(flow,/"1 · Sign in","2 · Verify","3 · Session"/);
 assert.match(signup,/onPhaseChange/);
 assert.match(register,/onDmPhaseChange/);
});
