import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../src/styles/shared/cursors.css',import.meta.url),'utf8');
const sync=readFileSync(new URL('../scripts/sync-puppy-pointers.mjs',import.meta.url),'utf8');
const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
const prefs=readFileSync(new URL('../src/game/web/preferences.js',import.meta.url),'utf8');
const pkg=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8'));
const states=['default','hover','click','text_select','link','grab','grabbing','not_allowed','working','precision','alternate','secondary'];
const art=[...states.map(state=>`puppy_pointer_${state}`),'paw_exact'];

test('site cursors are the puppy_pointer SVG pack from assets/cursors',()=>{
 for(const name of art){
  assert.ok(css.includes(`/assets/cursors/${name}.svg`),name);
  assert.ok(sync.includes(`'${name}'`),name);
 }
 assert.ok(sync.includes('../../assets/cursors/'));
 assert.ok(css.includes("--puppy-paw-exact: url('/assets/cursors/paw_exact.svg') 16 16"));
 assert.ok(!css.includes('data-puppy-cursor-theme'));
 assert.ok(!css.includes('paw_default'));
 assert.ok(!app.includes('paw_default'));
 assert.ok(app.includes("'/assets/cursors/sizes'"));
 assert.ok(app.includes("/assets/cursors/packs/${cursorPack}/sizes"));
 assert.ok(app.includes("['--puppy-paw-exact','paw_exact','pointer']"));
 assert.ok(!app.includes('puppy_pointer_${cursorTheme}'));
});
test('both Vite dev and build prepare the canonical cursor assets',()=>{
 assert.ok(pkg.scripts.dev.includes('node private/scripts/sync-puppy-pointers.mjs &&'));
 assert.ok(pkg.scripts.build.includes('node private/scripts/sync-puppy-pointers.mjs &&'));
});
test('website and game use preference theme, system theme, and mouse-only cursor rules',()=>{
 assert.match(css,/\@media\s*\(any-hover: hover\) and \(any-pointer: fine\)/);
 assert.ok(css.includes("data-testid='puppy-scratch-coating'"));
 assert.ok(css.includes("var(--puppy-not-allowed)"));
 assert.ok(app.includes('dataset.puppyCursorTheme'));
 assert.ok(app.includes('listenMedia(systemTheme)'));
 assert.ok(prefs.includes('detail:{...cleaned}'));
 assert.ok(app.includes('dataset.puppyTheme'));
 assert.ok(app.includes('dataset.puppyCursorTheme'));
});

test('nested controls inherit one cursor state and disabled wins over pressed/hover',()=>{
 const allElementsSelector="body *";
 assert.ok(css.includes(allElementsSelector));
 assert.ok(css.includes("cursor: var(--puppy-current-cursor, var(--puppy-default)) !important;"));
 // A single inherited custom property is used rather than overriding each
 // button child with a separate URL, which caused mismatches in nested RNW spans.
 assert.ok(!css.includes("cursor: var(--puppy-link) !important;"));
 assert.ok(css.includes(":where(:active)"));
 assert.ok(css.includes(":where(:hover)"));
 const pressed=css.indexOf("--puppy-current-cursor: var(--puppy-click);");
 const disabled=css.indexOf("--puppy-current-cursor: var(--puppy-not-allowed);");
 assert.ok(pressed>=0 && disabled>pressed);
 assert.ok(css.includes(":where(:disabled, [disabled], [aria-disabled='true'])"));
});
test('touch stops sticky mouse hover until an actual hardware pointer moves again',()=>{
 assert.ok(css.includes(":not([data-puppy-cursor-input='touch'])"));
 assert.ok(app.includes("root.dataset.puppyCursorInput=primaryMouse.matches?'mouse':'touch'"));
 assert.ok(app.includes("event.pointerType==='touch'"));
 assert.ok(app.includes("event.pointerType==='mouse'||event.pointerType==='pen'"));
 assert.ok(app.includes("addEventListener('pointerdown',pointerInput"));
 assert.ok(app.includes("addEventListener('pointermove',pointerMovement"));
 assert.ok(app.includes("addEventListener('pointerover',pointerMovement"));
 assert.ok(app.includes("removeEventListener('pointerdown',pointerInput"));
});


test('Puppy cursor uses the puppy_pointer SVG artwork with custom size CSS variables',()=>{
 const sized=readFileSync(new URL('../src/styles/shared/cursor-sizes.css',import.meta.url),'utf8');
 for(const [name,px] of [['compact',48],['default',64],['large',96]]){
  assert.ok(sized.includes(`html[data-puppy-cursor-size='${name}']`));
  for(const state of states)
   assert.ok(sized.includes(`/assets/cursors/sizes/puppy_pointer_${state}_${px}.svg`),state+' '+name);
  assert.ok(sized.includes(`/assets/cursors/sizes/paw_exact_${px}.svg`),'paw_exact '+name);
 }
 assert.ok(!sized.includes('paw_default'));
 assert.ok(sync.includes('const SIZES=[24,32,40,48,56,64,72,80,88,96]'));
 assert.ok(app.includes('root.dataset.puppyCursorSize=effectivePointerSizeKey(prefs)'));
 assert.ok(app.includes('const cursorSize=effectivePointerSize(prefs)'));
 assert.ok(app.includes('for(const [property,state,fallback] of puppyCursorVariants)'));
 assert.ok(app.includes('root.style.setProperty(property,'));
 assert.ok(app.includes('root.dataset.puppyPointerHalo=prefs.puppyPointerClickHighlight&&!prefs.reducedMotion'));
});

