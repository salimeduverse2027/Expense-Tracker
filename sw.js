// Daily Khata service worker: keeps every file the app needs so it opens and works without internet after the first online visit.
// Your saved expenses live in the browser's localStorage, which this file never reads or changes.
const CACHE = "daily-khata-v5";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith("daily-khata-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const withTimeout = (ms, p) => new Promise((resolve, reject) => {
  const id = setTimeout(() => reject(new Error("timeout")), ms);
  p.then(v => { clearTimeout(id); resolve(v); }, err => { clearTimeout(id); reject(err); });
});

// Network first, so updates arrive when online; a slow or missing connection falls back to the saved copy.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const r = await withTimeout(3000, fetch(e.request));
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
      return r;
    } catch (_) {
      const hit = await caches.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      if (e.request.mode === "navigate") { const home = await caches.match("index.html"); if (home) return home; }
      return Response.error();
    }
  })());
});
