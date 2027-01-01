
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {invitePathPreview,inviteCodeFromPath} from '../src/lib/friendInvitePreview.js';
import middleware from '../../middleware.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('/invite/<code> lands on the invite page like Kitty Tap',()=>{
 const app=read('src/App.jsx');
 assert.ok(app.includes(String.raw`[/^\/invite\/[^/]+\/?$/,"system-invite"]`));
 const page=read('src/pages/SystemInvitePage.jsx');
 assert.match(page,/readInviteCode/);
 assert.match(page,/mode=register&invite=/);
 assert.match(page,/Invited by <strong>\{inviter\}<\/strong>/);
});

test('invite path previews canonicalize to the shared /invite URL',()=>{
 assert.equal(inviteCodeFromPath('/invite/PUP-SYSTEM'),'PUP-SYSTEM');
 assert.equal(inviteCodeFromPath('/invite/harley/'),'harley');
 assert.equal(inviteCodeFromPath('/invite/system'),'system');
 assert.equal(inviteCodeFromPath('/invite/'),null);
 assert.equal(inviteCodeFromPath('/invite/a/b'),null);
 assert.equal(inviteCodeFromPath('/account'),null);
 const sys=invitePathPreview('PUP-SYSTEM','system');
 assert.equal(sys.title,'🐾 @system’s Invite to Puppy Clicker');
 assert.equal(sys.url,'https://puppy-clicker.vercel.app/invite/PUP-SYSTEM');
 const named=invitePathPreview('harley','harley');
 assert.equal(named.title,'🐾 @harley’s Invite to Puppy Clicker');
 assert.equal(named.url,'https://puppy-clicker.vercel.app/invite/harley');
 assert.equal(invitePathPreview('not a code',null),null);
});

test('middleware serves invite metadata for /invite/<code> and marks it noindex',async()=>{
 const before=globalThis.fetch;
 globalThis.fetch=async ()=>new Response('<!DOCTYPE html><html><head><title>Puppy Clicker</title></head><body></body></html>',{headers:{'content-type':'text/html'}});
 try{
  const response=await middleware(new Request('https://puppy-clicker.vercel.app/invite/harley'));
  assert.equal(response.status,200);
  const body=await response.text();
  assert.match(body,/You’re invited to Puppy Clicker!|Invite to Puppy Clicker/);
  assert.doesNotMatch(body,/Page Not Found/);
  assert.match(body,/og:url" content="https:\/\/puppy-clicker\.vercel\.app\/invite\/harley"/);
  assert.equal(response.headers.get('x-robots-tag'),'noindex, follow');
 }finally{
  globalThis.fetch=before;
 }
});
