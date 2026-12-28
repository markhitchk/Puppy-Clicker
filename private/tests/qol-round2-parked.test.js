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
 // No invented minimum age — Mark chose parent permission where the
 // law requires it, with no fixed age, in the terms and the summary.
 assert.doesNotMatch(terms,/\b(13|16|18) years (old|of age)\b/);
 assert.doesNotMatch(terms,/\b13 or older\b|\bmust be 13\b/i);
 const reader=read('src/pages/LegalReader.jsx');
 assert.doesNotMatch(reader,/\b13 or older\b|\bmust be 13\b/i);
 assert.match(reader,/below the age where you can consent to online services where you live, a parent or guardian must agree and supervise/);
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
 for(const [file,date,version] of [['src/legal/privacy-policy.md','December 28, 2026','3'],['src/legal/terms-of-use.md','December 6, 2026','2']]){
  const doc=read(file);
  assert.match(doc,new RegExp('\\*\\*Effective:\\*\\* '+date),file);
  assert.match(doc,new RegExp('\\*\\*Version:\\*\\* '+version),file);
  assert.match(doc,/\*\*What changed in this version:\*\*/,file);
 }
 const reader=read('src/pages/LegalReader.jsx');
 assert.match(reader,/WHAT_CHANGED/);
 assert.match(reader,/legal-summary-changed/);
 assert.match(reader,/donations are voluntary/i);
 const hub=read('src/pages/PoliciesHub.jsx');
 assert.equal((hub.match(/Effective December 28, 2026 · Version 3/g)||[]).length,1);
 assert.equal((hub.match(/Effective December 6, 2026 · Version 2/g)||[]).length,1);
 // Website Activity Notice was not changed, so its date stays.
 assert.match(hub,/Last updated October 31, 2026/);
});

test('legal pages show a reading-progress indicator',()=>{
 const reader=read('src/pages/LegalReader.jsx');
 assert.match(reader,/legal-reading-progress/);
 assert.match(reader,/role="progressbar"/);
 assert.match(reader,/aria-valuenow=\{readProgress\}/);
 const css=read('src/styles/shared/legal.css');
 assert.match(css,/\.legal-reading-progress\{position:fixed/);
 assert.match(css,/@media print\{\.legal-reading-progress\{display:none\}\}/);
});

test('leaderboard guest board serves only the opt-in public projection',()=>{
 const api=read('../api/gifts.js');
 // Guest GET path exists; POST still requires an account.
 assert.match(api,/const account=req\.method==="GET"&&!hasAuth\?null:await current\(db,req\)/);
 assert.match(api,/guest:true/);
 assert.match(api,/account\?\.id\?\?null/);
 // Shared caching only for the identical public guest response.
 assert.match(api,/if\(!account\)res\.setHeader\("Cache-Control","public, max-age=60, s-maxage=300/);
 const core=read('../api/_lib/leaderboardCore.js');
 assert.match(core,/const publicRow=\(\{rank,username,displayName,score\}\)=>\(\{rank,username,displayName,score\}\)/);
 const page=read('src/pages/Leaderboard.jsx');
 assert.match(page,/guestFallback=\{<LeaderboardBody guest\/>\}/);
 assert.match(page,/Sign in to join the board/);
});

test('guest leaderboard loads without a session or Authorization header',()=>{
 const page=read('src/pages/Leaderboard.jsx');
 // Regression: guests render outside the account context, so client is
 // undefined; request() must not touch client.auth or demand a token
 // before the guest GET (live bug: "Cannot read properties of undefined
 // (reading 'auth')" instead of board rows).
 assert.match(page,/if\(!guest\)\{\s*\n\s*const session=await client\.auth\.getSession\(\);/);
 assert.doesNotMatch(page,/const request=useCallback\(async\(method,action\)=>\{\s*\n\s*const session=await client\.auth/);
 assert.match(page,/headers\.Authorization="Bearer "\+token;/);
 // Guests can never POST join/leave from the client either.
 assert.match(page,/\}else if\(method!=="GET"\)\{/);
 // Raw JS/network errors never reach players; only tagged plain-language
 // messages do, everything else maps to rankingUnavailable.
 assert.match(page,/playerMessage:true/);
 assert.match(page,/e\?\.playerMessage\?e\.message:tr\("rankingUnavailable"\)/);
 assert.doesNotMatch(page,/setError\(e\.message\)/);
});
