// ==========================================
// SERVICE WORKER — Dolan
// ==========================================
// Syarat jalan: halaman harus dibuka lewat https:// atau http://localhost.
// File ini HARUS di root folder yang sama dengan index.html.
//
// PENTING: setiap kali kamu mengubah index.html / app.js / style.css / config.js,
// naikkan angka versi di CACHE ("dolan-v1" -> "dolan-v2" -> dst).
// Kalau tidak dinaikkan, pengguna bisa melihat versi lama dari cache.

const CACHE = "dolan-v2";

const ASET = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./config.js"
];

// ==========================================
// INSTALL — simpan file inti ke cache
// ==========================================
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASET))
  );
  self.skipWaiting(); // langsung aktif, tidak menunggu tab lama ditutup
});

// ==========================================
// ACTIVATE — hapus cache versi lama
// ==========================================
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim(); // langsung ambil kendali atas tab yang sedang terbuka
});

// ==========================================
// FETCH — network-first, fallback ke cache kalau offline
// ==========================================
// Network-first dipilih supaya data Google Sheets selalu fresh.
// Cache hanya dipakai saat benar-benar offline (fetch gagal).
self.addEventListener("fetch", (e) => {
  // POST (simpan data, centang transfer, rundown) jangan disentuh sama sekali
  if (e.request.method !== "GET") return;

  // Lewati URL non-http (chrome-extension://, data:, dll)
  if (!e.request.url.startsWith("http")) return;

  e.respondWith(
    fetch(e.request)
      .then(res => {
        // Simpan salinan respons ke cache untuk pemakaian offline nanti
        const copy = res.clone();
        caches.open(CACHE)
          .then(c => c.put(e.request, copy))
          .catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request)) // offline → pakai cache
  );
});
