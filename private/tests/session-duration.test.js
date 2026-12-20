import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {SESSION_CHOICES,DEFAULT_SESSION_CHOICE,normalizeSessionChoice}
 from "../src/lib/sessionDuration.js";
import {createEncryptedAuthStorage} from "../src/account/authStorage.js";
import {persistSessionPolicy,markPublicSessionClosing,parseSessionChoice,
 SessionPolicyUnavailableError}
 from "../supabase/functions/_shared/session-policy.ts";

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
 const policy=read("../supabase/functions/_shared/session-policy.ts");
 assert.match(policy,/SESSION_DAY_CHOICES = new Set\(\[1, 7, 30, 365\]\)/);
 assert.match(policy,/PUBLIC_SESSION_MS = 4 \* 60 \* 60 \* 1000/);
 assert.match(edge,/from "..\/_shared\/session-policy.ts"/);
 assert.match(edge,/body\.action==="sessions-duration"/);
 assert.match(edge,/body\.action==="session-close-beacon"/);
 assert.match(edge,/session_expires_at/);
 assert.match(policy,/PUBLIC_CLOSE_GRACE_MS = 60 \* 1000/);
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

// Fake pup_web_sessions table enforcing the real constraints that bit us:
// user_agent/path/identity_key/browser_session_id NOT NULL and
// unique(browser_session_id, identity_key). supabase-js returns {error}
// instead of throwing, which is how the failure stayed silent.
function fakeSessionsDb(seed=[],{failWrites=false}={}){
 const rows=seed.map(r=>({ended_at:null,session_public:false,
  session_duration_days:null,session_expires_at:null,
  session_close_pending_at:null,...r}));
 let seq=rows.length;
 const matches=(row,conds)=>conds.every(([op,col,val])=>
  op==="eq"?row[col]===val:op==="is"?row[col]===val:true);
 return {rows,from(){
  const q={conds:[],op:"select",payload:null};
  const run=()=>{
   if(q.op==="select"){
    const found=rows.filter(r=>matches(r,q.conds))
     .sort((a,b)=>String(b.last_seen_at).localeCompare(String(a.last_seen_at)));
    return {data:found[0]||null,error:null};
   }
   if(failWrites)return {data:null,error:{code:"XX000",message:"write failed"}};
   if(q.op==="insert"){
    const row={id:"row-"+(++seq),ended_at:null,session_close_pending_at:null,...q.payload};
    for(const col of ["browser_session_id","identity_key","user_agent","path"])
     if(row[col]==null)return {data:null,error:{code:"23502",
      message:`null value in column "${col}" violates not-null constraint`}};
    if(rows.some(r=>r.browser_session_id===row.browser_session_id
      &&r.identity_key===row.identity_key))
     return {data:null,error:{code:"23505",message:"duplicate key"}};
    rows.push(row);return {data:null,error:null};
   }
   const hit=rows.filter(r=>matches(r,q.conds));
   for(const row of hit)Object.assign(row,q.payload);
   return {data:hit.map(r=>({id:r.id})),error:null};
  };
  q.select=()=>q;q.order=()=>q;q.limit=()=>q;
  q.eq=(c,v)=>{q.conds.push(["eq",c,v]);return q;};
  q.is=(c,v)=>{q.conds.push(["is",c,v]);return q;};
  q.update=payload=>{q.op="update";q.payload=payload;return q;};
  q.insert=payload=>{q.op="insert";q.payload=payload;return q;};
  q.maybeSingle=async()=>run();
  q.then=(resolve,reject)=>Promise.resolve(run()).then(resolve,reject);
  return q;
 }};
}
const POLICY_INPUT={browserSessionId:"11111111-1111-4111-8111-111111111111",
 accountId:"22222222-2222-4222-8222-222222222222",authUserId:"33333333-3333-4333-8333-333333333333",
 userAgent:"Mozilla/5.0 Chrome/131 Android",ipAddress:"203.0.113.7",path:"/account"};

