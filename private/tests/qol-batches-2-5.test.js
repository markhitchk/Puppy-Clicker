import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SITE_PAGES,filterNotifications,formatNumber,normalizeRedeemCode,notFoundSuggestions,puppySearchEntries,recallViewState,rememberViewState,routeAlias,searchEntries,shouldOfferPerformanceMode,shouldShowWhatsNew,toggleFavorite} from '../src/qol/qol.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const mem=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};

test('global search finds pages, settings topics and puppies',()=>{
 assert.equal(searchEntries(SITE_PAGES,'help')[0].href,'/help');
 assert.equal(searchEntries(SITE_PAGES,'help & support')[0].href,'/help');
 assert.equal(searchEntries(SITE_PAGES,'winter snow')[0].href,'/settings');
 assert.equal(searchEntries(SITE_PAGES,'forgot password')[0].href,'/recovery');
 const pups=puppySearchEntries([{id:'v2_frost',name:'Frost',group:'v2',rarity:'rare'}]);
 assert.equal(searchEntries(pups,'frost')[0].href,'/pupdex?pup=v2_frost');
 const search=read('src/components/SiteSearch.jsx');
 assert.match(search,/ctrlKey\|\|event\.metaKey/);assert.match(search,/ArrowDown/);assert.match(search,/recentSearches/);
 const app=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 assert.match(app,/<SiteSearch\/>/);
 // Search lives in the Menu itself, not as a separate header button:
 // drawer tile + desktop More-list entry, one dialog, menu closes on open.
 assert.match(app,/menuSearch\("site-nav-search"/);
 assert.match(app,/menuSearch\("site-nav-search-more"/);
 assert.match(app,/Search Puppy Clicker<\/span><kbd>Ctrl K<\/kbd>/);
 assert.match(app,/puppy-open-site-search/);
 assert.doesNotMatch(app,/site-header-tools">[\s\S]{0,400}<SiteSearch\/>/);
 assert.doesNotMatch(search,/site-search-trigger/);
 assert.match(search,/returnFocus/);
 const qolCss=read('src/styles/shared/qol.css');
 assert.match(qolCss,/\.site-nav\.is-open>\.site-nav-search\{grid-column:1\/-1\}/);
 assert.match(qolCss,/@media \(min-width:1280px\)\{\.site-header \.site-nav>\.site-nav-search\{display:none\}/);
});
test('route aliases and smart 404 suggestions',()=>{
 assert.equal(routeAlias('/puppies/'),'/pupdex');assert.equal(routeAlias('/login'),'/account');
 assert.equal(routeAlias('/support'),null);
 assert.equal(routeAlias('/help'),null);assert.equal(routeAlias('/help/'),null);
 assert.equal(routeAlias('/pupeye'),null);
 assert.ok(notFoundSuggestions('/rewardz').length>=1);
 // Error screens keep exactly one Home button (49ed013), so the 404 page
 // intentionally no longer renders suggestion links.
 assert.doesNotMatch(read('src/pages/WebErrorPage.jsx'),/notFoundSuggestions/);
 assert.match((read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx')),/skip-link/);assert.match((read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx')),/rememberViewState\(key/);
});
test('view state and favorites persist through shared helpers',()=>{
 const s=mem();rememberViewState('pupdex',{query:'frost',category:'v2'},s);
 assert.deepEqual(recallViewState('pupdex',{query:''},s),{query:'frost',category:'v2'});
 assert.deepEqual(toggleFavorite('classic',s),['classic']);assert.deepEqual(toggleFavorite('classic',s),[]);
 const meet=read('src/pages/MeetPuppies.jsx');
 assert.match(meet,/recallViewState\('pupdex'/);assert.match(meet,/Owned only/);assert.match(meet,/Missing only/);
 assert.match(meet,/Recently viewed/);assert.match(meet,/V1 classics/);
});
test('redeem cleanup, number formatting, performance offer',()=>{
 assert.equal(normalizeRedeemCode(' pup ember_2026 '),'PUP-EMBER-2026');
 assert.match(read('src/pages/RedeemPage.jsx'),/normalizeRedeemCode/);
 assert.match(formatNumber(1500000,{compact:true}),/1\.5M/);
 assert.equal(formatNumber(1500000),'1,500,000');
 assert.equal(shouldOfferPerformanceMode({deviceMemory:2}),true);
 assert.equal(shouldOfferPerformanceMode({deviceMemory:8,hardwareConcurrency:8}),false);
});
test('help, PWA, metadata and discovery files',()=>{
 assert.match((read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx')),/\["\/help","help"\]/);
 assert.match((read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx')),/\["\/help","fa-circle-question","Help & Support",page==="help"\]/);
 assert.match((read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx')),/"help":\(\)=><HelpPage\/>/);
 assert.match((read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx')),/"pupeye":\(\)=><PupEyeOverview\/>/);
 assert.match(read('src/pages/HelpPage.jsx'),/Parental Controls \(for parents\)/);
 assert.match(read('src/pages/HelpPage.jsx'),/Android App/);
 const manifest=JSON.parse(read('../public/manifest.webmanifest'));
 assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'/');
 const sw=read('../public/sw.js');
 assert.match(sw,/startsWith\("\/api\/"\)/);assert.match(sw,/mode==="navigate"/);
 assert.match(read('../index.html'),/manifest\.webmanifest/);
 assert.match(read('src/main.jsx'),/serviceWorker\.register/);
 assert.match(read('../middleware.js'),/isMetadataPath/);for(const p of ["/redeem","/rewards","/demo","/help"])assert.ok(read("src/lib/pageMetadata.js").includes(JSON.stringify(p)),p);
 assert.match(read('../public/robots.txt'),/Sitemap:/);
 assert.match(read('../public/sitemap.xml'),/\/help/);
});
test('comfort presets, notification categories, whats new',()=>{
 const settings=read('src/pages/BrowserSettings.jsx');
 assert.match(settings,/QOL_PRESETS/);assert.match(settings,/NOTIFICATION_CATEGORIES/);
 assert.deepEqual(filterNotifications([{category:'reward'},{category:'pup'}],{reward:false,pup:true}).length,1);
 assert.equal(shouldShowWhatsNew(mem()),true);
 // One install offer sitewide: capture lives in pwaInstall/main, the
 // popup in WebAppInstallBanner; QolNotices has no install branch.
 assert.match(read('src/lib/pwaInstall.js'),/beforeinstallprompt/);
 assert.match(read('src/main.jsx'),/initPwaInstallCapture/);
 assert.doesNotMatch(read('src/components/QolNotices.jsx'),/beforeinstallprompt/);
 assert.match(read('src/components/QolNotices.jsx'),/Getting started/);
 // Notice actions use the site button styling, never browser-default gray:
 // primary actions (Got it / Use Performance Mode) are cyan,
 // secondary actions (Dismiss / Not now / Keep) are dark with a cyan border.
 const notices=read('src/components/QolNotices.jsx');
 assert.equal((notices.match(/qol-notice-primary/g)||[]).length,2);
 assert.match(notices,/className="qol-notice-primary" onClick=\{\(\)=>\{markWhatsNewSeen\(\)/);
 assert.doesNotMatch(notices,/className="qol-notice-primary" onClick=\{\(\)=>\{writeJson/);
 assert.doesNotMatch(notices,/className="qol-notice-primary" onClick=\{\(\)=>saveOnboarding/);
 const qolCss=read('src/styles/shared/qol.css');
 assert.match(qolCss,/\.qol-notice button\{[^}]*border:1px solid #406477;[^}]*background:#1b3243;[^}]*color:#eef8ff/);
 assert.match(qolCss,/\.qol-notice button\.qol-notice-primary\{[^}]*background:linear-gradient\(135deg,#51efff,#00c4e0\);color:#07141b/);
 assert.match(read('src/account/PasswordField.jsx'),/Caps Lock is on/);
});
