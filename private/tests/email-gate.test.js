import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {needsVerifiedEmail,hasVerifiedEmail,verifiedRecoveryEmail,
 emailGateReleased,suggestedGateEmail,resendCooldownSeconds,
 canResendVerification,EMAIL_RESEND_COOLDOWN_MS}
 from "../src/lib/emailGate.js";
import {sendRequiredEmailVerification,requiredEmailErrorMessage}
 from "../src/lib/emailVerification.js";

const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");

test("unverified accounts are gated, verified accounts pass",()=>{
 assert.equal(needsVerifiedEmail({status:"VERIFIED"}),true);
 assert.equal(needsVerifiedEmail({status:"VERIFIED",
  recoveryEmail:null}),true);
 assert.equal(needsVerifiedEmail({status:"VERIFIED",
  recoveryEmail:"pup@example.com"}),false);
 assert.equal(hasVerifiedEmail({status:"VERIFIED",
  recoveryEmail:" Pup@Example.com "}),true);
 assert.equal(verifiedRecoveryEmail({recoveryEmail:"PUP@example.com"}),
  "pup@example.com");
 // No loaded account: never gate (guest/demo/signed-out pass).
 assert.equal(needsVerifiedEmail(null),false);
 assert.equal(needsVerifiedEmail(undefined),false);
});

test("absent status is treated as verified; other statuses are not email-gated",()=>{
 // Older account shapes omit status (AccountDashboard convention).
 assert.equal(needsVerifiedEmail({username:"pup"}),true);
 assert.equal(needsVerifiedEmail({username:"pup",
  recoveryEmail:"pup@example.com"}),false);
 // Banned/review standing screens keep precedence.
 assert.equal(needsVerifiedEmail({status:"BANNED"}),false);
 assert.equal(needsVerifiedEmail({status:"REVIEW"}),false);
 assert.equal(needsVerifiedEmail({status:"BANNED",
  recoveryEmail:null}),false);
});

test("synthetic and contact-only emails never pass the gate",()=>{
 for(const recoveryEmail of [
  "pup-web-x@accounts.puppyclicker.invalid",
  "cat-web-x@accounts.kittyclicker.invalid",
  "not-an-email","",null])
  assert.equal(needsVerifiedEmail({status:"VERIFIED",recoveryEmail}),
   true,String(recoveryEmail));
 // A support contact or Discord profile email is unverified.
 assert.equal(needsVerifiedEmail({status:"VERIFIED",
  contactEmail:"pup@example.com"}),true);
 assert.equal(needsVerifiedEmail({status:"VERIFIED",
  discordProfile:{email:"pup@example.com"}}),true);
 // ...but they prefill the card.
 assert.equal(suggestedGateEmail({contactEmail:"Pup@Example.com"}),
  "pup@example.com");
 assert.equal(suggestedGateEmail(
  {discordProfile:{email:"disc@example.com"}}),"disc@example.com");
 assert.equal(suggestedGateEmail({}),"");
});

test("recheck releases only on a fresh verified account",()=>{
 assert.equal(emailGateReleased({status:"VERIFIED",
  recoveryEmail:"pup@example.com"}),true);
 assert.equal(emailGateReleased({status:"VERIFIED",
  contactEmail:"pup@example.com"}),false);
 assert.equal(emailGateReleased(null),false);
 assert.equal(emailGateReleased(undefined),false);
 // Standing change alone (ban/review) is not an email release.
 assert.equal(emailGateReleased({status:"BANNED"}),false);
});

test("resend cooldown is 60 seconds",()=>{
 assert.equal(EMAIL_RESEND_COOLDOWN_MS,60000);
 const sentAt=1000000;
 assert.equal(resendCooldownSeconds(sentAt,sentAt),60);
 assert.equal(resendCooldownSeconds(sentAt,sentAt+30000),30);
 assert.equal(resendCooldownSeconds(sentAt,sentAt+59999),1);
 assert.equal(resendCooldownSeconds(sentAt,sentAt+60000),0);
 assert.equal(canResendVerification(sentAt,sentAt+1000),false);
 assert.equal(canResendVerification(sentAt,sentAt+61000),true);
 assert.equal(canResendVerification(0),true);
 assert.equal(canResendVerification(null),true);
});

