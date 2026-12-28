import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('policies hub links every policy page with plain-language cards',()=>{
 const hub=read('src/pages/PoliciesHub.jsx');
 assert.match(hub,/export default function PoliciesHub\(\)/);
 for(const [title,href] of [
  ['Privacy Policy','/legal/privacy'],['Terms of Use','/legal/terms'],
  ['Privacy Center','/account/privacy'],['Website Activity Notice','/privacy'],
  ['PupEye','/pupeye'],['Help & Support','/help']]){
  assert.ok(hub.includes('title:"'+title+'"'),title);
  assert.ok(hub.includes('href:"'+href+'"'),href);
 }
 assert.match(hub,/Parental Controls summary/);
 assert.match(hub,/Effective December 6, 2026 · Version 2/);
 assert.match(hub,/portal-card/);assert.match(hub,/eyebrow/);assert.match(hub,/cta cta-secondary/);
});

test('legal shell has one H1 (the document title), summary box and section links',()=>{
 const reader=read('src/pages/LegalReader.jsx');
 // Hero title is a styled paragraph, not a second H1.
 assert.match(reader,/className="legal-hero-title">\{tr\("legalTitle"\)\}/);
 assert.doesNotMatch(reader,/<h1>\{tr\("legalTitle"\)\}/);
 assert.equal((reader.match(/<h1/g)||[]).length,1,'only the markdown H1 renders as h1');
 assert.match(reader,/The short version/);
 assert.match(reader,/legal-summary/);
 assert.match(reader,/Effective December 6, 2026 · Version 2/);
 assert.match(reader,/legal-copy-link/);
 assert.match(reader,/Copy link to section/);
 assert.match(reader,/legal-jump-chips/);
 assert.match(reader,/Back to top/);
 assert.doesNotMatch(reader,/dangerouslySetInnerHTML/);
 const css=read('src/styles/shared/legal.css');
 assert.match(css,/@media\(min-width:761px\)\{[^}]*\.legal-contents nav\{display:flex!important\}/);
 assert.match(css,/@media print\{[^}]*\.legal-copy-link/);
 assert.match(css,/\.policies-hub-grid/);
});

test('legal section numbering is sequential and date wording is consistent',()=>{
 for(const file of ['src/legal/privacy-policy.md','src/legal/terms-of-use.md']){
  const doc=read(file);
  const numbers=[...doc.matchAll(/^## (\d+)\. /gm)].map(m=>Number(m[1]));
  assert.ok(numbers.length>=7,file+' has numbered sections');
  assert.deepEqual(numbers,numbers.map((_,i)=>i+1),file+' numbering has no gaps');
  assert.match(doc,file.includes('privacy')?/\*\*Effective:\*\* December 28, 2026/:/\*\*Effective:\*\* December 6, 2026/,file);
 }
});

test('privacy pages no longer collide by name',()=>{
 const activity=read('src/components/WebPrivacy.jsx');
 assert.match(activity,/<h1>Website Activity Notice<\/h1>/);
 assert.match(activity,/Last updated October 31, 2026/);
 for(const href of ['/settings','/account/privacy','/legal/privacy'])
  assert.ok(activity.includes('href="'+href+'"'),href);
 const center=read('src/privacy/PrivacyCenter.jsx');
 assert.match(center,/en:\{title:'Privacy Center'/);
 assert.doesNotMatch(center,/title:'Privacy & Data'/);
});

test('pupeye FAQ expands/collapses and status/appeal routes are plain',()=>{
 const pupeye=read('src/pages/PupEyePages.jsx');
 assert.match(pupeye,/Expand all answers/);
 assert.match(pupeye,/Collapse all answers/);
 assert.match(pupeye,/Sign-in required/);
 assert.match(pupeye,/href="\/help"/);
 assert.match(pupeye,/href="\/recovery"/);
 assert.doesNotMatch(pupeye,/authoritative/);
 assert.doesNotMatch(pupeye,/server-observed/);
});

test('recovery triage, disambiguated emails and no provider jargon in player copy',()=>{
 const recovery=read('src/account/RecoveryPage.jsx');
 assert.doesNotMatch(recovery,/Supabase Auth/);
 assert.match(recovery,/What do you need\?/);
 for(const anchor of ['#recovery-email','#recovery-discord','#recovery-status'])
  assert.ok(recovery.includes('href="'+anchor+'"'),anchor);
 for(const id of ['recovery-email','recovery-discord','recovery-status'])
  assert.ok(recovery.includes('id="'+id+'"'),id);
 assert.match(recovery,/Forgot password/);
 assert.match(recovery,/Forgot username/);
 assert.match(recovery,/Check my request/);
 assert.match(recovery,/Verified recovery email \(already linked to your account\)/);
 assert.match(recovery,/Contact email you used on the request/);
 assert.match(recovery,/cannot receive password-reset links/);
 // No invented response-time promise.
 assert.doesNotMatch(recovery,/within \d+ (hours|days)/);
});
