/* Service worker untuk cache offline aset TUGAS KPM. */

const CACHE_NAME = "ehdw-sinar-gading-v18";

// Path relatif terhadap root aplikasi karena service worker berada di root.
const ASSETS = [
  "./",
  "index.html",
  "dashboard.html",
  "login.html",
  "profile.html",
  "edit-profil.html",
  "export.html",
  "manifest.json",
  "css/tailwind-output.css",
  "css/style.css",
  "css/components.css",
  "js/db.js",
  "js/umur.js",
  "js/components.js",
  "js/cloud-sync.js",
  "js/app.js",
  "libs/fontawesome/css/all.min.css",
  "libs/fontawesome/webfonts/fa-solid-900.woff2",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "data-sasaran/anak.html",
  "data-sasaran/catin.html",
  "data-sasaran/detail.html",
  "data-sasaran/edit.html",
  "data-sasaran/hapus.html",
  "data-sasaran/ibu.html",
  "data-sasaran/index.html",
  "data-sasaran/keluarga.html",
  "data-sasaran/remaja.html",
  "pemantauan/anak.html",
  "pemantauan/catin.html",
  "pemantauan/ibu.html",
  "pemantauan/index.html",
  "pemantauan/keluarga.html",
  "pemantauan/remaja.html",
  "tambah-data/anak.html",
  "tambah-data/catin.html",
  "tambah-data/ibu.html",
  "tambah-data/index.html",
  "tambah-data/keluarga.html",
  "tambah-data/remaja.html",
  "libs/chart.umd.min.js",
  "libs/jspdf.umd.min.js",
  "libs/jspdf-autotable.min.js"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      // Satu aset gagal tidak boleh menggagalkan seluruh instalasi.
      return Promise.all(
        ASSETS.map(function (url) {
          return cache.add(url).catch(function () { return null; });
        })
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          return key === CACHE_NAME ? null : caches.delete(key);
        })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigasi halaman: coba jaringan dulu, fallback ke cache saat offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        return response;
      }).catch(function () {
        return caches.match(request).then(function (cached) {
          return cached || caches.match("index.html");
        });
      })
    );
    return;
  }

  // Aset statis: cache dulu, perbarui di latar belakang.
  var isCode = /\.(html|js|css|json)$/.test(url.pathname) || url.pathname.endsWith("/");
  if (isCode) {
    // Berkas kode: ambil dari jaringan agar pembaruan langsung terlihat,
    // cache hanya dipakai saat offline.
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok && response.status === 200) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        return caches.match(request);
      })
    );
    return;
  }

  // Aset besar (library, font, ikon): cache dulu, perbarui di latar belakang.
  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        return response;
      });
    })
  );
});
