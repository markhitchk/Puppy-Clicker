import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const menu=read('src/account/SiteAccountMenu.jsx');
const css=read('src/styles/shared/navigation.css');
const mobile=read('src/styles/mobile/navigation.css');

test('account panel v2 keeps every link, href and order, grouped',()=>{
 const hrefs=[...menu.matchAll(/\{href:"([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(hrefs,["/account","/u/","/account/profile","/account#profile-settings","/account#puppy-requests",
  "/account#account-security","/account/privacy","/pupeye/status",
  "/account#account-management","/account/support","/account/admin"]);
 const labels=[...menu.matchAll(/label:"([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(labels,["Profile","View full profile","Public profile","Customize profile","Edit name & avatar","Request a puppy",
  "Security & privacy","Login & security","Privacy & Data","My PupEye status",
  "Manage","Account settings","Support Panel","Administration"]);
 assert.match(menu,/site-account-group-label/);
 assert.match(menu,/fa-chevron-right site-account-row-chevron/);
});

test('account panel v2 staff gating and gold rows stay role-based',()=>{
 assert.match(menu,/const staff=\["ADMIN","DEVELOPER"\]\.includes\(account\.guildRole\)/);
 assert.match(menu,/const support=\["SUPPORT","ADMIN","DEVELOPER"\]\.includes\(account\.guildRole\)/);
 assert.match(menu,/\.\.\.\(support\?\[\{href:"\/account\/support"[^}]*staff:true\}\]:\[\]\)/);
 assert.match(menu,/\.\.\.\(staff\?\[\{href:"\/account\/admin"[^}]*staff:true\}\]:\[\]\)/);
 assert.match(css,/a\.site-account-row-staff\{color:#fde68a\}/);
});

test('account panel v2 chips tell the truth about status and role',()=>{
 assert.match(menu,/const verified=account\.status==="VERIFIED"\|\|!account\.status/);
 assert.match(menu,/\{verified\?"Verified":account\.status\}/);
 assert.match(menu,/roleLabel\(account\.guildRole\)/);
 assert.match(menu,/support\?"site-account-chip-staff":"site-account-chip-role"/);
 assert.match(css,/\.site-account-hero\{/);
 assert.match(css,/\.site-account-chip-verified\{/);
});

test('account panel v2 friend code copy is a real button with feedback',()=>{
 assert.match(menu,/aria-label="Copy friend code"/);
 assert.match(menu,/copyText\(account\.friendCode\)/);
 assert.match(menu,/copiedCode\?<span role="status">Copied<\/span>:null/);
 assert.match(menu,/\{account\.friendCode\?<div className="site-account-friend-code">/);
});

test('account panel v2 is single-column rows on mobile, not the old 2-col grid',()=>{
 assert.doesNotMatch(mobile,/site-account-dropdown-links\{display:grid/);
 assert.match(mobile,/a\.site-account-row\{min-height:46px/);
 assert.match(css,/\.site-account-group-rows\{/);
 assert.match(css,/html\[data-puppy-theme="light"\] \.site-account-group-rows\{/);
});
