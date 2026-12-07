// Betronia: primero la red (para no servir versiones viejas); la copia solo si no hay conexión.
const CACHE='betronia-v3';
const BASE=['./','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
const LIB='supabase-2.119.2.js';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled([...BASE,LIB].map(u=>c.add(u)))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  // Datos, cuentas y fotos (Supabase) nunca se guardan
  if(r.method!=='GET'||u.origin!==location.origin)return;
  // La librería lleva la versión en el nombre: se sirve de la copia sin esperar a la red
  if(u.pathname.endsWith('/'+LIB)){e.respondWith(caches.match(r).then(c=>c||fetch(r).then(res=>{if(res.ok){const k=res.clone();e.waitUntil(caches.open(CACHE).then(x=>x.put(r,k)))}return res})));return}
  const inicio=r.mode==='navigate'&&(u.pathname.endsWith('/')||u.pathname.endsWith('/index.html'));
  const clave=inicio?'./':r;
  const red=fetch(r).then(res=>{
    if(res.ok&&!res.redirected&&(inicio||!u.search)){const copia=res.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(clave,copia)))}
    return res;
  });
  const segura=red.catch(async()=>(await caches.match(clave))||(r.mode==='navigate'&&await caches.match('./'))||Response.error());
  // Si la red tarda más de 4 s en dar la página, se abre la copia y la nueva queda para la próxima vez
  const copiaTardia=new Promise(ok=>setTimeout(async()=>{const c=inicio&&await caches.match('./');if(c)ok(c)},4000));
  e.waitUntil(segura);
  e.respondWith(Promise.race([segura,copiaTardia]));
});

self.addEventListener('push',e=>{
  let d={};try{d=e.data.json()}catch(_){}
  e.waitUntil(self.registration.showNotification(d.title||'Betronia',{body:d.body||'Hay novedades',tag:d.tag,icon:'icon-192.png',data:{url:'./'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(w=>w.length?w[0].focus():self.clients.openWindow('./')));
});
