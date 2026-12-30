import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const page=read('src/pages/PupEyePages.jsx');
const status=page.slice(page.indexOf('export function PupEyeAccountStatus'));
const css=read('src/styles/shared/pupeye.css');
const mobile=read('src/styles/mobile/pupeye.css');

test('status v2 keeps fair-play logic untouched',()=>{
 assert.match(status,/body:\{action:"fairplay-status"\}/);
 assert.match(status,/\["clear","warning","restricted"\]\.includes\(data\.fairplay\.status\)/);
 assert.match(status,/setInterval\(/);
 assert.match(status,/\},60000\);/);
 assert.match(status,/banned\?\(\)=>window\.location\.reload\(\)/);
 assert.match(status,/role="alert"/);
 assert.doesNotMatch(status,/body:\{[^}]*username/);
});
test('status v2 shield hero, account card, tiles and next steps',()=>{
 assert.match(status,/pupeye-status-hero--v2/);
 assert.match(status,/src="\/assets\/logos\/PupEye\.png"/);
 assert.match(status,/PRIVATE ACCOUNT CHECK/);
 assert.match(status,/pupeye-status-pill/);
 assert.match(status,/ProfileAvatar account=\{pupAccount\}/);
 assert.match(status,/pupeye-status-chip/);
 const labels=[...status.matchAll(/StatusTile label="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(labels,["Web gameplay","PupEye Web fair play","Android / web","Last check"]);
 assert.match(status,/Auto re-checks every minute while open/);
 assert.match(status,/What your status means/);
});
test('status v2 keeps every link and the ban details',()=>{
 for(const href of ['"/pupeye"','"/help"','"/account"','"/recovery"','"/legal/privacy"'])
  assert.ok(status.includes('href='+href),href);
 for(const text of ["Public ban ID","Permanent unless lifted by staff","Expected end:",
  "Not checked during an account ban","Refresh my status","About PupEye","Help &amp; appeals",
  "My Pup Account","Account recovery","Privacy Policy"])
  assert.ok(status.includes(text),text);
});
test('status v2 tones cover good, warning, hold, danger, neutral',()=>{
 for(const tone of ["good","warning","hold","danger","neutral"])
  assert.match(css,new RegExp('pupeye-tone-'+tone));
 assert.match(mobile,/pupeye-status-tiles/);
 assert.match(css,/html\[data-puppy-theme="light"\] \.pupeye-status-tile/);
});