test("policy row actually lands with user_agent, ip and 365d expiry",async()=>{
 const db=fakeSessionsDb();
 const now=Date.parse("2026-12-20T12:00:00Z");
 const session=await persistSessionPolicy(db,
  {...POLICY_INPUT,choice:parseSessionChoice("365"),now});
 assert.equal(session.days,365);
 assert.equal(db.rows.length,1);
 const row=db.rows[0];
 assert.equal(row.identity_key,"pup_account:"+POLICY_INPUT.accountId);
 assert.equal(row.user_agent,POLICY_INPUT.userAgent);
 assert.equal(row.ip_address,"203.0.113.7");
 assert.equal(row.session_public,false);
 assert.equal(row.session_duration_days,365);
 assert.equal(row.session_expires_at,"2027-12-20T12:00:00.000Z");
});

test("update-existing matches the policy row, public gets the 4h cap",async()=>{
 const db=fakeSessionsDb();
 const now=Date.parse("2026-12-20T12:00:00Z");
 await persistSessionPolicy(db,{...POLICY_INPUT,choice:parseSessionChoice("30"),now});
 const session=await persistSessionPolicy(db,
  {...POLICY_INPUT,choice:parseSessionChoice("public"),now:now+60000});
 assert.equal(session.public,true);
 assert.equal(db.rows.length,1,"no duplicate row");
 assert.equal(db.rows[0].session_public,true);
 assert.equal(db.rows[0].session_duration_days,null);
 assert.equal(db.rows[0].session_expires_at,"2026-12-20T16:01:00.000Z");
});

test("activity presence row is not adopted as the policy row",async()=>{
 // Activity heartbeat rows use identity_key "<uuid>:<md5(ua)>" and get
 // ended_at set on session_end; putting the policy there would let a
 // visibilitychange disable enforcement.
 const activity={id:"activity-1",browser_session_id:POLICY_INPUT.browserSessionId,
  identity_key:POLICY_INPUT.accountId+":0123456789abcdef0123456789abcdef",
  account_uuid:POLICY_INPUT.accountId,user_agent:POLICY_INPUT.userAgent,
  path:"/play",last_seen_at:"2026-12-20T11:59:00.000Z"};
 const db=fakeSessionsDb([activity]);
 await persistSessionPolicy(db,{...POLICY_INPUT,choice:parseSessionChoice("7"),
  now:Date.parse("2026-12-20T12:00:00Z")});
 assert.equal(db.rows.length,2);
 assert.equal(db.rows[0].session_expires_at,null,"activity row untouched");
 assert.equal(db.rows[1].session_duration_days,7);
});

test("persistence failure surfaces instead of reporting success",async()=>{
 const db=fakeSessionsDb([],{failWrites:true});
 await assert.rejects(
  persistSessionPolicy(db,{...POLICY_INPUT,choice:parseSessionChoice("30")}),
  SessionPolicyUnavailableError);
 const edge=read("../supabase/functions/pup-web-auth/index.ts");
 // sessions-duration is required-mode; sign-in paths stay best-effort and
 // the confirm call surfaces the catalog error with retry/continue.
 assert.match(edge,/choice,true\)/);
 assert.match(edge,/if\(required\)throw new PublicError\(503,"PUP_SESSIONS_UNAVAILABLE"\)/);
});

test("close beacon marks only the public policy row and surfaces failure",async()=>{
 const db=fakeSessionsDb();
 const now=Date.parse("2026-12-20T12:00:00Z");
 await persistSessionPolicy(db,{...POLICY_INPUT,choice:parseSessionChoice("public"),now});
 const marked=await markPublicSessionClosing(db,
  {accountId:POLICY_INPUT.accountId,browserSessionId:POLICY_INPUT.browserSessionId,now:now+1000});
 assert.equal(marked,1);
 assert.equal(db.rows[0].session_close_pending_at,"2026-12-20T12:00:01.000Z");
 const failing=fakeSessionsDb(db.rows,{failWrites:true});
 await assert.rejects(markPublicSessionClosing(failing,
  {accountId:POLICY_INPUT.accountId,browserSessionId:POLICY_INPUT.browserSessionId}),
  SessionPolicyUnavailableError);
});
