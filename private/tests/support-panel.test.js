import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {isStaff,ROLES,canModifyRole,canSanction,AdminError}
 from "../../api/_lib/adminPolicy.js";
import {SUPPORT_ACTIONS,isSupportRole,canForceSignOut,maskEmail,
 validateSupportAction,supportUserRow,supportBanRow,supportSigninRow,
 supportAction} from "../../api/_lib/supportApi.js";
import {accountRole} from "../src/lib/accountRole.js";

const ACTOR="11111111-1111-4111-8111-111111111111";
const TARGET="22222222-2222-4222-8222-222222222222";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");

test("SUPPORT is a real role but never an admin-panel staff role",()=>{
 assert.equal(ROLES.has("SUPPORT"),true);
 assert.equal(isStaff("SUPPORT"),false);
 assert.equal(isStaff("ADMIN"),true);
 assert.equal(isStaff("DEVELOPER"),true);
 assert.equal(accountRole("SUPPORT"),"Support");
 // Only a Developer can grant SUPPORT; no self-change.
 assert.equal(canModifyRole("DEVELOPER","SUPPORT","a","b"),true);
 assert.equal(canModifyRole("ADMIN","SUPPORT","a","b"),false);
 assert.equal(canModifyRole("DEVELOPER","SUPPORT","a","a"),false);
 // Admins can still sanction SUPPORT; SUPPORT can sanction nobody.
 assert.equal(canSanction("ADMIN","SUPPORT","a","b"),true);
 assert.equal(canSanction("DEVELOPER","SUPPORT","a","b"),true);
 assert.equal(canSanction("SUPPORT","PUP_MEMBER","a","b"),false);
 assert.equal(canSanction("SUPPORT","SUPPORT","a","b"),false);
});

test("support role gate is exactly SUPPORT/ADMIN/DEVELOPER",()=>{
 for(const role of ["SUPPORT","ADMIN","DEVELOPER"])
  assert.equal(isSupportRole(role),true,role);
 for(const role of ["PUP_MEMBER","GUEST","MODERATOR","support",null,undefined])
  assert.equal(isSupportRole(role),false,String(role));
});

test("support action allowlist is exact and fail-closed",()=>{
 assert.deepEqual([...SUPPORT_ACTIONS].sort(),
  ["bans","escalate","force-signout","note","notify","signin","staff-info","users"]);
 const valid={
  "staff-info":{action:"staff-info"},
  users:{action:"users",search:"pup"},
  bans:{action:"bans"},
  signin:{action:"signin",targetPlayerId:TARGET},
  notify:{action:"notify",targetPlayerId:TARGET,message:"Hello from support"},
  note:{action:"note",targetPlayerId:TARGET,note:"Player cannot sign in"},
  escalate:{action:"escalate",targetPlayerId:TARGET,reason:"Ban appeal needs Admin"},
  "force-signout":{action:"force-signout",targetPlayerId:TARGET}
 };
 for(const [type,body] of Object.entries(valid))
  assert.equal(validateSupportAction(body).type,type);
 // Every admin action, plus unknown/missing actions, is refused.
 const adminActions=["user-ip-location","audit","activity","pupeye-web",
  "fairplay-cases","fairplay-review","privacy-requests","privacy-review",
  "role-update","ban-account","suspend-account","unban-account","ip-bans",
  "ban-ip","unban-ip","alt-review-list","alt-review-scan","alt-review-approve",
  "alt-review-close","event-settings","event-setting-update","announcement",
  "announcement-update","gifts","rarity","creator","chat","",undefined,null];
 for(const action of adminActions)
  assert.throws(()=>validateSupportAction({action,targetPlayerId:TARGET}),
   e=>e instanceof AdminError&&e.status===403&&
    e.code==="SUPPORT_ACTION_NOT_ALLOWED",String(action));
 assert.throws(()=>validateSupportAction(null),AdminError);
 assert.throws(()=>validateSupportAction({}),AdminError);
});

test("safe-action input validation: targets and length limits",()=>{
 assert.throws(()=>validateSupportAction({action:"notify",targetPlayerId:"nope",message:"hello"}),AdminError);
 assert.throws(()=>validateSupportAction({action:"notify",targetPlayerId:TARGET,message:"hi"}),AdminError);
 assert.throws(()=>validateSupportAction({action:"notify",targetPlayerId:TARGET,message:"x".repeat(501)}),AdminError);
 assert.throws(()=>validateSupportAction({action:"note",targetPlayerId:TARGET,note:"x".repeat(1001)}),AdminError);
 assert.throws(()=>validateSupportAction({action:"escalate",targetPlayerId:TARGET,reason:"why"}),AdminError);
 assert.throws(()=>validateSupportAction({action:"force-signout",targetPlayerId:TARGET,reason:"x".repeat(301)}),AdminError);
 assert.equal(validateSupportAction({action:"force-signout",targetPlayerId:TARGET}).reason,null);
});

