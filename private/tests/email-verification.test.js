import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {EMAIL_VERIFICATION_REDIRECT,normalizeContactEmail,
 signupEmailVerificationPlan,emailVerificationErrorKind,
 emailVerificationErrorMessage,startSignupEmailVerification,
 emailVerificationCanResend} from "../src/lib/emailVerification.js";

const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
function fakeClient(result={error:null}){
 const calls=[];
 return {calls,auth:{updateUser:async(...args)=>{
  calls.push(args);
  if(result instanceof Error)throw result;
  return result;
 }}};
}

test("verification only triggers for a usable sign-up email with a session",()=>{
 assert.deepEqual(signupEmailVerificationPlan({email:" Pup@Example.com "}),
  {action:"send",reason:"send",email:"pup@example.com"});
 // No email given: skip gracefully, no nagging.
 assert.deepEqual(signupEmailVerificationPlan({email:""}),
  {action:"skip",reason:"no-email",email:null});
 assert.deepEqual(signupEmailVerificationPlan({email:null}),
  {action:"skip",reason:"no-email",email:null});
 assert.deepEqual(signupEmailVerificationPlan({}),
  {action:"skip",reason:"no-email",email:null});
 // Invalid or internal synthetic addresses never get mailed.
 for(const email of ["not-an-email","a@b","pup-web-x@accounts.puppyclicker.invalid"])
  assert.equal(signupEmailVerificationPlan({email}).reason,"invalid-email",email);
 // No session yet (auto sign-in failed): cannot send from the client.
 assert.deepEqual(
  signupEmailVerificationPlan({email:"pup@example.com",hasSession:false}),
  {action:"skip",reason:"no-session",email:"pup@example.com"});
 // Already the verified recovery/Auth email: nothing to do.
 assert.equal(signupEmailVerificationPlan({email:"pup@example.com",
  recoveryEmail:"PUP@example.com"}).reason,"already-verified");
 assert.equal(signupEmailVerificationPlan({email:"pup@example.com",
  currentEmail:"pup@example.com"}).reason,"already-verified");
 // Synthetic current email does not count as verified.
 assert.equal(signupEmailVerificationPlan({email:"pup@example.com",
  currentEmail:"pup-web-x@accounts.puppyclicker.invalid"}).action,"send");
 assert.equal(normalizeContactEmail("  "),null);
});

test("auto-send uses the recovery enrollment mechanism and redirect",async()=>{
 const client=fakeClient();
 const result=await startSignupEmailVerification(client,"Pup@Example.com");
 assert.equal(result.status,"sent");
 assert.equal(result.email,"pup@example.com");
 assert.match(result.message,/Check your inbox/);
 assert.match(result.message,/required for every Paw ID/);
 assert.match(result.message,/password-reset links/);
 assert.doesNotMatch(result.message,/keep playing/);
 assert.deepEqual(client.calls,[[{email:"pup@example.com"},
  {emailRedirectTo:EMAIL_VERIFICATION_REDIRECT}]]);
 assert.equal(EMAIL_VERIFICATION_REDIRECT,
  "https://puppy-clicker.vercel.app/recovery");
});

test("no-email and already-verified sign-ups send nothing",async()=>{
 for(const [email,options] of [["",{}],[null,{}],
   ["pup@example.com",{recoveryEmail:"pup@example.com"}]]){
  const client=fakeClient();
  const result=await startSignupEmailVerification(client,email,options);
  assert.equal(result.status,"skipped");
  assert.equal(result.message,"");
  assert.equal(client.calls.length,0);
 }
});

