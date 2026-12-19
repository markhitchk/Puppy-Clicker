import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {markPendingSessionChoice,pendingSessionChoice,clearPendingSessionChoice,
 isPublicSessionMode,setPublicSessionMode} from "../src/lib/sessionDuration.js";

const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
function fakeStorage(){
 const map=new Map();
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),
  removeItem:k=>map.delete(k),key:i=>[...map.keys()][i]??null,
  get length(){return map.size;}};
}

test("pending session-choice marker lives with the tab session",()=>{
 const previous=globalThis.sessionStorage;
 globalThis.sessionStorage=fakeStorage();
 try{
  assert.equal(pendingSessionChoice(),null);
  markPendingSessionChoice("signin");
  assert.equal(pendingSessionChoice().context,"signin");
  setPublicSessionMode(true);
  assert.equal(isPublicSessionMode(),true);
  clearPendingSessionChoice();
  assert.equal(pendingSessionChoice(),null);
 }finally{
  if(previous===undefined)delete globalThis.sessionStorage;
  else globalThis.sessionStorage=previous;
 }
});

test("stepped flow: Continue skips disabled verify to dedicated Stay screen",()=>{
 const gate=read("../src/game/web/AccountGate.jsx");
 const flow=read("../src/account/AuthFlow.jsx");
 assert.match(gate,/AuthStepBar step=\{1\}/);
 assert.match(gate,/Continue goes straight to/);
 assert.match(gate,/verification is coming soon and is skipped for now/);
 assert.match(flow,/1 · Sign in/);
 assert.match(flow,/2 · Verify/);
 assert.match(flow,/3 · Session/);
 // Verify component exists disabled and is never routed in the gate.
 assert.match(flow,/VerifyComingSoon/);
 assert.match(flow,/Coming soon · disabled for now/);
 assert.doesNotMatch(gate,/VerifyComingSoon/);
 // Dedicated screen blocks the app while the marker is armed.
 assert.match(gate,/pendingChoice\|\|doneInfo/);
 assert.match(gate,/StaySignedInScreen/);
 assert.match(gate,/SignedInDone/);
 assert.match(flow,/Continue · /);
 assert.match(flow,/Public mode is on/);
 assert.match(flow,/one session at a time/);
});

test("fresh auth starts provisional-public; confirm applies the choice",()=>{
 const oauth=read("../src/game/web/puppyOAuth.js");
 assert.match(oauth,/markPendingSessionChoice\("signin"\)/);
 assert.match(oauth,/markPendingSessionChoice\("discord"\)/);
 assert.match(oauth,/applySessionChoice/);
 assert.match(oauth,/sessions-duration/);
 assert.match(oauth,/refreshSession\(\)/);
 // No pre-auth choice is sent or remembered anymore.
 assert.doesNotMatch(oauth,/rememberSessionChoice\(choice\);\n localStorage\.setItem\(PENDING_KEY/);
 const register=read("../src/account/WebRegister.jsx");
 assert.match(register,/markPendingSessionChoice\("register"\)/);
 assert.doesNotMatch(register,/sessionChoice,/);
 const discordSignup=read("../src/account/DiscordSignupForm.jsx");
 assert.match(discordSignup,/markPendingSessionChoice\("register-discord"\)/);
 const recovery=read("../src/game/web/recoveryCallback.js");
 assert.match(recovery,/markPendingSessionChoice\('recovery'\)/);
});

test("shared error pop-up on sign-in, create account and Discord paths",()=>{
 const flow=read("../src/account/AuthFlow.jsx");
 assert.match(flow,/role="alertdialog"/);
 assert.match(flow,/Support ref:/);
 for(const file of ["../src/game/web/AccountGate.jsx",
  "../src/account/WebRegister.jsx","../src/account/DiscordSignupForm.jsx"]){
  const source=read(file);
  assert.match(source,/AuthErrorPopup/,file);
  assert.match(source,/Server error — please try again shortly/,file);
 }
 const gate=read("../src/game/web/AccountGate.jsx");
 assert.match(gate,/Sign-in could not complete/);
 assert.match(gate,/secondaryLabel="Recover account"/);
 const register=read("../src/account/WebRegister.jsx");
 assert.match(register,/Create account could not complete/);
 assert.match(register,/Try a different username/);
 // Inline validation stays inline.
 assert.match(register,/Passwords do not match\./);
});

test("Discord button is blurple with the real logo; register fields kept",()=>{
 const flow=read("../src/account/AuthFlow.jsx");
 assert.match(flow,/pup-discord-blurple/);
 assert.match(flow,/DiscordLogoIcon/);
 const css=read("../src/styles/shared/account.css");
 assert.match(css,/\.pup-discord-blurple\{[^}]*background:#5865f2/);
 const register=read("../src/account/WebRegister.jsx");
 for(const expected of [/Generate username/,/Generate strong password/,
  /Confirm password/,/Support contact email/,/JoinSourceFields/,
  /Terms of Use/,/Privacy Policy/,/Register with Discord/,
  /Discord DM verification codes/])
  assert.match(register,expected);
 assert.doesNotMatch(register,/13 or older/);
});

test("recovery and account security reflect the coming-soon verify step",()=>{
 const recovery=read("../src/account/RecoveryPage.jsx");
 assert.match(recovery,/AuthStepBar/);
 assert.match(recovery,/Recover with Discord/);
 assert.match(recovery,/StaySignedInScreen/);
 const dashboard=read("../src/account/AccountDashboard.jsx");
 assert.match(dashboard,/Security — verification codes/);
 assert.match(dashboard,/Coming soon/);
 assert.match(dashboard,/Discord DM/);
});
