import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {SESSION_CHOICES,DEFAULT_SESSION_CHOICE,normalizeSessionChoice}
 from "../src/lib/sessionDuration.js";
import {createEncryptedAuthStorage} from "../src/account/authStorage.js";

const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");

test("session choices are public + 1/7/30/365 days, default 30",()=>{
 assert.deepEqual(SESSION_CHOICES.map(c=>c.value),["public","1","7","30","365"]);
 assert.equal(DEFAULT_SESSION_CHOICE,"30");
 assert.equal(normalizeSessionChoice("public"),"public");
 assert.equal(normalizeSessionChoice(7),"7");
 assert.equal(normalizeSessionChoice("999"),"30");
 assert.equal(normalizeSessionChoice(null),"30");
 assert.match(SESSION_CHOICES[0].label,/Public computer \/ library — remove token instantly/);
});

test("public mode stores token in sessionStorage only, never persistent",async()=>{
 const persistent=new Map(),ephemeral=new Map();
 const store=m=>({
  getItem:k=>m.get(k)??null,
  setItem:(k,v)=>m.set(k,v),
  removeItem:k=>m.delete(k)
 });
 let publicMode=false;
 const storage=createEncryptedAuthStorage({
  storage:store(persistent),ephemeralStorage:store(ephemeral),
  publicMode:()=>publicMode,
  cryptoApi:globalThis.crypto,
  keyProvider:()=>globalThis.crypto.subtle.generateKey(
   {name:"AES-GCM",length:256},false,["encrypt","decrypt"])
 });
 await storage.setItem("sb-auth-token","persistent-session");
 assert.equal(persistent.size,1);
 publicMode=true;
 await storage.setItem("sb-auth-token","public-session");
 assert.equal(persistent.size,0,"persistent copy removed in public mode");
 assert.equal(ephemeral.size,1);
 assert.equal(await storage.getItem("sb-auth-token"),"public-session");
 publicMode=false;
 assert.equal(await storage.getItem("sb-auth-token"),null,
  "public token is not readable from persistent storage");
 await storage.removeItem("sb-auth-token");
 assert.equal(ephemeral.size,0);
});

test("server enforces chosen expiry and public close grace",()=>{
 const edge=read("../supabase/functions/pup-web-auth/index.ts");
 assert.match(edge,/SESSION_DAY_CHOICES=new Set\(\[1,7,30,365\]\)/);
 assert.match(edge,/PUBLIC_SESSION_MS=4\*60\*60\*1000/);
 assert.match(edge,/body\.action==="sessions-duration"/);
 assert.match(edge,/body\.action==="session-close-beacon"/);
 assert.match(edge,/session_expires_at/);
 assert.match(edge,/PUBLIC_CLOSE_GRACE_MS=60\*1000/);
 // Expired chosen window revokes and requires sign-in again.
 assert.match(edge,/revokeAuthSessions\(token,"global"\)/);
 // Sign-in paths apply the choice.
 assert.match(edge,/parseSessionChoice\(body\.sessionChoice\)\|\|\{public:false,days:30\}/);
});

test("dedicated post-auth screen and sessions settings expose the choice",()=>{
 const gate=read("../src/game/web/AccountGate.jsx");
 const flow=read("../src/account/AuthFlow.jsx");
 assert.match(flow,/Stay signed in for/);
 assert.match(flow,/SESSION_CHOICES\.map/);
 assert.match(flow,/do not use 30 days or 1 year there/);
 assert.match(gate,/session-close-beacon/);
 assert.match(gate,/StaySignedInScreen/);
 // No session-length dropdown/card on the sign-in or register screens.
 assert.doesNotMatch(gate,/pup-session-choice/);
 const register=read("../src/account/WebRegister.jsx");
 assert.doesNotMatch(register,/reg-session-choice/);
 const dashboard=read("../src/account/AccountDashboard.jsx");
 assert.match(dashboard,/account-session-choice/);
 assert.match(dashboard,/Sign out & remove token now/);
 // Dashboard delegates to the shared conversion (which calls
 // sessions-duration); its old inline flip-then-refresh silently
 // failed on mode changes.
 assert.match(dashboard,/applySessionChoice\(client,selectedChoice\)/);
 assert.doesNotMatch(dashboard,/auth\.refreshSession\(\)/);
});

test("migration adds policy columns without expiring existing sessions",()=>{
 const sql=read("../supabase/migrations/20261217193000_session_duration_choice.sql");
 assert.match(sql,/add column if not exists session_expires_at timestamptz/);
 assert.match(sql,/session_duration_days in \(1,7,30,365\)/);
 assert.doesNotMatch(sql,/update .*pup_web_sessions/i);
});
