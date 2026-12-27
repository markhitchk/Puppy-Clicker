import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// Mark's pick (2026-12-27): Favorite is just the heart — outline until
// tapped, then solid #FF5C9D pink. No circle, pill or gray button,
// everywhere the control appears.
test('no gray Favorite pill remains anywhere',()=>{
 for(const file of ['src/pages/MeetPuppies.jsx','src/styles/shared/qol.css',
  'src/components/PuppyCollectionCard.jsx','src/components/PuppyCollectionDetails.jsx']){
  assert.doesNotMatch(read(file),/meet-puppy-fav/,file);
 }
});

test('card heart: outline to filled pink, 44px hit area, pressed state, no select trigger',()=>{
 const card=read('src/components/PuppyCollectionCard.jsx');
 assert.match(card,/collection-card-favorite-btn/);
 assert.match(card,/favorite\?'fas':'fa-regular'/);
 assert.match(card,/aria-pressed=\{favorite\}/);
 assert.match(card,/event\.preventDefault\(\);event\.stopPropagation\(\)/);
 const css=read('src/styles/collection-card.css');
 assert.match(css,/button\.collection-card-favorite-btn\{[^}]*width:44px;height:44px/);
 // Compact glyph (Mark: hearts too big) inside the 44px hit area.
 assert.match(css,/button\.collection-card-favorite-btn\{[^}]*font-size:20px/);
 assert.match(css,/\.collection-card-favorite\{[^}]*font-size:20px/);
 assert.match(css,/background:transparent/);
 assert.match(css,/#FF5C9D/);
 assert.match(css,/prefers-reduced-motion/);
});

test('details heart row on web and native, inventory indicator pink',()=>{
 const details=read('src/components/PuppyCollectionDetails.jsx');
 assert.match(details,/meet-detail-favorite/);
 assert.match(details,/favorite\?'Favorited':'Favorite'/);
 assert.match(details,/Tap to remove/);
 const dialog=read('src/game/src/components/PuppyDetailsDialog.jsx');
 assert.match(dialog,/regular=\{!favorite\} size=\{24\}/);
 assert.match(read('src/styles/shared/puppy-dialog.css'),/\.meet-detail-favorite i\{font-size:24px/);
 assert.match(dialog,/#FF5C9D/);
 const inventory=read('src/game/src/components/GameInventoryScreen.jsx');
 assert.match(inventory,/favoriteChip/);
 assert.doesNotMatch(inventory,/s\.pillText><GameIcon name="fa-heart"/);
});

test('roster hearts match: compact 20px outline to pink, 44px tap area',()=>{
 const app=read('src/game/App.jsx');
 assert.match(app,/rosterHeart:\{width:44,height:44/);
 assert.equal((app.match(/regular=\{!fav\w*\} size=\{20\}/g)||[]).length,1);
 assert.equal((app.match(/regular=\{!selectedFavorite\} size=\{20\}/g)||[]).length,1);
});

test('every HTML entry loads the Font Awesome stylesheet',()=>{
 // /pupdex serves pupdex.html, which shipped without the FA stylesheet:
 // every fa-* glyph on the page (favorite hearts included) was invisible.
 for(const entry of ['../../index.html','../../pupdex.html','../../creator.html']){
  assert.match(readFileSync(new URL(entry,import.meta.url),'utf8'),
   /font-awesome\/6\.5\.2\/css\/all\.min\.css/,entry);
 }
});

test('outline heart renders on both platforms',()=>{
 const icon=read('src/game/src/components/GameIcon.jsx');
 assert.match(icon,/fa-regular/);
 assert.match(icon,/FontAwesome6Free-Regular/);
 const mobile=read('mobile/App.jsx');
 assert.match(mobile,/fa-regular-400\.ttf/);
});
