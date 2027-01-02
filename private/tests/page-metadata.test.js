import test from 'node:test';
import assert from 'node:assert/strict';
import {pageMetadataFor,pagePreviewFor,METADATA_PATHS,METADATA_ALIASES} from '../src/lib/pageMetadata.js';

test('every content route has its own metadata, home included',()=>{
 assert.equal(pagePreviewFor('/').url,'https://puppy-clicker.vercel.app/');
 assert.match(pagePreviewFor('/').title,/^Puppy Clicker/);
 assert.equal(pagePreviewFor('/does-not-exist').status,404); // unknown routes now get the noindex Page Not Found preview
 const titles=new Set();
 for(const path of METADATA_PATHS){
  const preview=pagePreviewFor(path);
  assert.ok(preview,`missing metadata for ${path}`);
  assert.ok(preview.title.includes('Puppy Clicker'),path);
  assert.ok(preview.description.length>=30,path);
  assert.equal(preview.url,'https://puppy-clicker.vercel.app'+(METADATA_ALIASES[path]&&pageMetadataFor(path)===pageMetadataFor(METADATA_ALIASES[path])&&!path.startsWith('/account')?METADATA_ALIASES[path]:path));
  titles.add(preview.title);
 }
 // Routes may share a title only for true aliases (account/register, settings pair, admin/bansys, press/presskit, patch-notes).
 // Aliases intentionally reuse the title of the page they open.
 assert.ok(titles.size>=METADATA_PATHS.length-4-Object.keys(METADATA_ALIASES).length);
});

test('key routes carry their expected titles',()=>{
 assert.match(pagePreviewFor('/pupdex').title,/PupDex/);
 assert.match(pagePreviewFor('/play').title,/Play Puppy Clicker/);
 assert.match(pagePreviewFor('/leaderboard').title,/Leaderboard/);
 assert.match(pagePreviewFor('/legal/terms').title,/Terms of Use/);
 assert.match(pagePreviewFor('/pupeye').title,/PupEye Anticheat/);
 assert.match(pagePreviewFor('/patch-notes').title,/Patch Notes & Updates/);
});

test('admin and personal pages are noindex; trailing slashes normalize',()=>{
 assert.equal(pagePreviewFor('/account/admin').noindex,true);
 assert.equal(pagePreviewFor('/account/admin/users').noindex,true);
 assert.equal(pagePreviewFor('/account/admin/pupeye-web').title,'Admin Portal | Puppy Clicker');
 assert.equal(pagePreviewFor('/account/bansys/user').noindex,true);
 assert.equal(pagePreviewFor('/pupeye/status').noindex,true);
 assert.equal(pagePreviewFor('/play').noindex,false);
 assert.equal(pagePreviewFor('/play/').title,pagePreviewFor('/play').title);
 assert.equal(pageMetadataFor('/account/admin/gifts').title,'Admin Portal | Puppy Clicker');
});

test('notifications deep links carry notifications metadata, plain /play unchanged',async()=>{
 for(const search of ['?notifications','?notifications=1']){
  const preview=pagePreviewFor('/play',search);
  assert.equal(preview.title,'Notifications 🔔 | Puppy Clicker',search);
  assert.match(preview.description,/claim gifts, puppies and rewards/,search);
  assert.equal(preview.url,'https://puppy-clicker.vercel.app/play?notifications',search);
  assert.equal(preview.noindex,false,search);
 }
 for(const search of ['','?notifications=0','?notifications=false','?tab=shop','?demo=1']){
  assert.equal(pagePreviewFor('/play',search).title,'Play Puppy Clicker 🐾 | Puppy Clicker',search);
  assert.equal(pagePreviewFor('/play',search).url,'https://puppy-clicker.vercel.app/play',search);
 }
 // The game opens the panel for the same two forms and only those.
 const {readFileSync}=await import('node:fs');
 const app=readFileSync(new URL('../src/game/App.jsx',import.meta.url),'utf8');
 assert.ok(app.includes("get('notifications');return Platform.OS==='web'&&(v===''||v==='1')"));
 assert.ok(app.includes("if(v===''||v==='1')"));
 assert.doesNotMatch(app,/get\('notifications'\)==='1'/);
 const middleware=readFileSync(new URL('../../middleware.js',import.meta.url),'utf8');
 assert.match(middleware,/pagePreviewFor\(url\.pathname,url\.search\)/);
});

test('patch notes page is routed, in nav, search, sitemap and middleware',async()=>{
 const {readFileSync}=await import('node:fs');
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const app=(read('src/App.jsx')+read('src/components/SiteHeader.jsx')+read('src/components/SiteFooter.jsx')+read('src/pages/Home.jsx')+read('src/pages/InfoPages.jsx')+read('src/account/AccountDashboard.jsx'));
 assert.match(app,/import PatchNotesPage from "\.\/pages\/PatchNotesPage\.jsx"/);
 assert.match(app,/\["\/patch-notes","fa-bullhorn","Patch Notes",page==="patch-notes"\]/);
 assert.match(app,/patch-notes/);
 assert.match(app,/"patch-notes":\(\)=><PatchNotesPage\/>/);
 const page=read('src/pages/PatchNotesPage.jsx');
 assert.match(page,/export const PATCH_NOTES=\[/);
 assert.match(page,/Copy latest patch notes/);
 assert.match(page,/September 26, 2026/);
 assert.doesNotMatch(app,/updates/);
 assert.match(read('src/qol/qol.js'),/'Patch Notes & Updates','\/patch-notes'/);
 assert.match(read('../public/sitemap.xml'),/puppy-clicker\.vercel\.app\/patch-notes/);
 assert.match(read('../middleware.js'),/isMetadataPath/);assert.match(read('src/lib/pageMetadata.js'),/"\/patch-notes"/);
});
