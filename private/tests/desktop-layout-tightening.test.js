import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync(new URL('../src/game/App.jsx',import.meta.url),'utf8');
const design=readFileSync(new URL('../src/game/web/WebsiteDesign.jsx',import.meta.url),'utf8');
const artwork=readFileSync(new URL('../src/game/web/PuppyArtwork.jsx',import.meta.url),'utf8');
const accountCss=readFileSync(new URL('../src/styles/shared/account.css',import.meta.url),'utf8');
const gameCss=readFileSync(new URL('../src/styles/shared/game.css',import.meta.url),'utf8');

test('desktop Play portrait is height-fitted and frame matches it',()=>{
 assert.match(app,/layout\.portrait=Math\.min\(260,Math\.max\(200/);
 assert.match(design,/const portraitFrame=portraitSize\|\|\(desktop\?260:270\)/);
 assert.match(design,/minHeight:desktop\?portraitFrame\+12:196/);
 assert.doesNotMatch(design,/desktop\?360/);
});

test('desktop Play cards are tight and do not stack over energy/tap',()=>{
 assert.match(app,/playDashboard:\{flexDirection:'row',gap:12/);
 assert.match(app,/playTapDesktop:\{minHeight:64/);
 assert.match(app,/playNextRewardDesktop:\{paddingHorizontal:14,paddingVertical:12/);
 assert.match(app,/playBannerOverlayDesktop:\{top:12,left:14,right:14\}/);
});

test('puppy artwork cannot show a blue selection/drag rectangle',()=>{
 assert.match(artwork,/draggable=\{false\}/);
 assert.match(artwork,/backgroundColor:'transparent',userSelect:'none',WebkitUserDrag:'none'/);
 assert.match(gameCss,/\.puppy-artwork\{[^}]*background:transparent;user-select:none;-webkit-user-drag:none\}/);
});

test('desktop account cards use tight consistent gaps',()=>{
 assert.match(accountCss,/\.account-layout\{grid-template-columns:300px minmax\(0,1fr\);gap:12px\}/);
 assert.match(accountCss,/\.account-rail\{display:grid;gap:10px;/);
 assert.doesNotMatch(accountCss,/\.account-main\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:16px;/);
});

test('expanded desktop account cards stay centered in independent columns',()=>{
 assert.match(accountCss,/\.account-main\{display:block;columns:2;column-gap:10px\}/);
 assert.match(accountCss,/\.account-main>\*\{break-inside:avoid;margin:0 0 10px;width:100%;box-sizing:border-box\}/);
 assert.match(accountCss,/#account-details,.account-main>\.account-shortcut-card,.account-main>\.account-management-card\{column-span:all\}/);
 assert.match(accountCss,/\.account-bc \.account-section,\.account-bc \.account-section-body\{width:100%;box-sizing:border-box\}/);
 assert.doesNotMatch(accountCss,/grid-template-areas:"details details"/);
});
