// Opens the newest version when online, and the saved copy when offline or slow.
const C='futsal-log-app',FILES=['./','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url),mine=u.origin===location.origin,font=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(e.request.method!=='GET'||!(mine||font)||u.searchParams.has('t'))return;
  const nav=e.request.mode==='navigate',key=nav?'./':e.request;
  const net=fetch(nav?'./?t='+Date.now():e.request,nav?{cache:'no-store'}:{}).then(async r=>{if(r.ok||r.type==='opaque'){const c=await caches.open(C);await c.put(key,r.clone())}return r});
  const old=caches.match(key);
  e.waitUntil(net.catch(()=>{}));
  if(font)return e.respondWith(old.then(o=>o||net));
  e.respondWith(old.then(o=>o?Promise.race([net.then(r=>r.ok?r:o).catch(()=>o),new Promise(d=>setTimeout(()=>d(o),3000))]):net));
});