test("verification failure never fails sign-up and explains itself",async()=>{
 const cases=[
  [{code:"email_exists",message:"already registered"},"already-in-use",
   /already used by another account/],
  [{code:"user_already_exists"},"already-in-use",/already used/],
  [{status:429,code:"over_email_send_rate_limit"},"rate-limited",
   /limited right now/],
  [{message:"Email rate limit exceeded"},"rate-limited",/limited/],
  [{code:"validation_failed",message:"invalid email"},"invalid-email",
   /does not look like a valid email/],
  [{code:"unexpected_failure",message:"boom"},"unavailable",
   /could not be sent/]
 ];
 for(const [error,kind,pattern] of cases){
  const client=fakeClient({error});
  // Resolves (never rejects): sign-up success is preserved.
  const result=await startSignupEmailVerification(client,"pup@example.com");
  assert.equal(result.status,"failed",kind);
  assert.equal(result.reason,kind);
  assert.match(result.message,/Your Paw ID is ready/);
  assert.match(result.message,pattern);
  assert.doesNotMatch(result.message,/boom|unexpected_failure/);
 }
 // A thrown error and a missing client are handled the same way.
 const thrown=await startSignupEmailVerification(
  fakeClient(new Error("network down")),"pup@example.com");
 assert.equal(thrown.status,"failed");
 assert.doesNotMatch(thrown.message,/network down/);
 const noClient=await startSignupEmailVerification(null,"pup@example.com");
 assert.equal(noClient.status,"failed");
 assert.equal(emailVerificationErrorKind({status:429}),"rate-limited");
 assert.match(emailVerificationErrorMessage("already-in-use","a@b.co"),
  /a@b\.co/);
});

test("resend is offered except when it cannot help",async()=>{
 const sent=await startSignupEmailVerification(fakeClient(),"pup@example.com");
 assert.equal(emailVerificationCanResend(sent),true);
 // Resend is the same updateUser call again.
 const client=fakeClient();
 const resent=await startSignupEmailVerification(client,sent.email);
 assert.equal(resent.status,"sent");
 assert.equal(client.calls.length,1);
 for(const [result,expected] of [
  [{status:"failed",reason:"rate-limited",email:"pup@example.com"},true],
  [{status:"failed",reason:"unavailable",email:"pup@example.com"},true],
  [{status:"failed",reason:"already-in-use",email:"pup@example.com"},false],
  [{status:"failed",reason:"invalid-email",email:"pup@example.com"},false],
  [{status:"skipped",reason:"no-email",email:null},false],
  [null,false]])
  assert.equal(emailVerificationCanResend(result),expected,JSON.stringify(result));
});

test("sign-up flows auto-send best-effort and surface the notice",()=>{
 const register=read("../src/account/WebRegister.jsx");
 const discord=read("../src/account/DiscordSignupForm.jsx");
 const gate=read("../src/game/web/AccountGate.jsx");
 // Password sign-up: after session + server verification, before
 // onAuthenticated hands over to the Stay-signed-in screen.
 assert.match(register,/startSignupEmailVerification\(\s*client,enteredEmail/);
 assert.match(register,/signupEmailVerification/);
 assert.ok(register.indexOf("startSignupEmailVerification")
  <register.indexOf("onAuthenticated(data.user,"));
 // Copy no longer claims the address cannot be used for recovery.
 assert.doesNotMatch(register,/not automatic password recovery/);
 assert.match(register,/verification link after sign-up/);
 // Discord sign-up: required email, no opt-in checkbox gate —
 // Discord address when returned, typed address otherwise, and
 // the verification send always runs after creation.
 assert.doesNotMatch(discord,/type="checkbox" checked=\{useDiscordEmail\}/);
 assert.match(discord,/useDiscordEmail:!!discordEmail/);
 assert.match(discord,/await startSignupEmailVerification\(\s*client,enteredEmail/);
 assert.doesNotMatch(discord,/not automatically used for Supabase password recovery/);
 // Gate carries the notice into the required-email card while
 // unverified, and shows it with a resend button once verified.
 assert.match(gate,/setEmailNotice\(account\.signupEmailVerification\)/);
 assert.match(gate,/Resend verification email/);
 assert.match(gate,/emailVerificationCanResend\(emailNotice\)/);
 assert.match(gate,/StaySignedInScreen/);
});

test("recovery copy no longer warns about prior-address confirmation",()=>{
 const recovery=read("../src/account/RecoveryPage.jsx");
 assert.doesNotMatch(recovery,/Confirmation from the prior address/);
 assert.doesNotMatch(recovery,/original email may be required/);
 // Same enrollment mechanism the sign-up auto-send reuses.
 assert.match(recovery,/client\.auth\.updateUser\(\{email\}/);
 assert.match(recovery,/emailRedirectTo:"https:\/\/puppy-clicker\.vercel\.app\/recovery"/);
});