test("contact email is masked; trimmed rows carry no private fields",()=>{
 assert.equal(maskEmail("harley@example.com"),"h***@example.com");
 assert.equal(maskEmail(""),null);
 assert.equal(maskEmail(null),null);
 assert.equal(maskEmail("not-an-email"),null);
 const user=supportUserRow({
  account:{username:"pup_one",display_name:"Pup One",status:"active",
   contact_email:"secret.person@example.com",created_at:"2026-12-01T00:00:00Z",
   discord_user_id:"123456789012345678"},
  player:{id:TARGET,friend_code:"PUP-AAAA",guild_role:"PUP_MEMBER",status:"active"},
  standing:{status:"banned",restriction:{public_reason:"Spam",
   expires_at:null,reason_code:"WEB_ADMIN_BAN",issued_by:"web_admin:x"}},
  auth:{registrationMethod:"password",detectedAuthMethods:["password","discord"]},
  lastActiveAt:"2026-12-20T00:00:00Z",avatarUrl:null});
 const json=JSON.stringify(user);
 assert.equal(user.contactEmailMasked,"s***@example.com");
 for(const leaked of ["secret.person@example.com","123456789012345678",
   "web_admin","ip","userAgent","location","discordUserId"])
  assert.equal(json.includes(leaked),false,leaked);
 const ban=supportBanRow({id:"ban-uuid",public_ban_id:"PUP-BAN-1",status:"active",
  reason_code:"WEB_ADMIN_SUSPENSION",public_reason:"Cooldown",
  expires_at:"2999-01-01T00:00:00Z",issued_at:"2026-12-20T00:00:00Z",
  issued_by:"web_admin:secret"},["@pup_one"]);
 assert.equal(ban.kind,"suspension");
 assert.equal(JSON.stringify(ban).includes("web_admin"),false);
 const signin=supportSigninRow({id:7,event_code:"login_failed",outcome:"failure",
  provider:"password",error_code:"PUP_SIGNIN_INVALID",
  browser_session_id:"abcdef12-3456-4789-8abc-def012345678",
  ip_address:"203.0.113.9",user_agent:"SecretBrowser",created_at:"2026-12-20T00:00:00Z"});
 assert.equal(signin.supportRef,"abcdef12");
 assert.equal(JSON.stringify(signin).includes("203.0.113.9"),false);
 assert.equal(JSON.stringify(signin).includes("SecretBrowser"),false);
});

test("force sign-out refuses staff and self targets",()=>{
 assert.equal(canForceSignOut("SUPPORT","PUP_MEMBER",ACTOR,TARGET),true);
 assert.equal(canForceSignOut("SUPPORT","GUEST",ACTOR,TARGET),true);
 assert.equal(canForceSignOut("ADMIN","PUP_MEMBER",ACTOR,TARGET),true);
 for(const role of ["SUPPORT","ADMIN","DEVELOPER"])
  assert.equal(canForceSignOut("SUPPORT",role,ACTOR,TARGET),false,role);
 assert.equal(canForceSignOut("SUPPORT","PUP_MEMBER",ACTOR,ACTOR),false);
 assert.equal(canForceSignOut("PUP_MEMBER","PUP_MEMBER",ACTOR,TARGET),false);
});

// Minimal chainable fake Supabase client for dispatch tests.
function fakeDb({targetRole="PUP_MEMBER"}={}){
 const inserts=[];const rpcCalls=[];
 const rows={
  pup_accounts:[{id:"account-1",player_uuid:TARGET,username:"pup_one",
   display_name:"Pup One",status:"active"}],
  pupeye_players:[{id:TARGET,guild_role:targetRole,status:"active",username:"pup_one"}]
 };
 const db={
  inserts,rpcCalls,
  from(table){
   const q={
    select:()=>q,order:()=>q,limit:()=>q,eq:()=>q,in:()=>q,or:()=>q,is:()=>q,
    maybeSingle:async()=>({data:(rows[table]||[])[0]||null,error:null}),
    insert:row=>{inserts.push({table,row});return Promise.resolve({data:null,error:null});},
    then:resolve=>resolve({data:rows[table]||[],error:null})
   };
   return q;
  },
  rpc:async(name,args)=>{rpcCalls.push({name,args});
   return {data:{sessionsRevoked:2},error:null};}
 };
 return db;
}
const actor=(role="SUPPORT")=>({role,account:{id:"staff-account"},
 player:{id:ACTOR,username:"support_pup"}});