test("cursor hotspots: Classic V1 keeps old PNG point, painted packs arrow tip or center",()=>{
 assert.ok(app.includes("classic?[Math.floor(cursorSize/4),Math.floor(cursorSize/4)]"));
 assert.ok(app.includes("Math.floor(cursorSize*0.1)"));
 assert.ok(app.includes("Math.floor(cursorSize/2)"));
 assert.ok(app.includes("const fallbackSize=isAndroidPointerEnvironment()?cursorSize:Math.min(32,pointerSizeLimit())"));
 assert.ok(app.includes("if(signature!==cursorSignature)"));
 assert.ok(app.includes("classic?[Math.floor(fallbackSize/4),Math.floor(fallbackSize/4)]"));
 assert.ok(app.includes("Math.floor(fallbackSize*0.1)"));
 assert.ok(app.includes("cursorSize===fallbackSize?'':"));
 assert.ok(css.includes("(pointer: coarse)"));

 const sized=readFileSync(new URL('../src/styles/shared/cursor-sizes.css',import.meta.url),'utf8');
 for(const match of sized.matchAll(/precision_(\d+)\.png'\) (\d+) (\d+)/g)){
  assert.equal(Number(match[2]),Number(match[1])/4);
  assert.equal(Number(match[3]),Number(match[1])/4);
 }
});

test('all 13 cursors are wired to real states and shown in Settings preview',()=>{
 const settings=readFileSync(new URL('../src/pages/BrowserSettings.jsx',import.meta.url),'utf8');
 const game=readFileSync(new URL('../src/game/App.jsx',import.meta.url),'utf8');
 for(const state of [...states,'paw_exact']){
  assert.ok(settings.includes(`['${state}',`),state+' in preview');
  assert.ok(css.includes(`[data-cursor-state='${state}']`),state+' preview tile cursor');
 }
 // Real element wiring, not just data-attribute hooks.
 for(const needle of ["[aria-haspopup]","[data-testid='puppy-tap-target']",'button.secondary','canvas',"[aria-busy='true']",'progress',"[contenteditable]","[draggable='true']",":where(:disabled"])
  assert.ok(css.includes(needle),needle);
 assert.ok(game.includes('testID="puppy-tap-target"'));
 // Paw exact resting/hover on the tap target, click artwork while pressed,
 // disabled (cooldown) still wins last.
 const paw=css.indexOf("--puppy-current-cursor: var(--puppy-paw-exact);");
 const click=css.indexOf("--puppy-current-cursor: var(--puppy-click);");
 const disabled=css.indexOf("--puppy-current-cursor: var(--puppy-not-allowed);");
 assert.ok(paw>=0 && click>paw && disabled>click);
});

test('four choosable pointer packs, Classic V1 default',()=>{
 const settings=readFileSync(new URL('../src/pages/BrowserSettings.jsx',import.meta.url),'utf8');
 for(const pack of ['classic-v1','puppy-paw-tag','puppy-head','tennis-ball-paw']){
  assert.ok(prefs.includes(`'${pack}'`),pack);
  assert.ok(settings.includes(`'${pack}'`),pack);
 }
 for(const pack of ['puppy-paw-tag','puppy-head','tennis-ball-paw']){
  assert.ok(sync.includes(`'${pack}'`),pack);
  assert.ok(css.includes(`data-puppy-pointer-pack='${pack}'`),pack);
  for(const name of art){
   const svg=readFileSync(new URL(`../../assets/cursors/packs/${pack}/${name}.svg`,import.meta.url),'utf8');
   assert.ok(svg.includes('width="64"')&&svg.includes('data:image/png;base64,'),pack+' '+name);
   assert.ok(css.includes(`/assets/cursors/packs/${pack}/${name}.svg`),pack+' '+name+' css');
  }
 }
 assert.ok(prefs.includes("DEFAULT_POINTER_PACK='classic-v1'"));
 assert.ok(prefs.includes('puppyPointerPack:DEFAULT_POINTER_PACK'));
 assert.ok(app.includes('root.dataset.puppyPointerPack=cursorPack'));
 assert.ok(settings.includes("change('puppyPointerPack',id)"));
 assert.ok(settings.includes('Pointer pack'));
 for(const title of ['Classic V1','Puppy Paw + Tag','Puppy Head','Tennis Ball Paw'])
  assert.ok(settings.includes(title),title);
});
