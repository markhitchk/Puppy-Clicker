import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSnowPile,SNOW_PILE_MAX,SNOW_PILE_STEP} from '../src/lib/snowPile.js';

test('snow pile columns never exceed the cap under concentrated landings',()=>{
 const pile=createSnowPile();
 pile.resize(363);
 // Hammer a single column the way a busy footer spot would be hit, with a
 // settle pass at the maximum frame delta after every landing.
 for(let frame=0;frame<20000;frame++){
  pile.accumulate(180,18,363);
  pile.settle(.05);
  assert.ok(pile.maxValue()<=SNOW_PILE_MAX,`frame ${frame} exceeded the pile cap`);
 }
 for(const value of pile.columns()){
  assert.ok(Number.isFinite(value),'pile column went non-finite');
  assert.ok(value>=0&&value<=SNOW_PILE_MAX,`pile column ${value} outside [0, ${SNOW_PILE_MAX}]`);
 }
 assert.ok(pile.at(180)>10,'the hammered column should still hold a real pile');
});

test('avalanche spreads a spike sideways without pushing neighbours past the cap',()=>{
 const pile=createSnowPile();
 pile.resize(363);
 for(let i=0;i<400;i++)pile.accumulate(180,18,363);
 const center=Math.round(180/SNOW_PILE_STEP);
 const before=pile.columns();
 assert.equal(before[center],SNOW_PILE_MAX);
 // The deposit kernel only reaches ±4 columns, so columns beyond that can
 // only gain snow via the avalanche.
 for(let frame=0;frame<60;frame++){
  pile.settle(.05);
  assert.ok(pile.maxValue()<=SNOW_PILE_MAX,'avalanche pushed a column past the cap');
 }
 const after=pile.columns();
 assert.ok(after[center+6]>before[center+6]||after[center-6]>before[center-6],'snow should avalanche into columns beyond the deposit area');
});

test('non-finite and oversized inputs cannot poison the pile',()=>{
 const pile=createSnowPile();
 pile.resize(363);
 pile.accumulate(Number.NaN,18,363);
 pile.accumulate(180,Number.NaN,Number.NaN);
 pile.settle(Number.NaN);
 pile.settle(9999);
 pile.settle(-5);
 assert.equal(pile.at(Number.NaN),0);
 for(const value of pile.columns()){
  assert.ok(Number.isFinite(value),'pile column went non-finite');
  assert.ok(value>=0&&value<=SNOW_PILE_MAX,`pile column ${value} outside [0, ${SNOW_PILE_MAX}]`);
 }
});

test('resize keeps existing heights and reseeds new columns under the cap',()=>{
 const pile=createSnowPile();
 pile.resize(120);
 for(let i=0;i<200;i++)pile.accumulate(60,18,120);
 const grown=pile.columns();
 pile.resize(720);
 const widened=pile.columns();
 assert.ok(widened.length>grown.length);
 assert.equal(widened[Math.round(60/SNOW_PILE_STEP)],grown[Math.round(60/SNOW_PILE_STEP)]);
 for(const value of widened)assert.ok(value>=0&&value<=SNOW_PILE_MAX);
 pile.resize(60);
 for(const value of pile.columns())assert.ok(value>=0&&value<=SNOW_PILE_MAX);
});

test('WinterSnow renders the pile through the guarded helper and clears in device pixels',()=>{
 const source=readFileSync(new URL('../src/pages/Christmas2026.jsx',import.meta.url),'utf8');
 // Pile state comes from the clamped helper, not ad-hoc local math.
 assert.match(source,/createSnowPile\(\)/);
 assert.match(source,/from '\.\.\/lib\/snowPile\.js'/);
 assert.doesNotMatch(source,/pile\[i\]=Math\.min\(PILE_MAX/);
 // The frame clear covers the whole backing store in device pixels under an
 // identity transform, so a stale scaled transform can never leave part of
 // the previous frame behind as trails or a smeared pile.
 assert.match(source,/setTransform\(1,0,0,1,0,0\)/);
 assert.match(source,/clearRect\(0,0,canvas\.width,canvas\.height\)/);
 // Canvas size is taken from the canvas element's own box (what the browser
 // actually displays) and re-synced on visualViewport resizes, which is how
 // Android Chrome reports dynamic-toolbar changes.
 assert.match(source,/getBoundingClientRect\(\)/);
 assert.match(source,/visualViewport/);
 // Snowflake glyphs, the winter toggle render path and mobile thinning
 // stay in place.
 assert.match(source,/snowflakeGlyphs=\['❅','❅','❆','❄'/);
 assert.match(source,/coarse\?20:42/);
 // Static snow is controlled by the site's own Reduced motion switch
 // only. The OS/browser prefers-reduced-motion signal (Android "Remove
 // animations") must not freeze the snowfall when Winter theme is on and
 // the site switch is off — that was the static-snow bug of 2026-12-10.
 assert.doesNotMatch(source,/matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
 assert.match(source,/loadWebPreferences\(\)\.reducedMotion/);
 assert.match(source,/WEB_PREFERENCES_CHANGED/);
 // A watchdog drives frames if requestAnimationFrame is paused/throttled
 // in a visible Android webview, so the snow can never sit in one frame.
 assert.match(source,/visibilityState==='visible'/);
 assert.match(source,/cancelAnimationFrame\(raf\);frame\(performance\.now\(\)\)/);
});
