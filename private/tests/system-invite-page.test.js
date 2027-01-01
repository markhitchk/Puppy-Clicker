import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pagePreviewFor} from '../src/lib/pageMetadata.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('/invite/system is the official @system QR landing page',()=>{
 const app=read('src/App.jsx');
 assert.match(app,/import SystemInvitePage from "\.\/pages\/SystemInvitePage\.jsx"/);
 assert.ok(app.includes(String.raw`[/^\/invite\/system\/?$/,"system-invite"]`));
 assert.match(app,/"system-invite":\(\)=><SystemInvitePage\/>/);
 const page=read('src/pages/SystemInvitePage.jsx');
 assert.match(page,/YOU'RE INVITED/);
 assert.match(page,/<h1>Join Puppy Clicker<\/h1>/);
 assert.match(page,/Invited by <strong>@system<\/strong>/);
 assert.ok(page.includes('<img className="system-invite-avatar" src="/assets/logos/puppy_clicker.png" alt="System profile picture"'));
 assert.doesNotMatch(page,/system-invite-avatar" aria-hidden="true">S</);
 assert.ok(page.includes('href="/account?mode=register&invite=system"'));
 assert.ok(page.includes('href="/demo"'));
 assert.ok(page.includes('href="/account"'));
 assert.match(page,/No friend request is sent automatically/);
 assert.match(read('../middleware.js'),/isMetadataPath/);assert.match(read('src/lib/pageMetadata.js'),/"\/invite\/system"/);
 assert.equal(pagePreviewFor('/invite/system').title,"🐾 @system’s Invite to Puppy Clicker");
 assert.equal(pagePreviewFor('/invite/system').description,"Join @system in Puppy Clicker! Collect adorable puppies, earn Treats and grow your pack. Create your free Paw ID to get started.");
 assert.equal(pagePreviewFor('/invite/system/').url,'https://puppy-clicker.vercel.app/invite/system');
});
