// Puppy Clicker service worker: offline shell only.
// Network-first for navigations; never cache API, auth, or account data.
// Bump the cache version to evict stale shells/assets from older builds:
// activate deletes every cache that is not the current version.
const CACHE="puppy-clicker-shell-v2";
const SHELL=["/","/manifest.webmanifest","/assets/logos/puppy_clicker.png"];
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=="GET"||url.origin!==self.location.origin)return;
 if(url.pathname.startsWith("/api/")||url.pathname.startsWith("/account"))return;
 if(event.request.mode==="navigate"){
  event.respondWith(fetch(event.request).catch(()=>caches.match("/")));
  return;
 }
 if(url.pathname.startsWith("/assets/")){
  event.respondWith(caches.match(event.request).then(hit=>hit||fetch(event.request).then(response=>{
   if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}
   return response;
  })));
 }
});
