import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('creator mobile sticky mini-toolbar with undo/redo and quick tools',()=>{
 const jsx=read('src/creator/PupCreator.jsx');
 assert.match(jsx,/className="pc-mini-toolbar" role="toolbar" aria-label="Quick tools"/);
 assert.match(jsx,/pc-mini-toolbar[\s\S]{0,400}onClick=\{\(\)=>restore\(-1\)\}>Undo/);
 assert.match(jsx,/pc-mini-toolbar[\s\S]{0,600}onClick=\{\(\)=>restore\(1\)\}>Redo/);
 for(const tool of ['brush','eraser','fill','picker']) assert.match(jsx,new RegExp('\\["'+tool+'",'));
 assert.match(jsx,/aria-label="Paint color"/);
 const mobile=read('src/creator/PupCreator.mobile.css');
 assert.match(mobile,/@media\(max-width:620px\)\{\.pc-mini-toolbar\{display:flex;position:sticky;top:8px/);
 // Hidden on desktop so the three-column layout is unchanged.
 assert.match(read('src/creator/PupCreator.css'),/\.pc-mini-toolbar\{display:none\}/);
});

test('creator template picker disambiguates generations and offers lazy thumbnails',()=>{
 const jsx=read('src/creator/PupCreator.jsx');
 assert.match(jsx,/<option key=\{p\.id\} value=\{p\.id\}>\{p\.name\} \(\{g\.toUpperCase\(\)\}\)<\/option>/);
 assert.match(jsx,/aria-expanded=\{showTemplates\}/);
 assert.match(jsx,/Browse template thumbnails/);
 assert.match(jsx,/className="pc-template-grid"/);
 assert.match(jsx,/portraitThumbnail\(p\.id\)\|\|p\.preview/);
 assert.match(jsx,/loading="lazy"/);
 assert.match(jsx,/creatorTemplates\.filter\(p=>p\.generation===generation\)/);
});

test('creator draft actions explain disabled state, delete is danger styled',()=>{
 const jsx=read('src/creator/PupCreator.jsx');
 assert.match(jsx,/<button disabled=\{!hasDraft\} title=\{hasDraft\?"Restore the draft saved on this device":"No saved draft on this device yet"\}/);
 assert.match(jsx,/<button className="pc-danger" disabled=\{!hasDraft\}/);
 assert.match(jsx,/id="pc-no-draft-hint">Restore and Delete are unavailable until you save a draft/);
 assert.match(read('src/creator/PupCreator.css'),/button\.pc-danger\{border-color:#e05260/);
 // Last-saved timestamp is recorded on save/autosave and shown next to Save draft.
 assert.match(jsx,/className="pc-last-saved" aria-live="polite">\{lastSavedLabel\}/);
 assert.match(jsx,/"Last saved "\+new Date\(lastSaved\)/);
 assert.ok((jsx.match(/creatorDraftSavedAt/g)||[]).length>=3);
});

test('creator review submission waits for name, artwork and description with a hint',()=>{
 const jsx=read('src/creator/PupCreator.jsx');
 assert.match(jsx,/Add a puppy name before reviewing your submission\./);
 assert.match(jsx,/Paint something on the canvas before reviewing your submission\./);
 assert.match(jsx,/Add a description before reviewing your submission\./);
 assert.match(jsx,/<CreatorSubmit pack=\{pack\} ready=\{ready\} canReview=\{!reviewHint\} reviewHint=\{reviewHint\}\/>/);
 const submit=read('src/admin/CreatorSubmissions.jsx');
 assert.match(submit,/disabled=\{!ready\|\|busy\|\|!canReview\}/);
 assert.match(submit,/id="pc-review-hint">\{reviewHint\}/);
});

test('creator inputs have example placeholders and character counts',()=>{
 const jsx=read('src/creator/PupCreator.jsx');
 assert.match(jsx,/placeholder="e\.g\. Sprinkles the Brave"/);
 assert.match(jsx,/placeholder="e\.g\. A galaxy pup with star spots and a teal scarf\."/);
 assert.match(jsx,/\{name\.length\}\/80/);
 assert.match(jsx,/\{description\.length\}\/240/);
 // Existing limits are kept, not tightened.
 assert.match(jsx,/maxLength=\{80\}/);
 assert.match(jsx,/maxLength=\{240\}/);
});

test('creator export formats are explained and Reference spacing is fixed',()=>{
 const jsx=read('src/creator/PupCreator.jsx');
 assert.match(jsx,/className="pc-export-note">Export PNG is a flat 256 × 256 image to share; Export \.pup is the editable project file/);
 assert.ok(jsx.indexOf('pc-export-note')<jsx.indexOf('>Export .pup<'));
 assert.match(jsx,/<span>Reference guide: \{guide\}%<\/span>/);
 assert.doesNotMatch(jsx,/Reference\{guide\}/);
 assert.match(jsx,/<span>Zoom: \{zoom\}%<\/span>/);
});

test('press kit lists real asset sizes, dimensions and zip contents',()=>{
 const jsx=read('src/pages/PressKit.jsx');
 const assets=[
  ['../public/assets/logos/puppy_clicker.png','1024 × 1024 · 0.92 MB'],
  ['../public/assets/logos/harleys_studios.png','1254 × 1254 · 1.56 MB'],
  ['../public/assets/logos/PupEye.png','1254 × 1254 · 1.25 MB'],
  ['../public/assets/transparent/v1/v1_classic.png','1254 × 1254 · 0.95 MB'],
  ['../public/assets/transparent/v1/v1_golden.png','1254 × 1254 · 0.99 MB'],
  ['../public/assets/transparent/v1/v1_poodle.png','1254 × 1254 · 1.07 MB'],
  ['../public/assets/transparent/v1/v1_spotty.png','1024 × 1024 · 1.02 MB'],
 ];
 for(const [file,meta] of assets){
  assert.match(jsx,new RegExp(meta.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  // The printed size stays truthful against the shipped file (2dp MB).
  const mb=(statSync(new URL('../'+file,import.meta.url)).size/1e6).toFixed(2);
  assert.ok(meta.endsWith(mb+' MB'),file+' is '+mb+' MB, press kit says '+meta);
 }
 assert.match(jsx,/\{asset\.kind\} · PNG · \{asset\.meta\}/);
 assert.match(jsx,/press-zip-contents">The press kit \.zip \(about 7\.8 MB\) contains: puppy-clicker-fact-sheet\.txt, puppy-clicker-logo\.png, harleys-studios-logo\.png, pupeye-logo\.png, buddy-classic\.png, sunny\.png, mochi\.png and pepper\.png\./);
});

test('press kit date, demo CTA and copy labels',()=>{
 const jsx=read('src/pages/PressKit.jsx');
 assert.match(jsx,/className="press-updated">Press kit updated December 5, 2026</);
 assert.match(jsx,/<a className="pup-link-button" href="\/demo">Play the web edition<\/a>/);
 assert.doesNotMatch(jsx,/href="\/play">Play/);
 // Copy buttons carry a spaced accessible label ("Copy short description").
 assert.match(jsx,/aria-label=\{"Copy "\+label\.toLowerCase\(\)\}/);
 assert.match(jsx,/\{"Copy "\+label\.toLowerCase\(\)\}<\/button>/);
 assert.match(jsx,/\["Short description",SHORT\],\["Full description",LONG\]/);
 assert.doesNotMatch(jsx,/Copy\{label/);
});
