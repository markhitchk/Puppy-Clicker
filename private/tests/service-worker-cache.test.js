import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// Dec 17 blank screen + Dec 20 stale three-link 404: an old service-worker
// shell (cache puppy-clicker-shell-v1) kept serving pre-fix pages/chunks.
// The v2 bump must evict every older cache on activate, not just rename.
test('service worker cache bump evicts stale shells',()=>{
 const sw=read('../public/sw.js');
 assert.match(sw,/const CACHE="puppy-clicker-shell-v2";/);
 assert.doesNotMatch(sw,/puppy-clicker-shell-v1/);
 // Activate deletes every cache that is not the current version, then
 // takes control of open pages immediately (with skipWaiting on install).
 assert.match(sw,/caches\.keys\(\)\.then\(keys=>Promise\.all\(keys\.filter\(k=>k!==CACHE\)\.map\(k=>caches\.delete\(k\)\)\)\)/);
 assert.match(sw,/self\.skipWaiting\(\)/);
 assert.match(sw,/self\.clients\.claim\(\)/);
 // Navigations stay network-first online; the cached shell is only the
 // offline fallback, so a stale shell cannot pin users to an old build.
 assert.match(sw,/event\.request\.mode==="navigate"\)\{\s*event\.respondWith\(fetch\(event\.request\)\.catch\(\(\)=>caches\.match\("\/"\)\)\);/);
 // API/account data is never cached.
 assert.match(sw,/url\.pathname\.startsWith\("\/api\/"\)\|\|url\.pathname\.startsWith\("\/account"\)/);
 // Registration + no-cache header so browsers actually pick up a changed
 // /sw.js on their update check instead of reusing an HTTP-cached copy.
 assert.match(read('src/main.jsx'),/navigator\.serviceWorker\.register\("\/sw\.js"\)/);
 const vercel=JSON.parse(read('../vercel.json'));
 const swHeaders=vercel.headers.find(h=>h.source==='/sw.js');
 assert.ok(swHeaders,'vercel.json must set headers for /sw.js');
 assert.match(swHeaders.headers.find(h=>h.key==='Cache-Control').value,/no-cache, no-store, must-revalidate/);
});
