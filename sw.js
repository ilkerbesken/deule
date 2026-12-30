// Offline cache for the app. build.py keeps FILES and V up to date.
const V='v14-76f36877';
const FILES=["./", "index.html", "stories.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "icon-maskable-512.png", "favicon.ico", "favicon-32.png", "config.js", "cloud.js", "theme.js", "login.html", "srs.js", "story-srs.js", "story-extra.js", "geschichten/kelimeler.js", "geschichten/K1M1-die-nachbarin-von-unten.html", "geschichten/K1M1-zwei-heimaten.html", "geschichten/K1M2-denglisch-in-der-aula.html", "geschichten/K1M2-rucksack-kindergarten-otoban.html", "geschichten/K1M3-nicht-unhoeflich-nur-anders.html", "geschichten/K1M4-drei-heimaten-fuer-kemal.html", "geschichten/K2M1-kurs-ohne-worte.html", "geschichten/K2M1-mehr-als-tausend-worte.html", "geschichten/K2M2-elternabend-in-der-kita.html", "geschichten/K2M2-wie-ein-baby.html", "geschichten/K2M3-es-kommt-auf-den-ersten-satz-an.html", "geschichten/K2M4-kritik-zum-nachtisch.html", "geschichten/K3M1-der-umweg.html", "geschichten/K3M1-die-stimme-aus-dem-dritten-stock.html"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// cache first, then refresh in the background (stale-while-revalidate): pages open at once even on a bad connection;
// a changed file shows up on the next visit. After build.py the new V also re-caches every file when the new worker installs.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(V).then(async c=>{
    const hit=await c.match(e.request,{ignoreSearch:true});
    const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    if(hit){e.waitUntil(net.catch(()=>{}));return hit}
    return net.catch(()=>caches.match(e.request,{ignoreSearch:true}));
  }));
});
