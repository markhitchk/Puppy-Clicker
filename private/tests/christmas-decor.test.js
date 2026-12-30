import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('christmas decorations share the snow gate exactly',()=>{
 const app=read('src/App.jsx');
 // One gate expression drives snow, header/footer/home/demo decor and
 // the card-bow dataset: admin winter effects + user Winter theme,
 // creator routes excluded.
 assert.match(app,/const winterGate=!\/\^\\\/creator\(\?:\\\/\|\$\)\/\.test\(path\)&&winterEnabled\(eventSettings\)&&winterSnow;/);
 // Play excluded (Mark 2026-12-30): no Christmas decor/snow on /play.
 assert.match(app,/const christmasDecorOn=winterGate&&!newYearDecorOn&&page!=="play";/);
 assert.match(app,/\{winterGate&&page!=="play"&&<WinterSnow\/>\}/);
 assert.match(app,/<Header christmasDecor=\{christmasDecorOn\} newYearDecor=\{newYearDecorOn\}/);
 assert.match(app,/<BrandFooter christmasDecor=\{christmasDecorOn\} newYearDecor=\{newYearDecorOn\}\/>/);
 assert.match(app,/"home":\(\)=><Home christmasDecor=\{christmasDecorOn\} newYearDecor=\{newYearDecorOn\}\/>/);
 assert.match(app,/"demo":\(\)=><DemoPage christmasDecor=\{christmasDecorOn\} newYearDecor=\{newYearDecorOn\}\/>/);
 assert.match(app,/dataset\.puppyChristmasDecor=christmasDecorOn\?"true":"false"/);
});

test('decor pieces are aria-hidden, tap-through and reuse christmas page colors',()=>{
 const decor=read('src/components/ChristmasDecor.jsx');
 const css=read('src/components/ChristmasDecor.css');
 for(const color of ['#ff9ab0','#fce5a0','#9be8ff','#a8edc6','#769c91','#185c50','#9fd6c9','#ab395b'])
  assert.ok(decor.includes(color)||css.includes(color),'missing existing color '+color);
 assert.match(decor,/data-testid="christmas-garland"/);
 assert.match(decor,/data-testid="christmas-wreath"/);
 assert.match(decor,/data-testid="christmas-tree"/);
 assert.match(decor,/data-testid="christmas-lights-arc"/);
 assert.match(decor,/data-testid="christmas-footer-decor"/);
 assert.ok((decor.match(/aria-hidden="true"/g)||[]).length>=5);
 for(const rule of ['.pup-xmas-garland{','.pup-xmas-wreath{','.pup-xmas-footer-decor{','.pup-xmas-hero-tree{','.pup-xmas-demo-tree{','.pup-xmas-arc{'])
  assert.match(css,new RegExp(rule.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'[^}]*pointer-events:none'));
 // Card bows: one shared rule, gated by the App dataset.
 assert.match(css,/html\[data-puppy-christmas-decor="true"\] :where\(\s*\.feature-card,\s*\.portal-card:not\(\.account-section\),\s*\.home-play-demo__panel\s*\)::after/);
 assert.match(css,/::after\{[^}]*pointer-events:none/);
});

test('event chip links the christmas page with a font awesome tree',()=>{
 const decor=read('src/components/ChristmasDecor.jsx');
 const home=read('src/pages/Home.jsx');
 assert.match(decor,/<a className="pup-xmas-event-chip" href="\/26xmas" data-testid="christmas-event-chip">/);
 assert.match(decor,/fas fa-tree/);
 assert.doesNotMatch(decor,/🎄|🎅/);
 assert.match(home,/newYearDecor\?<p className="pup-ny-chip-row"><NewYearEventChip\/><\/p>:christmasDecor&&<p className="pup-xmas-chip-row"><ChristmasEventChip\/><\/p>/);
 assert.match(home,/newYearDecor\?<NewYearLightsArc className="pup-ny-hero-arc"\/>:christmasDecor&&<ChristmasLightsArc className="pup-xmas-hero-arc"\/>/);
 assert.match(home,/\{!newYearDecor&&christmasDecor&&<ChristmasTreeDecor className="pup-xmas-hero-tree"\/>\}/);
});

test('demo gets arc and tree only, no hat on the puppy',()=>{
 const demo=read('src/pages/HomePlayDemo.jsx');
 assert.match(demo,/\{!newYearDecor&&christmasDecor&&<ChristmasTreeDecor className="pup-xmas-demo-tree"\/>\}/);
 assert.match(demo,/newYearDecor\?<NewYearLightsArc className="pup-ny-demo-arc"\/>:christmasDecor&&<ChristmasLightsArc className="pup-xmas-demo-arc"\/>/);
 assert.doesNotMatch(demo,/ChristmasEventChip/);
});

test('twinkle stops under the site reduced-motion switch',()=>{
 const css=read('src/components/ChristmasDecor.css');
 assert.match(css,/html\[data-puppy-reduced-motion="true"\] \.pup-xmas-garland-bulbs i,\s*html\[data-puppy-reduced-motion="true"\] \.pup-xmas-arc-bulb\{\s*animation:none!important;/);
});

test('patch notes announce the decorations',()=>{
 const notes=read('src/pages/PatchNotesPage.jsx');
 assert.match(notes,/More Christmas decorations across the website/);
 assert.match(notes,/Winter theme switch in Browser Settings/);
});
