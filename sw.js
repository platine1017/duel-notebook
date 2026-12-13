const base=self.registration.scope,cache='duel-'+base+'r4';
const files=['./','index.html','notes.html','app.js','panel.js','screen-ui.js','mobile.css','manifest.webmanifest','192.png','512.png','app.svg'].map(s=>new URL(s,base).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(files)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&files.includes(e.request.url))e.respondWith(caches.open(cache).then(async c=>await c.match(e.request)||fetch(e.request)))});
