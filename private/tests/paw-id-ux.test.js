import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("sign-up tells the player when the Discord DM link failed and offers a retry",()=>{
 const register=read("src/account/WebRegister.jsx");
 assert.match(register,/discordDmToken!==null&&result\.discordLinked===false/);
 assert.match(register,/signupDiscordLinkFailed:discordLinkFailed/);
 assert.match(register,/DISCORD_LINK_FAILED_MESSAGE/);
 const gate=read("src/game/web/AccountGate.jsx");
 assert.match(gate,/account\?\.signupDiscordLinkFailed/);
 assert.match(gate,/paw-id-discord-link-failed/);
 assert.match(gate,/href="\/account#discord-account"/);
 const dashboard=read("src/account/AccountDashboard.jsx");
 assert.match(dashboard,/discordLinkRetry&&!profile\.discordUserId/);
 assert.match(dashboard,/Link Discord account<\/strong> below to try again/);
 // Regression (CRASH-20270101-0930-SFP3): the retry state must be declared
 // in AccountDashboard, the component that renders it — not AccountSessions.
 const dashboardFn=dashboard.slice(dashboard.indexOf("function AccountDashboard()"));
 assert.match(dashboardFn,/const \[discordLinkRetry,setDiscordLinkRetry\]=useState/);
 assert.match(dashboardFn,/const dismissDiscordLinkRetry=/);
 const sessionsFn=dashboard.slice(dashboard.indexOf("function AccountSessions"),dashboard.indexOf("function AccountSection"));
 assert.doesNotMatch(sessionsFn,/discordLinkRetry/);
});

test("sign-up validation errors are inline, announced, and move focus to the field",()=>{
 const register=read("src/account/WebRegister.jsx");
 assert.match(register,/showFieldErrors\(errors\)/);
 assert.match(register,/el\?\.focus\?\.\(\)/);
 for(const id of ["reg-name-error","reg-pass-error","reg-confirm-status","reg-email-error","reg-terms-error"])
  assert.ok(register.includes(id),id);
 assert.match(register,/aria-invalid=\{fieldErrors\.username\?"true":undefined\}/);
 assert.match(register,/Passwords match\./);
 assert.match(register,/aria-busy=\{busy\?"true":undefined\}/);
});

test("sign-in shows missing-field errors inline and focuses the field",()=>{
 const gate=read("src/game/web/AccountGate.jsx");
 assert.match(gate,/setLoginFieldErrors\(missing\)/);
 assert.match(gate,/-login-username-error/);
 assert.match(gate,/-login-password-error/);
 assert.match(gate,/autoComplete="current-password"/);
 assert.match(gate,/Signing in…/);
});

test("Discord DM verification ends the wait when the countdown reaches zero and offers a new DM",()=>{
 for(const file of ["src/account/DiscordDmSignup.jsx","src/account/DiscordDmVerify.jsx"]){
  const source=read(file);
  assert.match(source,/secondsLeft>0\)return;/,file);
  assert.match(source,/expired after 10 minutes/,file);
  assert.match(source,/"Send a new DM"/,file);
  assert.doesNotMatch(source,/✓/,file);
 }
 assert.match(read("src/account/DiscordDmSignup.jsx"),/e\.key==="Enter"/);
});

test("verified DM date is shown in the viewer's own time zone",async()=>{
 const {formatDmVerifiedDate}=await import("../src/lib/discordDmVerify.js");
 const previous=process.env.TZ;
 try{
  process.env.TZ="UTC";
  assert.equal(formatDmVerifiedDate("2027-01-01T02:05:00Z"),"Jan 1, 2027, 2:05 AM");
  process.env.TZ="America/Los_Angeles";
  assert.equal(formatDmVerifiedDate("2027-01-01T02:05:00Z"),"Dec 31, 2026, 6:05 PM");
 }finally{
  if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;
 }
});
