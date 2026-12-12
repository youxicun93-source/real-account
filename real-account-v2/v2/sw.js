'use strict';
const prefix='ra2-offline-'+self.registration.scope+'-';
const cacheName=prefix+'eff4fac40d8fc54c';
const shell=[
 "academy.css",
 "academy.js",
 "app.js",
 "assets/ally0.webp",
 "assets/ally1.webp",
 "assets/ally10.webp",
 "assets/ally11.webp",
 "assets/ally2.webp",
 "assets/ally3.webp",
 "assets/ally4.webp",
 "assets/ally5.webp",
 "assets/ally6.webp",
 "assets/ally7.webp",
 "assets/ally8.webp",
 "assets/ally9.webp",
 "assets/arena.webp",
 "assets/boss0.png",
 "assets/boss1.png",
 "assets/boss2.png",
 "assets/capital.webp",
 "assets/hero0.png",
 "assets/hero1.png",
 "assets/hero2.png",
 "assets/hero3.png",
 "assets/hero4.png",
 "assets/hero5.png",
 "assets/hero6.png",
 "assets/hero7.png",
 "assets/hero8.png",
 "assets/hero9.png",
 "assets/sound/CREDITS.txt",
 "assets/sound/battle.mp3",
 "assets/sound/day.mp3",
 "assets/sound/dusk.mp3",
 "assets/sound/error.mp3",
 "assets/sound/guard.mp3",
 "assets/sound/hit.mp3",
 "assets/sound/level.mp3",
 "assets/sound/morning.mp3",
 "assets/sound/night.mp3",
 "assets/sound/ready.mp3",
 "assets/sound/reward.mp3",
 "assets/sound/roar.mp3",
 "assets/sound/tap.mp3",
 "assets/sound/ult.mp3",
 "assets/sound/win.mp3",
 "assets/town.webp",
 "audio.js",
 "battle.css",
 "battle.js",
 "cloud.css",
 "cloud.js",
 "core.js",
 "gear.css",
 "gear.js",
 "growth.css",
 "growth.js",
 "icon-192.png",
 "icon-512.png",
 "index.html",
 "manifest.webmanifest",
 "missions.css",
 "missions.js",
 "style.css",
 "town.js"
];
const url=path=>new URL(path,self.registration.scope).href;
const allowed=new Set(shell.map(url));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(shell.map(p=>new Request(url(p),{cache:'reload'})));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||req.headers.has('Authorization'))return;
 const u=new URL(req.url);
 if(u.origin!==location.origin)return;
 u.search='';u.hash='';
 const file=u.href===url('./')?url('index.html'):u.href;
 if(!allowed.has(file))return;
 event.respondWith((async()=>{
   const hit=await (await caches.open(cacheName)).match(file);
   return hit||fetch(req);
 })());
});
