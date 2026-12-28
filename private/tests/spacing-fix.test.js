import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// Mark's phone screenshots (2026-12-27): brand modal link pill overlapped
// Close, patch-notes search was browser-gray with touching cards and a huge
// bullet indent, Donate spacing was inconsistent. One spacing scale
// (4/8/12/16/24) across the shared components.
test('brand modal: flex stack, buttons cannot overlap, compact logo panel',()=>{
 const css=read('src/styles/shared/layout.css');
 assert.match(css,/\.site-footer-logo-dialog\[open\]\{display:flex;flex-direction:column;gap:8px/);
 assert.match(css,/\.site-footer-logo-dialog \.site-footer-logo-link\{align-self:center;margin-top:4px\}/);
 assert.match(css,/\.site-footer-logo-close\{[^}]*margin-top:4px/);
 assert.doesNotMatch(css,/\.site-footer-logo-(dialog|close|link)[^{]*\{[^}]*margin[^}]*-\d/);
 assert.match(css,/\.site-footer-logo-dialog-art img\{[^}]*max-height:min\(150px,26dvh\)/);
 assert.doesNotMatch(css,/\.site-footer-logo-dialog-art\{[^}]*min-height/);
});

test('search inputs are dark glass, not browser-default gray',()=>{
 const css=read('src/styles/shared/qol.css');
 assert.match(css,/\.help-search-input\{[^}]*background:#092431[^}]*color:#fff/);
 assert.match(css,/\.help-search-input\{[^}]*border:1px solid #47778b/);
 assert.match(css,/\.site-search-box input\{[^}]*background:#092431/);
});

test('patch notes: 16px card gaps, 20px bullet indent, tight heading rhythm',()=>{
 const css=read('src/styles/shared/qol.css');
 assert.match(css,/\.patch-notes\{display:grid;gap:16px/);
 assert.match(css,/\.patch-notes \.portal-card ul\{[^}]*padding-left:20px/);
 assert.match(css,/\.patch-notes \.eyebrow\{margin:0 0 8px\}/);
 assert.match(read('src/pages/PatchNotesPage.jsx'),/account-content patch-notes/);
 const account=read('src/styles/shared/account.css');
 assert.match(account,/\.portal-card>ul\{[^}]*padding-left:20px/);
 assert.match(account,/\.portal-card h2\{margin:0 0 12px/);
});

test('donate: consistent rhythm, aligned 44px field rows, no frame top gap',()=>{
 const css=read('src/styles/shared/account.css');
 assert.match(css,/\.donate-card \.eyebrow\{margin:0 0 8px\}/);
 assert.match(css,/\.donate-card>p\{[^}]*margin:0 auto\}/);
 assert.match(css,/\.donate-prefill\{[^}]*margin:16px auto 0/);
 assert.match(css,/\.donate-prefill-field input\{[^}]*min-height:44px/);
 assert.match(css,/\.donate-prefill-field button\{min-height:44px/);
 assert.match(css,/\.donate-frame-wrap\{margin-top:16px\}/);
 assert.doesNotMatch(css,/\.donate-frame\{[^}]*margin-top/);
});

test('rewards/help/info portal cards: gaps, cta rows, dark filter, paw hunt label',()=>{
 const account=read('src/styles/shared/account.css');
 assert.match(account,/\.account-content>\.portal-card\+\.portal-card[^}]*margin-top:16px/);
 assert.match(account,/\.portal-card p>\.cta\{margin:4px 8px 4px 0\}/);
 const rewards=read('src/pages/RewardsPage.jsx');
 assert.match(rewards,/id="rewards-filter" className="help-search-input"/);
 assert.match(rewards,/paw_hunt:"Paw Hunt"/);
});

// Mark's signed-in /account screenshot (2026-12-27): Recovery email had no
// card, every section card carried 16px of dead padding (Parental showed it
// as an inner rectangle), and the COMING SOON badge squeezed the
// verification-codes title into three lines.
test('account cards: no dead padding, recovery row keeps its card, badges wrap under titles',()=>{
 const css=read('src/styles/shared/account.css');
 // Specificity beats mobile .account-content .portal-card{padding:16px},
 // which is imported later at equal specificity.
 for(const rule of [
  /\.account-content\.account-bc \.account-section\{padding:0/,
  /\.account-content\.account-bc \.account-shortcut-card\{padding:6px 0/,
  /\.account-content\.account-bc \.account-management-card\{padding:14px\}/,
  /\.account-content\.account-bc \.account-profile-card\{[^}]*padding:16px 14px\}/,
  /\.account-content\.account-bc \.account-rail-nav\{display:grid;gap:2px;padding:12px\}/,
 ]) assert.match(css,rule);
 // Transparent flat treatment is scoped to rows inside the shortcut card;
 // the standalone Recovery email row keeps border/background/radius.
 assert.match(css,/\.account-bc a\.account-link-row-flat\{border:0;box-shadow:none;background:transparent\}/);
 assert.doesNotMatch(css,/\.account-bc a\.account-link-row\{border:0/);
 assert.match(css,/a\.account-link-row:not\(\.account-link-row-flat\)\{border:1px solid var\(--cyber-border\);border-radius:18px;background:linear-gradient/);
 // Narrow rows: badge on its own line under the text, chevron stays put.
 assert.match(css,/@media\(max-width:560px\)\{[^}]*\.account-section-toggle,[^{]*\{display:grid;grid-template-columns:38px minmax\(0,1fr\) auto/);
 assert.match(css,/\.account-section-toggle \.pup-session-tag,[^{]*\{grid-column:2;grid-row:2;justify-self:start\}/);
 assert.match(css,/\.account-section-toggle \.pup-session-tag,[^{]*\{flex:none;white-space:nowrap\}/);
 // Verification method rows and the session-length field match the rest.
 assert.match(css,/\.pup-security-method>div\{flex:1 1 160px/);
 assert.match(css,/\.account-bc #account-session-choice\{display:block;width:100%/);
 // Patch notes announce the account tidy-up in the Dec 27 entry.
 assert.match(read('src/pages/PatchNotesPage.jsx'),/Account page tidy-up: section cards are compact again/);
});