test("safe actions run for SUPPORT and are audit-logged",async()=>{
 const db=fakeDb();
 const notified=await supportAction(db,actor(),
  {action:"notify",targetPlayerId:TARGET,message:"We fixed your sign-in."});
 assert.equal(notified.notified,true);
 const note=await supportAction(db,actor(),
  {action:"note",targetPlayerId:TARGET,note:"Called about sign-in."});
 assert.equal(note.noted,true);
 const escalated=await supportAction(db,actor(),
  {action:"escalate",targetPlayerId:TARGET,reason:"Ban appeal needs Admin."});
 assert.equal(escalated.escalated,true);
 const out=await supportAction(db,actor(),
  {action:"force-signout",targetPlayerId:TARGET,reason:"Stuck session"});
 assert.equal(out.signedOut,true);
 assert.equal(out.sessionsRevoked,2);
 assert.deepEqual(db.rpcCalls.map(c=>c.name),["pup_support_force_signout"]);
 const notification=db.inserts.find(i=>i.table==="pup_system_notifications");
 assert.equal(notification.row.title,"Puppy Clicker Support");
 assert.equal(notification.row.player_uuid,TARGET);
 const codes=db.inserts.filter(i=>i.table==="pup_admin_actions")
  .map(i=>i.row.action_code);
 assert.deepEqual(codes,["WEB_SUPPORT_NOTIFICATION_SENT","WEB_SUPPORT_NOTE",
  "WEB_SUPPORT_ESCALATION","WEB_SUPPORT_FORCE_SIGNOUT"]);
 for(const i of db.inserts.filter(i=>i.table==="pup_admin_actions"))
  assert.equal(i.row.detail.source,"web_support");
});

test("support dispatch refuses non-support actors, self-notify, staff sign-out",async()=>{
 await assert.rejects(()=>supportAction(fakeDb(),actor("PUP_MEMBER"),
  {action:"users"}),e=>e.code==="SUPPORT_ACCESS_REQUIRED");
 await assert.rejects(()=>supportAction(fakeDb(),actor(),
  {action:"notify",targetPlayerId:ACTOR,message:"hello me"}),
  e=>e.code==="CANNOT_NOTIFY_SELF");
 const staffDb=fakeDb({targetRole:"ADMIN"});
 await assert.rejects(()=>supportAction(staffDb,actor(),
  {action:"force-signout",targetPlayerId:TARGET}),
  e=>e.code==="CANNOT_FORCE_SIGN_OUT_STAFF");
 assert.equal(staffDb.rpcCalls.length,0);
 // Admin/Developer can use the support API too.
 const info=await supportAction(fakeDb(),actor("DEVELOPER"),{action:"staff-info"});
 assert.equal(info.role,"DEVELOPER");
 // Admin actions never dispatch through the support API, even for Admin.
 await assert.rejects(()=>supportAction(fakeDb(),actor("ADMIN"),
  {action:"ban-account",targetPlayerId:TARGET,reason:"nope nope"}),
  e=>e.code==="SUPPORT_ACTION_NOT_ALLOWED");
});

test("dedicated /api/support routing; admin gate and 4 functions intact",()=>{
 const vercel=JSON.parse(read("vercel.json"));
 const rewrite=vercel.rewrites.find(r=>r.source==="/api/support");
 assert.equal(rewrite.destination,"/api/admin?svc=support");
 const admin=read("api/admin.js");
 assert.match(admin,/svc==="support"\)return supportHandler/);
 // Admin authorize still gates on isStaff (ADMIN/DEVELOPER) only.
 assert.match(admin,/!isStaff\(player\.guild_role\)/);
 assert.equal(admin.includes('"SUPPORT"'),false);
 const functions=readdirSync(new URL("../../api/",import.meta.url))
  .filter(f=>f.endsWith(".js")).sort();
 assert.deepEqual(functions,["admin.js","chat.js","creator.js","gifts.js"]);
 const portal=read("private/src/admin/SupportPortal.jsx");
 assert.match(portal,/fetch\("\/api\/support"/);
 assert.equal(portal.includes("/api/admin"),false);
 const app=read("private/src/App.jsx");
 assert.match(app,/account\\\/support/);
 assert.match(app,/"support-panel":\(\)=><SupportPanelPage\/>/);
});

test("force sign-out migration re-checks staff rules in SQL",()=>{
 const sql=read("private/supabase/migrations/20261220143000_support_force_signout.sql");
 assert.match(sql,/v_actor_role not in \('SUPPORT', 'ADMIN', 'DEVELOPER'\)/);
 assert.match(sql,/v_target_role in \('SUPPORT', 'ADMIN', 'DEVELOPER'\)/);
 assert.match(sql,/delete from auth\.sessions/);
 assert.match(sql,/revoke all on function public\.pup_support_force_signout/);
 assert.match(sql,/grant execute on function public\.pup_support_force_signout\(uuid, uuid\)\s+to service_role/);
});
