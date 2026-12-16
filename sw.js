const CACHE_NAME="gridiron-intel-shell-v34";
const SHELL=["/","/index.html","/style.css","/script.js","/scouting-notes.js","/home.js","/home-data.js","/season-leaders.js","/stats-snapshot.js","/pro.js","/player-lab.js","/install.js","/share.js","/theme.js","/injuries.js","/manifest.webmanifest","/icons/icon-192.png","/icons/icon-512.png"];
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(SHELL)));self.skipWaiting();});
self.addEventListener("activate",event=>{event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith("gridiron-intel-shell-")&&k!==CACHE_NAME).map(k=>caches.delete(k)));await self.clients.claim();})());});
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET"||new URL(request.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
  try{
   const response=await fetch(request);
   if(response.ok&&response.type==="basic"){
    const cache=await caches.open(CACHE_NAME);
    cache.put(request,response.clone());
   }
   return response;
  }catch(e){
   const cache=await caches.open(CACHE_NAME);
   const cached=await cache.match(request,{ignoreSearch:true});
   if(cached)return cached;
   if(request.mode==="navigate")return await cache.match("/index.html")||Response.error();
   return Response.error();
  }
 })());
});