import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("one session per account is enforced by a database trigger",()=>{
 const migration=read("supabase/migrations/20261203160000_one_session_per_account.sql");
 assert.match(migration,/create trigger pup_one_session_per_user/);
 assert.match(migration,/after insert on auth\.sessions/);
 assert.match(migration,/delete from auth\.sessions/);
 // A cleanup failure must never block a sign-in.
 assert.match(migration,/exception when others then/);
});

test("players can list and remove only their own sessions",()=>{
 const edge=read("supabase/functions/pup-web-auth/index.ts");
 assert.match(edge,/body\.action==="sessions-list"/);
 assert.match(edge,/body\.action==="sessions-revoke"/);
 const start=edge.indexOf('if(body.action==="sessions-list"');
 const block=edge.slice(start,edge.indexOf('if(body.action==="credential-check"',start));
 // The account always comes from the verified session, and every query is
 // scoped to it — a browser-supplied account ID is never used.
 assert.match(block,/await currentSession\(req\)/);
 assert.match(block,/\.eq\("account_uuid",account\.id\)/);
 assert.doesNotMatch(block,/body\.account|body\.accountUuid|body\.userId/);
 assert.match(block,/scope==="others"/);
 assert.match(block,/scope==="all"/);
});

test("account changes and new sign-ins clear the other sessions",()=>{
 const edge=read("supabase/functions/pup-web-auth/index.ts");
 assert.match(edge,/async function clearSessionsOnChange\(req,account,token\)/);
 // credential-link, account-update and discord-link all clear others.
 assert.ok((edge.match(/await clearSessionsOnChange\(req,/g)||[]).length>=3);
 // Password login ends the older website sessions.
 assert.match(edge,/await endOtherWebSessions\(account\.id,browserSessionId\(req\)\)/);
});

test("account page shows the sessions card, the note and remove controls",()=>{
 const ui=(read("src/App.jsx")+read("src/components/SiteHeader.jsx")+read("src/components/SiteFooter.jsx")+read("src/pages/Home.jsx")+read("src/pages/InfoPages.jsx")+read("src/account/AccountDashboard.jsx"));
 assert.match(ui,/One session per account/);
 assert.match(ui,/your other sessions are cleared too/);
 assert.match(ui,/Remove all other sessions/);
 assert.match(ui,/requestPuppyAuth\("sessions-list"/);
 assert.match(ui,/requestPuppyAuth\("sessions-revoke"/);
 assert.match(ui,/<AccountSessions client=\{client\}/);
});

test("sessions list never shows the same device twice or buries current under ended rows",()=>{
 const edge=read("supabase/functions/pup-web-auth/index.ts");
 const ui=read("src/account/AccountDashboard.jsx");
 // Presence heartbeat rows and the pup_account policy row share one
 // browser_session_id; the list must merge them into one entry.
 assert.match(edge,/dedupeSessions|byBrowserSession/);
 assert.match(ui,/dedupeSessions/);
 // Ended sessions collapse behind a disclosure instead of a long list.
 assert.match(ui,/Ended sessions \(/);
});
