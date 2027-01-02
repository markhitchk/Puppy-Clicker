import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pawIdSiteForOrigin,authSessionIdFromToken}
 from "../supabase/functions/_shared/session-policy.ts";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const web=()=>read("supabase/functions/paw-id-auth/web.ts");

test("one session per site: trigger dropped, claim RPC site-scoped",()=>{
 const sql=read("supabase/migrations/20270102010000_one_session_per_site.sql");
 assert.match(sql,/drop trigger if exists pup_one_session_per_user/);
 assert.match(sql,/create table if not exists puppy_web\.paw_id_auth_sessions/);
 assert.match(sql,/check \(site in \('puppy', 'kitty'\)\)/);
 assert.match(sql,/paw_id_claim_site_session/);
 assert.match(sql,/c\.site = p_site/);
 assert.match(sql,/s\.id <> p_auth_session_id/);
 assert.match(sql,/paw_id_revoke_auth_sessions/);
 assert.match(sql,/to service_role/);
 assert.doesNotMatch(sql,/grant execute[^;]*to (anon|authenticated)/);
 assert.match(sql,/add column if not exists site text/);
 assert.match(sql,/security_invoker = true/);
});

test("site derives only from the exact Origin allowlist",()=>{
 assert.equal(pawIdSiteForOrigin("https://puppy-clicker.vercel.app"),"puppy");
 assert.equal(pawIdSiteForOrigin("https://kittytap.vercel.app"),"kitty");
 assert.equal(pawIdSiteForOrigin("https://evil.example.com"),null);
 assert.equal(pawIdSiteForOrigin(""),null);
 assert.equal(pawIdSiteForOrigin(null),null);
});

test("auth session id is read from the token session_id claim",()=>{
 const payload=Buffer.from(JSON.stringify({
  sub:"user",session_id:"123e4567-e89b-42d3-a456-426614174000"
 })).toString("base64url");
 assert.equal(authSessionIdFromToken(`h.${payload}.s`),
  "123e4567-e89b-42d3-a456-426614174000");
 assert.equal(authSessionIdFromToken("not-a-token"),null);
 assert.equal(authSessionIdFromToken(null),null);
 const noClaim=Buffer.from(JSON.stringify({sub:"user"})).toString("base64url");
 assert.equal(authSessionIdFromToken(`h.${noClaim}.s`),null);
});

test("sign-in claims its site and ends only that site's older rows",()=>{
 const edge=web();
 assert.ok((edge.match(/await claimSiteSession\(req,/g)||[]).length>=3);
 assert.match(edge,/paw_id_claim_site_session/);
 assert.match(edge,/endOtherWebSessions\(account\.id,browserSessionId\(req\),\s*\n?\s*pawIdSiteForOrigin\(origin\)\)/);
 const passkey=read("supabase/functions/paw-id-auth/passkey.ts");
 assert.match(passkey,/\.eq\("site",site\.source\)/);
 assert.match(passkey,/paw_id_claim_site_session/);
});

test("session policy is per browser + site, expiry revokes one session",()=>{
 const edge=web();
 assert.match(edge,/currentSessionPolicy\(account\.id,browserSessionId\(req\),site\)/);
 assert.match(edge,/site\.eq\."\+site\+",site\.is\.null/);
 const start=edge.indexOf("const expired=");
 const block=edge.slice(start,start+600);
 assert.match(block,/revokeAuthSessionIds\(data\.user\.id,\{authSessionId:/);
 assert.doesNotMatch(block,/"global"/);
});

test("sessions list/revoke are own-account and site-aware",()=>{
 const edge=web();
 const start=edge.indexOf('if(body.action==="sessions-list"');
 const block=edge.slice(start,edge.indexOf('if(body.action==="credential-check"',start));
 assert.match(block,/await currentSession\(req\)/);
 assert.match(block,/\.eq\("account_uuid",account\.id\)/);
 assert.doesNotMatch(block,/body\.account|body\.accountUuid|body\.userId/);
 assert.match(block,/site:s\.site\|\|null/);
 assert.match(block,/body\.scope==="others"[\s\S]*?endOtherWebSessions\(account\.id,keepSid,site\)/);
 assert.match(block,/body\.scope==="site"/);
 assert.match(block,/body\.scope==="all"[\s\S]*?revokeAuthSessions\(token,"global"\)/);
 assert.match(block,/authSessionId:row\.auth_session_id/);
 assert.doesNotMatch(block,/isCurrent\?"global":"others"/);
});

test("credential changes clear both sites; profile update only this site",()=>{
 const edge=web();
 assert.ok((edge.match(/await clearSessionsOnChange\(req,/g)||[]).length>=3);
 assert.match(edge,/clearSessionsOnChange\(req,account,token,"site"\)/);
 assert.match(edge,/async function clearSessionsOnChange\(req,account,token,scope="all"\)/);
 assert.match(edge,/await revokeAuthSessions\(token,"others"\)/);
});

test("account recognition is global: one Paw ID on both sites",()=>{
 const edge=web();
 const exists=edge.slice(edge.indexOf("async function usernameExists"),
  edge.indexOf("// Web signup is for NEW identities"));
 assert.match(exists,/from\("pup_accounts"\)/);
 assert.doesNotMatch(exists,/origin_platform|cat_/);
 const creds=edge.slice(edge.indexOf("async function accountForCredentials"),
  edge.indexOf("async function linkedAuthUser"));
 assert.match(creds,/from\("pup_accounts"\)[\s\S]*?\.ilike\("username",login\)/);
 assert.doesNotMatch(creds,/cat_/);
 const discord=edge.slice(edge.indexOf("async function accountForDiscord"),
  edge.indexOf("async function accountForCredentials"));
 assert.match(discord,/from\("pup_accounts"\)[\s\S]*?\.eq\("discord_user_id",discordId\)/);
});

test("account page shows per-site sessions card; sign-out is local",()=>{
 const ui=read("src/account/AccountDashboard.jsx");
 assert.match(ui,/One session per site/);
 assert.match(ui,/Remove other sessions on this site/);
 assert.match(ui,/requestPuppyAuth\("sessions-list"/);
 assert.match(ui,/requestPuppyAuth\("sessions-revoke"/);
 assert.match(ui,/<AccountSessions client=\{client\}/);
 assert.match(ui,/Kitty Tap/);
 assert.match(ui,/Puppy Clicker/);
 const gate=read("src/game/web/AccountGate.jsx");
 assert.doesNotMatch(gate,/client\.auth\.signOut\(\)/);
 assert.match(gate,/signOut\(\{scope:"local"\}\)/);
});

test("sessions list dedupes and collapses ended rows",()=>{
 const edge=web();
 const ui=read("src/account/AccountDashboard.jsx");
 assert.match(edge,/byBrowserSession/);
 assert.match(ui,/dedupeSessions/);
 assert.match(ui,/Ended sessions \(/);
});
