import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('footer keeps three official logos as modal triggers and copyright',()=>{
 const home=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 const css=read('src/styles/shared/layout.css');
 for(const [asset,alt] of [
  ['harleys_studios.png',"Harley's Studios logo"],
  ['puppy_clicker.png','Puppy Clicker game logo'],
  ['PupEye.png','PupEye anti-cheat logo']
 ]){
  assert.ok(home.includes('asset:"'+asset+'"'));
  assert.ok(home.includes('alt:"'+alt+'"'));
 }
 const start=home.indexOf('<footer className="site-footer"');
 const end=home.indexOf('</footer>',start);
 assert.ok(start>=0&&end>start);
 const footer=home.slice(start,end);
 assert.match(footer,/className="site-footer-brands"/);
 assert.match(footer,/className="site-footer-brandmark"/);
 assert.match(footer,/aria-haspopup="dialog"/);
 assert.match(footer,/<dialog\b/);
 assert.match(footer,/className="site-footer-bottom"/);
 assert.match(footer,/All rights reserved/);
 assert.match(footer,/site-footer-logo-link/); // QoL Round 2: brand dialogs link onward, no dead ends
 assert.doesNotMatch(footer,/<nav\b|<form\b|site-footer-links|mailto:/i);
 assert.match(css,/\.site-footer-brandmark img\{/);
 assert.match(home,/className="home-account-recovery pup-link-button"/);
});
test('legal and privacy routes retain proper hrefs with button-style navigation',()=>{
 const legal=read('src/pages/LegalReader.jsx');
 const privacy=read('src/components/WebPrivacy.jsx');
 const rights=read('src/privacy/PrivacyCenter.jsx');
 const styles=read('src/styles/shared/layout.css');
 assert.ok(legal.includes('legal-document-actions'));
 assert.ok(legal.includes('className="pup-link-button legal-inline-button"'));
 assert.ok(legal.includes('window.print()'));
 assert.ok(privacy.includes('className="website-privacy-actions"'));
 assert.ok(privacy.includes('className="pup-link-button is-primary"'));
 assert.ok(rights.includes('className="pup-link-button"'));
 assert.ok(styles.includes('.website-privacy-actions'));
});
