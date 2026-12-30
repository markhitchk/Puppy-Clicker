import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const header=read('src/components/SiteHeader.jsx');
const drawer=read('src/styles/shared/navigation-drawer.css');
const shared=read('src/styles/shared/navigation.css');
const mobile=read('src/styles/mobile/navigation.css');
const i18n=read('src/lib/communityI18n.js');

test('mobile Menu 1: Play CTA, quick tiles, grouped rows, no duplicates',()=>{
 assert.match(header,/site-nav-play-cta/);
 assert.match(header,/tr\("playJumpBack"\)/);
 assert.match(header,/\[pupdexLink,storeLink,menuGroups\[0\]\.links\[0\]\]\.map\(mobileTile\)/);
 // Main group excludes Play/PupDex/Store (CTA + tiles), Rewards excludes Rewards HQ (tile)
 assert.match(header,/links:\[homeLink,creatorLink,\.\.\.seasonalLinks\.map\(link=>\[\.\.\.link,true\]\),donateLink\]/);
 assert.match(header,/\{label:"Rewards",links:\[menuGroups\[0\]\.links\[1\]\]\}/);
 assert.doesNotMatch(header,/site-nav-language-row/);
 assert.match(drawer,/site-nav>\.puppy-language-picker\{display:flex/);
});

test('mobile Menu 1: seasonal links keep existing conditions, gold + LIMITED',()=>{
 assert.match(header,/christmasEnabled\(eventSettings\)\?\[\["\/26xmas","fa-gift","Christmas 2026"/);
 assert.match(header,/navVisible\(Date\.now\(\),localTimeZone\(\)\)\?\[\["\/newyear","fa-star","New Year 2027"/);
 assert.match(header,/site-nav-limited-chip/);
 assert.match(drawer,/a\.site-nav-mobile-row-seasonal\{color:#fde68a\}/);
});

test('mobile Menu 1: desktop nav order and More dropdown unchanged',()=>{
 assert.match(header,/const mainLinks=\[homeLink,playLink,pupdexLink,creatorLink,\.\.\.seasonalLinks,storeLink,donateLink\]/);
 assert.match(header,/<details className="site-nav-more" ref=\{moreRef\}>/);
 assert.match(shared,/\.site-nav-mobile-menu\{display:none\}/);
 assert.match(drawer,/\.site-header \.site-nav-mobile-menu\{display:flex/);
 assert.doesNotMatch(mobile,/site-nav\.is-open\{[^}]*display:grid/);
});

test('mobile Menu 1: new strings have en + es keys',()=>{
 assert.match(i18n,/menuMain:"Main",playJumpBack:"Jump back into the game",limited:"LIMITED"/);
 assert.match(i18n,/menuMain:"Principal",playJumpBack:"Vuelve al juego",limited:"LIMITADO"/);
});
