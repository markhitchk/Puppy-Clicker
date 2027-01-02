import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('account and homepage actions have named, independent flex/grid containers',()=>{
 const jsx=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 assert.match(jsx,/className="home-account-actions"/);
 assert.match(jsx,/className="home-account-recovery pup-link-button"/);
 assert.match(jsx,/className="account-management-actions"/);
 assert.match(jsx,/className="portal-card account-management-card"/);
 const css=read('src/styles/shared/account.css');
 assert.match(css,/\.home-account-actions\s*\{/);
 assert.match(css,/\.account-management-actions\s*\{/);
 assert.doesNotMatch(css,/\.account-content \.portal-card \.small-action\s*\{/);
});

test('account dashboard imports the shared accountRole helper it renders',()=>{
 const dashboard=read('src/account/AccountDashboard.jsx');
 assert.match(dashboard,/import \{accountRole\} from "\.\.\/lib\/accountRole\.js";/);
 assert.match(dashboard,/accountRole\(profile\.guildRole\)/);
 assert.match(read('src/lib/accountRole.js'),/export const accountRole=/);
 assert.doesNotMatch(read('src/pages/Home.jsx'),/const accountRole=/);
});

test('account dashboard is the compact B/C layout with every section preserved',()=>{
 const dashboard=read('src/account/AccountDashboard.jsx');
 const css=read('src/styles/shared/account.css');
 // Rail + grouped collapsible sections, accessible toggles.
 assert.match(dashboard,/className="account-content account-bc"/);
 assert.match(dashboard,/className="account-rail"/);
 assert.match(dashboard,/className="portal-card account-rail-nav" aria-label="Account sections"/);
 assert.match(dashboard,/aria-expanded=\{open\}/);
 assert.match(dashboard,/aria-controls=\{id\+"-body"\}/);
 // Closed bodies stay mounted (form/PIN state survives) but inert.
 assert.match(dashboard,/className="account-section-collapse" id=\{id\+"-body"\} aria-hidden=\{!open\} inert=\{!open\}/);
 assert.doesNotMatch(dashboard,/\shidden=\{!open\}/);
 // Every card starts closed on phone and desktop; only a section hash
 // deep link (e.g. /account#parental) seeds one card open. The username
 // & password card is the exception: it never auto-opens from the hash
 // (Mark, 2026-12-28) — it starts closed like the others, tap to open.
 assert.match(dashboard,/const \[openSections,setOpenSections\]=useState\(\(\)=>\{/);
 assert.match(dashboard,/return id!=="account-security"&&ACCOUNT_SECTION_IDS\.includes\(id\)\?\[id\]:\[\];/);
 assert.match(dashboard,/if\(ACCOUNT_SECTION_IDS\.includes\(id\)&&id!=="account-security"\)/);
 assert.doesNotMatch(dashboard,/\["invite-friends","account-sessions"\]/);
 assert.doesNotMatch(dashboard,/\[\.\.\.ACCOUNT_SECTION_IDS\]/);
 assert.doesNotMatch(dashboard,/matchMedia\("\(min-width:1051px\)"\)/);
 assert.match(dashboard,/addEventListener\("hashchange",openFromHash\)/);
 // Animated open/close: grid-rows height tween + fade/slide + chevron,
 // instant under reduced motion / battery saver.
 assert.match(css,/\.account-section-collapse\{display:grid;grid-template-rows:0fr;transition:grid-template-rows \.36s/);
 assert.match(css,/\.account-section\.is-open \.account-section-collapse\{grid-template-rows:1fr\}/);
 assert.match(css,/\.account-section-body\{padding:0 14px;[^}]*opacity:0;transform:translateY\(-8px\);visibility:hidden/);
 assert.match(css,/\.account-section\.is-open \.account-section-body\{padding:2px 14px 14px;opacity:1;transform:none;visibility:visible/);
 assert.match(css,/\.account-section-chevron\{[^}]*transition:transform \.34s/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{[^}]*\.account-section-collapse[^}]*transition:none!important/);
 assert.match(css,/html\[data-puppy-performance="battery_saver"\] \.account-bc \.account-section-collapse/);
 assert.match(css,/html\[data-puppy-reduced-motion="true"\] \.account-bc \.account-section-collapse/);
 assert.match(read('src/pages/PatchNotesPage.jsx'),/Account cards now start closed/);
 // Every current section is still rendered (collapsed rows hold the real forms).
 for(const id of ["account-details","profile-settings","cloud-progress","account-inventory",
  "invite-friends","puppy-requests","discord-account","account-security",
  "account-verification","account-sessions","parental"])
  assert.match(dashboard,new RegExp('id="'+id+'"'),id);
 for(const text of ["Account details","Profile settings","Cloud game progress","Your inventory",
  "Invite friends","Request a puppy","Discord account","Username & password login",
  "Security — verification codes","Sessions","Parental Controls","Account management","Check my PupEye status",
  "About PupEye","Puppy rarities","Open Admin Panel","Copy Friend Code","Share invite",
  "Generate username","Generate strong password","Suggest display name",
  "Remove other sessions on this site","Update session length","Account recovery","Refresh account details"])
  assert.ok(dashboard.includes(text),text);
 assert.match(dashboard,/<ProfileAvatarEditor /);
 assert.match(dashboard,/<ReferralRewards key=\{profile\.id\} client=\{client\} accountId=\{profile\.id\}\/>/);
 assert.match(dashboard,/<PupGiftRequests embedded\/>/);
 assert.match(dashboard,/<AccountSessions client=\{client\}/);
 assert.match(dashboard,/<ConfirmSignOut /);
 // Staff shortcuts stay role-gated.
 assert.match(dashboard,/const isModerator=\["MODERATOR","MOD","ADMIN","DEVELOPER"\]\.includes\(profile\.guildRole\)/);
 assert.match(dashboard,/const isAdmin=\["ADMIN","DEVELOPER"\]\.includes\(profile\.guildRole\)/);
 assert.match(dashboard,/\{isModerator\?<a className="account-link-row account-link-row-flat" href="\/account\/admin\/rarity">/);
 assert.match(dashboard,/\{isAdmin\?<a className="account-link-row account-link-row-flat" href="\/account\/admin">/);
 // Session length choices still come from the shared catalog (Public/1d/7d/30d/1y).
 assert.match(dashboard,/SESSION_CHOICES\.map/);
 const durations=read('src/lib/sessionDuration.js');
 for(const value of ['"public"','"1"','"7"','"30"','"365"'])
  assert.ok(durations.includes(value),value);
 // Desktop rail + two independent columns (expanded cards stay centered);
 // phone single column; tap targets.
 assert.match(css,/@media\(min-width:1051px\)\{[^}]*\.account-layout\{grid-template-columns:300px/);
 assert.match(css,/\.account-main\{display:block;columns:2;column-gap:10px\}/);
 assert.doesNotMatch(css,/grid-template-areas:"details details"/);
 assert.match(css,/\.account-section-toggle\{[^}]*min-height:54px/);
 assert.match(css,/\.account-rail-nav\{display:none\}/);
 // Patch notes announce the redesign at the top.
 const notes=read('src/pages/PatchNotesPage.jsx');
 assert.match(notes,/PATCH_NOTES=\[\n \{id:"2026-12-30"[^}]*Ko-fi Shop/); assert.match(notes,/id:"2026-12-29"[^}]*Install the Web App/); assert.match(notes,/id:"2026-12-28"[^}]*New Year 2027/); assert.match(notes,/id:"2026-12-20"[^}]*Your account page, redesigned/);
});
