import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {detectAltReviewCases,networkBucket} from '../src/lib/altReview.js';
import {buildAltReviewEmail} from '../src/lib/altReviewEmail.js';
import {validateAltReviewAction,altReviewDedupeKey} from '../../api/_lib/altReviewAdmin.js';

const MAC_SAFARI='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6.2 Safari/605.1.15';
const base=(id,username,extra={})=>({id,playerUuid:'p-'+id,username,status:'active',
 createdAt:'2026-12-11T22:24:00Z',registrationIps:[],ips:[],browserSessionIds:[],
 installationIds:[],userAgents:[MAC_SAFARI],activeWindows:[],...extra});

test('school-network pattern groups into one case without raw IPs in evidence',()=>{
 const cases=detectAltReviewCases([
  base('a','chopperpincess',{registrationIps:['203.0.113.10'],ips:['203.0.113.10','198.51.100.20'],
   browserSessionIds:['sess-1'],contactEmail:'one@example.com',
   activeWindows:[['2026-12-15T20:53:00Z','2026-12-15T20:57:00Z']]}),
  base('b','choprindog',{createdAt:'2026-12-12T13:15:00Z',
   registrationIps:['203.0.113.10'],ips:['203.0.113.10'],browserSessionIds:['sess-1']}),
  base('c','stellipup',{createdAt:'2026-12-15T20:56:41Z',
   registrationIps:['198.51.100.44'],ips:['198.51.100.44'],
   browserSessionIds:['sess-2'],activeWindows:[['2026-12-15T20:56:41Z','2026-12-15T20:56:41Z']]}),
 ]);
 assert.equal(cases.length,1);
 assert.deepEqual(cases[0].accounts.map(a=>a.username),
  ['chopperpincess','choprindog','stellipup']);
 const types=cases[0].evidence.signals.map(s=>s.type);
 assert.ok(types.includes('shared_browser_session'));
 assert.ok(types.includes('shared_registration_ip'));
 assert.ok(types.includes('shared_network'));
 assert.equal(cases[0].evidence.registrationIpCount,2);
 assert.equal(cases[0].evidence.sharedNetwork,true);
 assert.doesNotMatch(JSON.stringify(cases[0].evidence),/203\.0\.113|198\.51\.100|sess-|example\.com/);
});

test('shared IP alone is a low-severity shared-network case, close creation alone is nothing',()=>{
 const shared=detectAltReviewCases([
  base('a','one',{ips:['203.0.113.9']}),
  base('b','two',{createdAt:'2026-12-11T23:00:00Z',ips:['203.0.113.9']}),
 ]);
 assert.equal(shared.length,1);
 assert.equal(shared[0].severity,'low');
 const closeOnly=detectAltReviewCases([
  base('a','one',{ips:['203.0.113.9']}),
  base('b','two',{createdAt:'2026-12-11T23:00:00Z',ips:['192.0.2.9']}),
 ]);
 assert.equal(closeOnly.length,0);
});

test('whitelisted separate-users group is not re-flagged; a new member is',()=>{
 const accounts=[
  base('a','one',{browserSessionIds:['s']}),
  base('b','two',{browserSessionIds:['s']}),
 ];
 assert.equal(detectAltReviewCases(accounts,
  [{status:'closed_separate_users',accountIds:['a','b']}]).length,0);
 const withNew=[...accounts,base('c','three',{browserSessionIds:['s']})];
 const cases=detectAltReviewCases(withNew,
  [{status:'closed_separate_users',accountIds:['a','b']}]);
 assert.equal(cases.length,1);
 assert.deepEqual(cases[0].accountIds,['a','b','c']);
});

test('staff and test accounts are excluded',()=>{
 const cases=detectAltReviewCases([
  base('a','harleytg',{role:'DEVELOPER',browserSessionIds:['s']}),
  base('b','test',{browserSessionIds:['s']}),
  base('c','puptest1217',{browserSessionIds:['s']}),
  base('d','player',{browserSessionIds:['s']}),
 ]);
 assert.equal(cases.length,0);
});

test('shared email and Discord are strong signals; buckets are coarse',()=>{
 const cases=detectAltReviewCases([
  base('a','one',{contactEmail:'Same@Example.com'}),
  base('b','two',{contactEmail:'same@example.com'}),
  base('c','three',{discordUserId:'123'}),
  base('d','four',{discordUserId:'123'}),
 ]);
 assert.equal(cases.length,2);
 assert.equal(networkBucket('203.0.113.10'),'203.0.113.0/24');
 assert.equal(networkBucket('not-an-ip'),null);
});

test('alt review email uses ban template, site logos, PupEye line, no raw IP',()=>{
 const email=buildAltReviewEmail({
  recipientUsername:'<b>chopperpincess</b>',contactEmail:'private@example.com',
  accounts:[
   {username:'chopperpincess',createdAt:'2026-12-11T22:24:00Z'},
   {username:'choprindog',createdAt:'2026-12-12T13:15:00Z'},
   {username:'stellipup',createdAt:'2026-12-15T20:56:41Z'},
  ],
  evidence:{registrationIpCount:2,sharedNetwork:true},
 });
 assert.match(email.subject,/3 accounts separate players/);
 assert.match(email.html,/PUP ACCOUNT · PUPEYE ANTI-CHEAT/);
 assert.match(email.html,/assets\/logos\/puppy_clicker\.png/);
 assert.match(email.html,/assets\/logos\/harleys_studios\.png/);
 assert.match(email.html,/assets\/logos\/PupEye\.png/);
 assert.match(email.html,/issued by PupEye, Puppy Clicker/);
 assert.match(email.html,/3 Pup Accounts registered via 2 IP addresses/);
 assert.match(email.html,/school or shared network/);
 assert.match(email.html,/discord\.gg\/HcZweHchbv/);
 assert.match(email.html,/harleytg\.hq@gmail\.com/);
 assert.match(email.html,/Never send your password or Parental PIN/);
 assert.match(email.html,/parent or guardian/i);
 assert.doesNotMatch(email.html,/<b>chopperpincess<\/b>|private@example\.com|203\.0\.113/);
 assert.match(email.text,/one Pup Account/);
});

test('admin action validation fails closed',()=>{
 assert.equal(validateAltReviewAction({action:'users'}),null);
 assert.throws(()=>validateAltReviewAction({action:'alt-review-approve',caseId:'nope'}));
 assert.throws(()=>validateAltReviewAction({action:'alt-review-close',
  caseId:'123e4567-e89b-42d3-a456-426614174000',resolution:'ban'}));
 assert.equal(validateAltReviewAction({action:'alt-review-list'}).force,false);
 assert.equal(altReviewDedupeKey(['b','a']),altReviewDedupeKey(['a','b']));
});

test('terms state one Pup Account per player on every surface',()=>{
 const md=readFileSync(new URL('../src/legal/terms-of-use.md',import.meta.url),'utf8');
 const docs=JSON.parse(readFileSync(
  new URL('../src/game/assets/legal/documents.json',import.meta.url),'utf8'));
 for(const text of [md,docs.terms]){
  assert.match(text,/Each player may only have one Pup Account/);
  assert.match(text,/Alt accounts/);
  assert.match(text,/not by itself\s+an alt-account violation|not by itself an alt-account violation/);
 }
});