test("gate send uses updateUser and required wording, never throws",async()=>{
 const calls=[];
 const client={auth:{updateUser:async(...args)=>{
  calls.push(args);return {error:null};}}};
 const sent=await sendRequiredEmailVerification(client," Pup@Example.com ");
 assert.equal(sent.status,"sent");
 assert.equal(sent.email,"pup@example.com");
 assert.match(sent.message,/verification link/);
 assert.doesNotMatch(sent.message,/keep playing|optional/i);
 assert.deepEqual(calls,[[{email:"pup@example.com"},
  {emailRedirectTo:"https://puppy-clicker.vercel.app/recovery"}]]);
 const invalid=await sendRequiredEmailVerification(client,"nope");
 assert.equal(invalid.status,"failed");
 assert.equal(invalid.reason,"invalid-email");
 assert.equal(calls.length,1);
 // Generic already-in-use: no enumeration beyond updateUser.
 const taken=await sendRequiredEmailVerification(
  {auth:{updateUser:async()=>({error:{code:"email_exists"}})}},
  "pup@example.com");
 assert.equal(taken.reason,"already-in-use");
 assert.match(taken.message,/different address/);
 assert.doesNotMatch(taken.message,/another account/);
 const limited=await sendRequiredEmailVerification(
  {auth:{updateUser:async()=>({error:{status:429}})}},"pup@example.com");
 assert.equal(limited.reason,"rate-limited");
 assert.match(limited.message,/limited right now/);
 assert.match(requiredEmailErrorMessage("unavailable"),
  /could not be sent/);
});

test("gate is wired: Verify step, restored sessions, escapes",()=>{
 const gate=read("../src/game/web/AccountGate.jsx");
 const flow=read("../src/account/AuthFlow.jsx");
 const card=read("../src/account/RequiredEmailGate.jsx");
 assert.match(gate,/needsVerifiedEmail\(pupAccount\)/);
 assert.match(gate,/emailGateRequired/);
 // Banned/review precedence: standing screens render before the
 // email gate is even computed.
 assert.ok(gate.indexOf('pupAccount?.status==="BANNED"')
  <gate.indexOf("const emailGateRequired"));
 assert.ok(gate.indexOf('pupAccount?.status==="REVIEW"')
  <gate.indexOf("const emailGateRequired"));
 // Stay/Done unreachable while unverified.
 assert.match(gate,/doneInfo&&!emailGateRequired/);
 assert.match(gate,/stayBusy\|\|emailGateRequired/);
 // Recheck force-refreshes and updates gate state.
 assert.match(gate,/verifyPuppySession\(client,\{force:true\}\)/);
 assert.match(gate,/setPupAccount\(account\)/);
 // Verify step: email card above Discord children, Continue and
 // Skip-Discord disabled while required.
 const verifyStep=flow.slice(flow.indexOf("export function VerifyStep"),
  flow.indexOf("const SESSION_CONSEQUENCES"));
 assert.ok(verifyStep.indexOf("{emailRequired?emailGate:null}")
  <verifyStep.indexOf("{children}"),
  "email card renders above the Discord DM card");
 assert.match(verifyStep,/disabled=\{emailRequired\}/);
 assert.match(verifyStep,/Skip Discord DM for now/);
 assert.doesNotMatch(verifyStep,/Email.*coming soon/);
 // Card: required copy, resend cooldown, recheck, escapes.
 assert.match(card,/Add your email/);
 assert.match(card,/Verify your email/);
 assert.match(card,/required\s*\n?\s*for every Paw ID/);
 assert.match(card,/I verified — check again/);
 assert.match(card,/Resend verification link/);
 assert.match(card,/href="\/recovery"/);
 assert.match(card,/Sign out/);
 assert.match(card,/role="status"/);
 assert.match(card,/role="alert"/);
 assert.match(card,/htmlFor="pawid-required-email"/);
 // Registration collects a required email on both paths.
 const register=read("../src/account/WebRegister.jsx");
 assert.match(register,/Email address \(required\)/);
 assert.doesNotMatch(register,/recovery email \(optional\)/);
 const discord=read("../src/account/DiscordSignupForm.jsx");
 assert.doesNotMatch(discord,/Email remains optional/);
 assert.doesNotMatch(discord,/useDiscordEmail,setUseDiscordEmail/);
 assert.match(discord,/discord-signup-email/);
});
