'use strict';
// Build-time revision keeps the offline HTML and its scripts together.
const prefix='drape-shell-';
const cacheName=prefix+'__SHELL_VERSION__';
const pages=['/','/privacy.html'];
const assets=[...pages,'/drape.js','/mobile.css','/app.webmanifest','/vision-worker.js','/ai-notices.txt',
 '/icons/drape-192.png','/icons/drape-512.png','/icons/drape-maskable.png','/icons/apple-touch-icon.png','/icons/install.png'];
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(assets.map(path=>new Request(new URL(path,self.location.origin),{credentials:'omit',cache:'reload',redirect:'error'})));
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||req.headers.has('range'))return;
 const url=new URL(req.url);
 if(url.origin!==self.location.origin)return;
 const path=url.pathname==='/index.html'?'/':url.pathname;
 // Never intercept API calls, credentials, photos, or third-party requests.
 if(!assets.includes(path))return;
 const fallback=async()=>{
  const cached=await caches.match(path,{cacheName,ignoreVary:true});
  if(!cached||path!=='/'||req.mode!=='navigate')return cached;
  // A phone can have Wi-Fi without being able to reach Drape.
  const headers=new Headers(cached.headers);
  headers.set('Server-Timing','drape-offline');
  headers.delete('Content-Encoding');
  headers.delete('Content-Length');
  return new Response(cached.body,{headers})
 };
 event.respondWith((async()=>{
  try{
   const res=await fetch(req);
   if(res.status<500)return res;
   return (await fallback())||res;
  }catch{
   return (await fallback())||Response.error();
  }
 })());
});
