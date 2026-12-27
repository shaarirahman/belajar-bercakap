// CMS 3.3: selected offline material, deliberately no CMS or personal data caching.
const BASE=new URL(self.registration.scope);
const PREFIX='belajarbercakap-pwa:'+BASE.pathname+':';
const CACHE=PREFIX+'v33-1';
const OFFLINE=new URL('offline.html',BASE).href;
const ASSETS=['offline.html','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'].map(x=>new URL(x,BASE).href);
const PAGES=[BASE.href,new URL('index.html',BASE).href];
self.addEventListener('install',event=>{event.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})));})());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);await self.clients.claim();})());});
self.addEventListener('fetch',event=>{const req=event.request;if(req.method!=='GET')return;const url=new URL(req.url);if(url.origin!==BASE.origin)return;
 if(req.mode==='navigate'&&PAGES.includes(url.origin+url.pathname)){event.respondWith((async()=>{try{const res=await fetch(req,{cache:'no-store'});if(res.ok||res.status<500)return res;throw Error('Server');}catch{const cached=await caches.match(OFFLINE,{cacheName:CACHE});return cached||new Response('Nota offline belum tersedia. Sambung internet dan buka portal semula.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}})());return;}
 if(ASSETS.includes(url.href)){event.respondWith((async()=>{const cached=await caches.match(req,{cacheName:CACHE});return cached||fetch(req);})());}
});
