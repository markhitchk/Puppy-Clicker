import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('sign-in gate is page-aware with return note and demo link',()=>{
 const gate=read('src/game/web/AccountGate.jsx');
 assert.match(gate,/GUEST_PAGES/);
 assert.match(gate,/Try the free demo/);
 assert.match(gate,/After signing in you will stay on this page/);
 assert.doesNotMatch(gate,/SET UP YOUR ACCOUNT/);
 assert.match(read('src/pages/Leaderboard.jsx'),/guestTitle="Leaderboard"/);
 assert.match(read('src/pages/CommunityChat.jsx'),/guestTitle="Community Chat"/);
 assert.match(gate,/not end-to-end encrypted/);
});
test('rewards and redeem guest states explain and prioritize sign-in',()=>{
 const rewards=read('src/pages/RewardsPage.jsx'),redeem=read('src/pages/RedeemPage.jsx');
 assert.match(rewards,/cta cta-primary" href="\/account">Sign in/);
 assert.match(rewards,/pending claims wait here/);
 assert.match(redeem,/PUP-XXXX-2026/);
 assert.match(redeem,/cta cta-primary" href="\/account">Sign in/);
 assert.match(redeem,/Where Puppy Codes come from/);
});
test('home cards link and demo explains itself',()=>{
 const app=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx')),demo=read('src/pages/HomePlayDemo.jsx');
 assert.match(app,/<a className="feature-card" href="\/pupdex">/);
 assert.match(app,/Demo needs no account\. Play uses your Paw ID/);
 assert.match(demo,/more Treats/);
 assert.match(demo,/Starts the demo over/);
 assert.match(app,/const showHeader=page!=="play"\|\|mobileShell/);
});
test('support is a hub and donate explains Ko-fi name',()=>{
 const app=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 assert.match(app,/Help &amp; Support topics/);
 assert.match(app,/HARLEY-THE-GAMER/);
 assert.match(app,/donate-frame-wrap/);
 assert.ok(app.indexOf('Checkout not loading below?')<app.indexOf('donate-frame"'));
});
test('legal hub is routed, in nav, metadata, sitemap and search',()=>{
 const app=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 assert.match(app,/\["\/legal","fa-file-contract"/);
 assert.match(app,/legal\|policies/);
 assert.match(app,/"legal-hub":\(\)=><PoliciesHub\/>/);
 assert.match(read('src/lib/pageMetadata.js'),/"\/legal":\{title:"Legal \| Puppy Clicker"/);
 assert.match(read('../middleware.js'),/isMetadataPath/);assert.match(read('src/lib/pageMetadata.js'),/"\/legal"/);
 assert.match(read('../public/sitemap.xml'),/puppy-clicker\.vercel\.app\/legal</);
 assert.doesNotMatch(read('../public/sitemap.xml'),/puppy-clicker\.vercel\.app\/policies/);
 assert.match(read('src/qol/qol.js'),/\['Legal','\/legal'/);
 const vercel=JSON.parse(read('../vercel.json'));
 assert.deepEqual(vercel.redirects.find(r=>r.source==='/policies'),
  {source:'/policies',destination:'/legal',permanent:true});
});
test('honest states: notifications, storage, help, overlays, xmas',()=>{
 const settings=read('src/pages/BrowserSettings.jsx');
 assert.match(settings,/checked=\{permission==='granted'&&notifCats\[cat\]\} disabled=\{permission!=='granted'\}/);
 assert.match(settings,/is-danger/);
 assert.match(settings,/' GB'/);
 const help=read('src/pages/HelpPage.jsx');
 assert.match(help,/help-search-input/);assert.match(help,/help-jump-chips/);
 assert.doesNotMatch(help,/Meet the puppies/);
 const notices=read('src/components/QolNotices.jsx');
 assert.match(notices,/activeNotice/);assert.match(notices,/cookieChoiceMade/);
 assert.match(read('src/components/WebAppInstallBanner.jsx'),/readCookieChoice/);
 const cal=read('src/game/web/WebAdventCalendar.jsx');
 assert.match(cal,/ready to open after sign-in/);
 assert.match(cal,/midnight UTC/);
});
test('pupdex compact filters, counts, no internal id in details',()=>{
 const meet=read('src/pages/MeetPuppies.jsx');
 assert.doesNotMatch(meet,/v2_dev_pup","test_v1/);
 assert.match(meet,/meet-puppy-filter-count/);
 assert.match(meet,/Back to top/);
 const details=read('src/components/PuppyCollectionDetails.jsx');
 assert.doesNotMatch(details,/meet-detail-asset-id/);
 assert.match(details,/View full artwork/);
 assert.match(read('src/admin/CreatorSubmissions.jsx'),/>Sign in<\/a>/);
});
