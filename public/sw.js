// Puppy Clicker service worker: offline shell only.
// Network-first for navigations; never cache API, auth, or account data.
// Bump the cache version to evict stale shells/assets from older builds:
// activate deletes every cache that is not the current version.
const CACHE="puppy-clicker-shell-v22";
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
  // Network-first, and refresh the cached shell from every successful
  // navigation so the offline fallback never pins an old build (whose
  // routes/chunks may no longer exist — blank /legal, Dec 28).
  event.respondWith(fetch(event.request).then(response=>{
   if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put("/",copy));}
   return response;
  }).catch(()=>caches.match("/")));
  return;
 }
 if(url.pathname.startsWith("/assets/")){
  event.respondWith(caches.match(event.request).then(hit=>hit||fetch(event.request).then(response=>{
   // Never cache HTML under an asset URL: a deleted hashed chunk gets
   // the SPA fallback page with 200, and caching it poisons that chunk
   // for every later visit (admin crash, Dec 28).
   const type=response.headers.get("content-type")||"";
   if(response.ok&&!type.includes("text/html")){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}
   return response;
  })));
 }
});
