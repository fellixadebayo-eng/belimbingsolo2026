// ==========================================
// SERVICE WORKER — Dolan
// ==========================================
const CACHE = "dolan-v8.4.1";   // naikkan versi

const ASET = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./config.js",
  "./site.webmanifest",
  "./assets/android-chrome-192x192.png",
  "./assets/android-chrome-512x512.png",
  "./assets/apple-touch-icon.png",
  "./assets/favicon-16x16.png",
  "./assets/favicon-32x32.png",
  "./assets/favicon.ico"
];

// --- INSTALL ---
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASET))
  );
  self.skipWaiting();
});

// --- ACTIVATE ---
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// --- FETCH — network-first, fallback ke cache ---
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (!e.request.url.startsWith("http")) return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; 
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(async () => {
        // 1) Cocokkan URL persis
        const cached = await caches.match(e.request);
        if (cached) return cached;

        // 2) Kalau navigation (buka halaman), fallback ke index.html
        if (e.request.mode === "navigate") {
          const index = await caches.match("./index.html");
          if (index) return index;
        }

        // 3) Selalu return Response proper — JANGAN undefined
        return new Response("Offline — file ini tidak tersedia di cache.", {
          status: 503,
          statusText: "Offline",
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      })
  );
});
