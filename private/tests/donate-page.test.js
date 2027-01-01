import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pagePreviewFor} from '../src/lib/pageMetadata.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('/donate links to the Ko-fi checkout with a clear button instead of a blank embed',()=>{
 const app=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 assert.ok(app.includes(String.raw`[/^\/donate\/?$/,"donate"]`));
 assert.match(app,/"donate":\(\)=><DonatePage\/>/);
 assert.doesNotMatch(app,/<iframe className="donate-frame"/);
 assert.match(app,/<a className="cta cta-primary donate-kofi-button" href="https:\/\/ko-fi.com\/harleytg_" target="_blank" rel="noopener noreferrer"><i className="fas fa-heart" aria-hidden="true"\/> Donate on Ko-fi <i className="fas fa-arrow-up-right-from-square" aria-hidden="true"\/><\/a>/);
 assert.doesNotMatch(app,/#checkoutModal/);
 assert.ok(app.includes('["/donate","fa-heart","Donate",page==="donate"]'));
 assert.ok(app.includes('Include my Paw ID info'));
 assert.ok(app.includes('"Paw ID: "+account.username'));
 assert.ok(app.includes('verifyPuppySession(client)'));
 assert.match(read('../middleware.js'),/isMetadataPath/);assert.match(read('src/lib/pageMetadata.js'),/"\/donate"/);
 assert.equal(pagePreviewFor('/donate').title,'Donate | Puppy Clicker');
 assert.equal(pagePreviewFor('/donate/').url,'https://puppy-clicker.vercel.app/donate');
});
