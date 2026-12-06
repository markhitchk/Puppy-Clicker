import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('terms carry age eligibility, chat rules and donations/virtual currency',()=>{
 const terms=read('src/legal/terms-of-use.md');
 assert.match(terms,/## 2\. Who can play/);
 assert.match(terms,/below the age at which you can consent to online services where you live/);
 assert.match(terms,/parent or guardian must agree/);
 assert.match(terms,/Parental Controls/);
 // No invented minimum age.
 assert.doesNotMatch(terms,/\b(13|16|18) years (old|of age)\b/);
 assert.match(terms,/## 4\. Community chat rules/);
 for(const rule of [/harassment/,/personal information/,/spam, scams/,/impersonating/,/cheating, exploit or autoclicker/])
  assert.match(terms,rule);
 assert.match(terms,/held or removed/);
 assert.match(terms,/bans apply across the website and the Android app/);
 assert.match(terms,/## 7\. Donations and virtual currency/);
 assert.match(terms,/handled by Ko-fi under Ko-fi's own terms/);
 assert.match(terms,/does not grant in-game items, currency or gameplay advantages/);
 assert.match(terms,/no cash value/);
 assert.match(terms,/no real-money prizes/);
 assert.doesNotMatch(terms,/refund/i);
});

test('legal docs are versioned with what-changed and consistent dates',()=>{
 for(const file of ['src/legal/privacy-policy.md','src/legal/terms-of-use.md']){
  const doc=read(file);
  assert.match(doc,/\*\*Effective:\*\* December 6, 2026/,file);
  assert.match(doc,/\*\*Version:\*\* 2/,file);
  assert.match(doc,/\*\*What changed in this version:\*\*/,file);
 }
 const reader=read('src/LegalReader.jsx');
 assert.match(reader,/WHAT_CHANGED/);
 assert.match(reader,/legal-summary-changed/);
 assert.match(reader,/donations are voluntary/i);
 const hub=read('src/PoliciesHub.jsx');
 assert.equal((hub.match(/Effective December 6, 2026 · Version 2/g)||[]).length,2);
 // Website Activity Notice was not changed, so its date stays.
 assert.match(hub,/Last updated October 31, 2026/);
});

test('legal pages show a reading-progress indicator',()=>{
 const reader=read('src/LegalReader.jsx');
 assert.match(reader,/legal-reading-progress/);
 assert.match(reader,/role="progressbar"/);
 assert.match(reader,/aria-valuenow=\{readProgress\}/);
 const css=read('src/styles/shared/legal.css');
 assert.match(css,/\.legal-reading-progress\{position:fixed/);
 assert.match(css,/@media print\{\.legal-reading-progress\{display:none\}\}/);
});

test('leaderboard guest board serves only the opt-in public projection',()=>{
 const api=read('api/gifts.js');
 // Guest GET path exists; POST still requires an account.
 assert.match(api,/const account=req\.method==="GET"&&!hasAuth\?null:await current\(db,req\)/);
 assert.match(api,/guest:true/);
 assert.match(api,/account\?\.id\?\?null/);
 // Shared caching only for the identical public guest response.
 assert.match(api,/if\(!account\)res\.setHeader\("Cache-Control","public, max-age=60, s-maxage=300/);
 const core=read('api/_lib/leaderboardCore.js');
 assert.match(core,/const publicRow=\(\{rank,username,displayName,score\}\)=>\(\{rank,username,displayName,score\}\)/);
 const page=read('src/Leaderboard.jsx');
 assert.match(page,/guestFallback=\{<LeaderboardBody guest\/>\}/);
 assert.match(page,/Sign in to join the board/);
});
