const CACHE = "dolan-v3";   // naikkan setiap tes

const ASET = [
  "./index.html",
  "./style.css",
  "./app.js",
  "./config.js"
];

self.addEventListener("install", (e) => {
  console.log("[SW] install start, ASET:", ASET);
  e.waitUntil(
    caches.open(CACHE).then(cache => {
      console.log("[SW] cache opened:", CACHE);
      // Cek satu per satu, biar tahu file mana yang bermasalah
      return Promise.all(
        ASET.map(async (url) => {
          try {
            const res = await fetch(url, { cache: "no-store" });
            console.log("[SW] fetch", url, "→", res.status, res.type, res.redirected);
            if (!res.ok) throw new Error(`Bukan 200 untuk ${url}`);
            await cache.put(url, res.clone());
            console.log("[SW] cached:", url);
          } catch (err) {
            console.error("[SW] GAGAL:", url, err);
            throw err;
          }
        })
      );
    }).then(() => console.log("[SW] install SELESAI, semua ke-cache"))
      .catch(err => console.error("[SW] install GAGAL total:", err))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  console.log("[SW] activate, cache yang ada:");
  e.waitUntil(
    caches.keys().then(keys => {
      console.log("[SW] daftar cache:", keys);
      return Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (!e.request.url.startsWith("http")) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
