import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("sign-in error dialog shows the real error, not a generic replacement",()=>{
 const gate=read("src/game/web/AccountGate.jsx");
 // The old dialog had a ternary whose two branches were the same generic
 // string, so every specific catalog message was thrown away on screen.
 assert.doesNotMatch(gate,/error==="Pup Account verification could not complete/);
 assert.match(gate,/Sign-in could not complete/);
 assert.match(gate,/Server error — please try again shortly/);
 // Help link and support ref appear in the shared pop-up as well as inline.
 const flow=read("src/account/AuthFlow.jsx");
 assert.match(flow,/AuthErrorPopup/);
 assert.match(flow,/Support ref:/);
 assert.ok((gate.match(/Support ref:/g)||[]).length>=1);
 assert.ok((gate.match(/puppyAuthHelp\(errorCode\)/g)||[]).length>=1);
 assert.match(gate,/AuthErrorPopup/);
 // Create account uses the same pop-up component.
 const register=read("src/account/WebRegister.jsx");
 assert.match(register,/AuthErrorPopup/);
 assert.match(register,/Create account could not complete/);
});

test("a session ended by the one-session rule explains itself on the sign-in form",()=>{
 const gate=read("src/game/web/AccountGate.jsx");
 assert.match(gate,/You were signed out\. Pup Accounts have one session at a time/);
 assert.match(gate,/removing this session from your account page/);
 assert.match(gate,/setSessionEnded\(true\)/);
 // The notice is only for the auth-required rejection of a stored session,
 // not for visitors who were never signed in.
 assert.match(gate,/code==="PUP_AUTH_REQUIRED"\|\|code==="PUP_ACCOUNT_SESSION_REQUIRED"/);
});

test("registration errors use the catalog and carry help + support ref",()=>{
 const register=read("src/account/WebRegister.jsx");
 for(const code of ["PUP_USERNAME_INVALID","PUP_PASSWORD_COMPLEXITY_REQUIRED",
  "PUP_CONTACT_EMAIL_INVALID","PUP_LEGAL_ACCEPTANCE_REQUIRED","PUP_SIGNUP_UNAVAILABLE"])
  assert.match(register,new RegExp(code));
 assert.match(register,/puppyAuthHelp\(messageCode\)/);
 assert.match(register,/Support ref: \{\(getActivitySessionId\(\)\|\|""\)\.slice\(0,8\)\}/);
 assert.match(register,/one session at a time/);
 // The old hardcoded validation strings that drifted from the catalog are gone.
 assert.doesNotMatch(register,/Username must be 3–20 letters, numbers, underscores or hyphens\./);
 assert.doesNotMatch(register,/Enter a valid optional support email\./);
});

test("Discord registration errors use the catalog and carry help + support ref",()=>{
 const form=read("src/account/DiscordSignupForm.jsx");
 assert.match(form,/puppyAuthMessage\("PUP_USERNAME_INVALID"\)/);
 assert.match(form,/puppyAuthMessage\("PUP_LEGAL_ACCEPTANCE_REQUIRED"\)/);
 assert.match(form,/puppyAuthHelp\(messageCode\)/);
 assert.match(form,/Support ref:/);
 assert.match(form,/one session at a time/);
});
