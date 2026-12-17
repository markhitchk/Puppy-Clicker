import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('password visibility component preserves the native input and password-manager metadata',()=>{
 const c=read('src/account/PasswordField.jsx');
 assert.match(c,/useState\(false\)/);
 assert.match(c,/type=\{visible\?"text":"password"\}/);
 assert.match(c,/type="button"/);
 assert.match(c,/aria-controls=\{id\}/);
 assert.match(c,/aria-pressed=\{visible\}/);
 assert.match(c,/\{\.\.\.inputProps\}/);
 assert.match(c,/setVisible\(current=>!current\)/);
});

test('all website password flows share the same visibility widget',()=>{
 const count=(p)=>(read(p).match(/<PasswordField\b/g)||[]).length;
 assert.equal(count('src/game/web/AccountGate.jsx'),1,'sign-in');
 assert.equal(count('src/account/WebRegister.jsx'),2,'registration and confirm');
 assert.equal(count('src/account/AccountDashboard.jsx'),2,'account credentials and confirm');
 assert.equal(count('src/account/Recovery.jsx'),2,'verified password recovery');
 assert.equal(count('src/account/RecoveryPage.jsx'),2,'recovery reset');
 const css=read('src/styles/shared/account.css');
 assert.match(css,/\.pup-password-field>input/);
 assert.match(css,/\.pup-password-field>\.pup-password-visibility/);
});

test('remaining website text links use action-shaped anchors; footer only has logo modal controls',()=>{
 const paths=['src/pages/CommunityChat.jsx','src/account/DiscordSignupForm.jsx','src/admin/AdminPortal.jsx','src/admin/AdminChat.jsx','src/pages/PupEyePages.jsx','src/pages/InventoryScreen.jsx','src/pages/LegalReader.jsx','src/account/SiteAccountMenu.jsx','src/game/web/AccountGate.jsx'];
 for(const p of paths)assert.match(read(p),/pup-link-button/,p);
 const homepage=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 const footer=homepage.slice(homepage.indexOf('<footer className="site-footer"'),homepage.indexOf('</footer>',homepage.indexOf('<footer className="site-footer"')));
 assert.match(footer,/site-footer-logo-link/);
 assert.equal((footer.match(/<button\b/g)||[]).length,2,'only brandmark and modal close controls');
 assert.match(footer,/FOOTER_BRANDS\.map/);
 assert.match(footer,/aria-haspopup="dialog"/);
 assert.match(footer,/<dialog\b/);
 assert.match(footer,/site-footer-logo-close/);
});
