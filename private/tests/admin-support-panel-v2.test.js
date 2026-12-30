import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const admin=read('src/admin/AdminPortal.jsx');
const support=read('src/admin/SupportPortal.jsx');
const shell=read('src/admin/StaffShell.jsx');
const css=read('src/styles/shared/admin.css');
const mobile=read('src/styles/mobile/admin.css');

test('shared shell: hero, role chip, grouped nav panel, stat',()=>{
 for(const src of [admin,support]){
  assert.match(src,/StaffHero/);
  assert.match(src,/StaffNavPanel/);
  assert.match(src,/StaffStat as Stat/);
 }
 assert.match(shell,/pup-admin-role-chip/);
 assert.match(shell,/pup-admin-navpanel/);
 assert.match(shell,/aria-current=\{item\.selected\?"page":undefined\}/);
 assert.match(admin,/roleTone="admin"/);
 assert.match(support,/roleTone="support"/);
 assert.match(admin,/staff\.role==="DEVELOPER"\?"Developer":"Administrator"/);
 assert.match(support,/accountRole\(staff\.role\)/);
});

test('admin nav keeps all 17 destinations grouped',()=>{
 for(const group of ['label:"Players"','label:"Safety"','label:"Shop & rewards"','label:"Site"'])
  assert.ok(admin.includes(group),group);
 for(const key of ["users","bans","alt-review","migrations","pupeye-web","kofi","gifts","rarity","activity","events","api","deploy","audit"])
  assert.ok(admin.includes(`navigate("${key}")`),key);
 for(const href of ["/account/support","/account/admin/creator","/account/admin/chat","/account/admin/privacy"])
  assert.ok(admin.includes(`href:"${href}"`),href);
 assert.match(admin,/countLabel="17 · grouped"/);
 // Refresh behavior + disabled states preserved
 assert.match(admin,/disabled=\{busy\|\|tabLoading\|\|section==="gifts"\|\|section==="kofi"\}/);
 // Restrictions badge comes from already-loaded bans; no invented Ko-fi badge
 assert.match(admin,/badge:statsLoaded\.bans\?activeBans:undefined/);
 assert.doesNotMatch(admin,/pendingCount/);
 // All five stats kept, errors stat still jumps to activity/errors
 for(const label of ["Registered Pup Accounts","Active restrictions","Accounts online","Browser sessions online","Errors in 24 hours"])
  assert.ok(admin.includes(`label="${label}"`),label);
 assert.match(admin,/navigate\("activity","errors"\)/);
});

test('support shell shows help desk only, limits preserved',()=>{
 for(const key of ["users","bans","signin"])
  assert.ok(support.includes(`navigate("${key}")`),key);
 assert.match(support,/countLabel="help desk"/);
 // Admin Panel link only for ADMIN/DEVELOPER, as before
 assert.match(support,/\["ADMIN","DEVELOPER"\]\.includes\(staff\.role\)/);
 assert.ok(support.includes('href:"/account/admin"'));
 // No admin-only sections leak into the support nav
 for(const key of ["alt-review","migrations","pupeye-web","kofi","gifts","rarity","events","api","deploy","audit"])
  assert.ok(!support.includes(`navigate("${key}")`),key);
 for(const text of ["masked contact email","never IP addresses, devices or locations",
  "Restrictions and roles stay with Admin","Accounts needing help"])
  assert.ok(support.includes(text),text);
 assert.match(support,/badge:statsLoaded\.bans\?activeBans:undefined/);
 assert.match(support,/refresh\(section==="signin"\?"users":section\)/);
});

test('panel page css: hero, nav panel, badges, light + mobile',()=>{
 for(const sel of [".pup-admin-head{",".pup-admin-role-admin",".pup-admin-role-support",
  ".pup-admin-navpanel{",".pup-admin-navgroup h3",".pup-admin-navbadge",".pup-admin-stat-alert"])
  assert.ok(css.includes(sel),sel);
 assert.match(css,/html\[data-puppy-theme="light"\] \.pup-admin-navpanel/);
 assert.match(mobile,/\.pup-admin-navpanel \.pup-admin-tabs\{grid-template-columns:repeat\(2/);
});
