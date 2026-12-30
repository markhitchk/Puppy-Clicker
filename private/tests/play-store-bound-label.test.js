import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {routeAlias} from "../src/qol/qol.js";

const read=path=>readFileSync(new URL("../../"+path,import.meta.url),"utf8");
const app=read("private/src/game/App.jsx");

test("/shop aliases to the canonical /store",()=>{
 assert.equal(routeAlias("/shop"),"/store");
 assert.equal(routeAlias("/shop/"),"/store");
 assert.equal(routeAlias("/store"),null);
});

test("Play screen is clean: no Store promo, no bound note, no Christmas",()=>{
 // Mark 2026-12-30: nothing about the shop, no account-bound label and
 // no Christmas banner on Play (mobile + desktop). Slice the Play
 // components out of the shared game tree and assert absence there,
 // while the pill stays on the other screens (asserted below).
 const play=app.slice(app.indexOf("function PlayScreen("),app.indexOf("function CareScreen("));
 assert.ok(play.length>1000);
 assert.doesNotMatch(play,/PlayStorePromo|Store \u00b7 Ko-fi|Ko-fi shop/);
 assert.doesNotMatch(play,/BoundNote|puppyCopy|accessoryCopy/);
 assert.doesNotMatch(play,/ChristmasEventBanner|christmasBanner/);
 assert.doesNotMatch(app,/function PlayStorePromo|function ChristmasEventBanner/);
 // CURRENT PUPPY pill stays, dropping below the announcement banner
 // (the only banner left on Play) when one is up.
 assert.match(play,/top:announcement\?84:10,right:12/);
 assert.match(play,/CURRENT PUPPY/);
 assert.match(play,/<AnnouncementBanner announcement=\{announcement\} compact\/>/);
 // Site chrome: no Christmas decor or snow overlay on /play; the
 // Christmas event route itself is untouched.
 const web=read("private/src/App.jsx");
 assert.match(web,/const christmasDecorOn=winterGate&&!newYearDecorOn&&page!=="play";/);
 assert.match(web,/\{winterGate&&page!=="play"&&<WinterSnow\/>\}/);
 assert.match(web,/"xmas26":\(\)=>christmasEnabled\(eventSettings\)\?<Christmas2026/);
});

test("account-bound label is a solid readable pill, not tiny muted text",()=>{
 assert.match(app,/function BoundNote/);
 assert.match(app,/borderColor:C\.gold,borderRadius:999/);
 assert.match(app,/backgroundColor:C\.dark\?'rgba\(10,12,18,0\.94\)':'#FFFFFF'/);
 assert.match(app,/fontSize:12,lineHeight:16,fontWeight:'700',color:C\.text/);
 // No bound label anywhere in the game tree renders as tiny muted text.
 assert.doesNotMatch(app,/styles\.tiny\}><GameIcon name="fa-lock"/);
 // Roster + Shop accessory rows reuse the shared pill.
 assert.match(app,/<BoundNote copy=\{p\.copyState\}\/>/);
 assert.match(app,/<BoundNote copy=\{boundState\.puppies\[selected\.id\]}\/>/);
 assert.match(app,/<BoundNote copy=\{boundState\.accessories\[name\]}\/>/);
});

test("bound label sweep: settings, inventory, pupdex, asset viewer",()=>{
 const settings=read("private/src/game/src/components/SettingsScreen.jsx");
 assert.doesNotMatch(settings,/fontSize:10,color:'#D9D2FF'/);
 assert.match(settings,/borderColor:C\.gold,borderRadius:999/);
 const gameInventory=read("private/src/game/src/components/GameInventoryScreen.jsx");
 assert.match(gameInventory,/boundText:\{fontSize:12,lineHeight:17,fontWeight:'700',color:C\.text\}/);
 for(const path of ["private/src/game/web/WebPlayPupDex.jsx",
  "private/src/pages/MeetPuppies.jsx","private/src/pages/InventoryScreen.jsx",
  "private/src/game/web/PuppyAssetViewer.jsx"]){
  assert.match(read(path),/pup-bound-badge/,path);
 }
 assert.match(read("private/src/styles/collection-card.css"),
  /\.meet-puppy-badge\.pup-bound-badge\{[^}]*background:rgba\(10,12,18,\.94\);color:#fff/);
 assert.match(read("private/src/pages/InventoryScreen.jsx"),/pup-bound-text/);
});
