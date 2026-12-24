// Кэш приложения для работы без интернета + индикатор загрузки модели.
// Сама модель хранится библиотекой в памяти браузера (IndexedDB).
const CACHE = "suflyor-v17";
const FILES = ["./", "index.html", "vosk.js", "manifest.webmanifest", "icon-180.png", "icon-512.png", "fb.js"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
async function tell(msg){
  const cs = await self.clients.matchAll({includeUncontrolled: true, type: "window"});
  cs.forEach(c => c.postMessage(msg));
}
function modelWithProgress(request){
  return fetch(request).then(r => {
    if (!r.ok || !r.body || request.method !== "GET") return r;
    const total = +r.headers.get("content-length") || 0;
    let loaded = 0, last = 0;
    const counter = new TransformStream({
      transform(chunk, ctl){
        loaded += chunk.byteLength; ctl.enqueue(chunk);
        const now = Date.now();
        if (now - last > 300){ last = now; tell({type: "model-progress", loaded, total}); }
      },
      flush(){ tell({type: "model-progress", loaded, total, done: true}); }
    });
    return new Response(r.body.pipeThrough(counter), {status: r.status, statusText: r.statusText, headers: r.headers});
  });
}
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith("model.tar.gz")) { e.respondWith(modelWithProgress(e.request)); return; }
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request, {cache: "no-store"}).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html")))
  );
});
