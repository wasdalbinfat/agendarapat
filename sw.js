/* ==========================================================================
   Service Worker — Agenda Rapat Digital

   Tiga aturan yang dipegang di sini:

   1. Permintaan ke Apps Script TIDAK PERNAH disimpan di cache. Daftar hadir
      harus selalu angka yang sebenarnya; menyajikan salinan lama akan membuat
      notulis mengira ada peserta yang belum hadir, padahal sudah.

   2. Berkas tampilan disajikan dari cache lebih dahulu, lalu diperbarui diam-
      diam di latar belakang (stale-while-revalidate). Di ruang rapat dengan
      sinyal satu batang, halaman absensi tetap terbuka seketika.

   3. Versi baru tidak dipaksakan di tengah jalan. Saat pembaruan siap, halaman
      diberi tahu dan pengguna yang memutuskan kapan memuat ulang — supaya
      tanda tangan yang sedang digambar tidak hilang begitu saja.
   ========================================================================== */

var VERSI = 'arp-v2.0.2';
var CACHE_INTI = VERSI + '-inti';

/* Berkas yang membentuk tampilan. Diambil saat pemasangan agar kunjungan
   berikutnya tidak perlu menunggu jaringan sama sekali. */
var BERKAS_INTI = [
  './',
  './index.html',
  './absen.html',
  './manifest.json',
  './css/style.css',
  './js/config.js',
  './js/ikon.js',
  './js/inti.js',
  './js/app.js',
  './js/absen.js',
  './ikon/ikon-192.png',
  './ikon/ikon-512.png',
  './ikon/apple-touch-icon.png',
  './ikon/favicon-32.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_INTI).then(function (c) {
      // addAll gagal total bila satu berkas meleset; ditambahkan satu per satu
      // supaya satu berkas yang hilang tidak membatalkan seluruh pemasangan.
      return Promise.all(BERKAS_INTI.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    })
  );
  // Tidak memanggil skipWaiting(): pembaruan menunggu izin halaman.
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (kunci) {
      return Promise.all(kunci.map(function (k) {
        if (k.indexOf('arp-') === 0 && k !== CACHE_INTI) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* Halaman meminta pembaruan dipasang sekarang (setelah pengguna setuju). */
self.addEventListener('message', function (e) {
  if (e.data && e.data.aksi === 'pasangSekarang') self.skipWaiting();
});

function keApiGas(url) {
  return url.indexOf('script.google.com') > -1 ||
         url.indexOf('script.googleusercontent.com') > -1;
}

self.addEventListener('fetch', function (e) {
  var req = e.request;

  // Hanya GET yang boleh di-cache; POST ke Apps Script jelas tidak.
  if (req.method !== 'GET') return;

  var url = req.url;

  // Aturan 1: apa pun yang menuju Apps Script langsung ke jaringan.
  if (keApiGas(url)) return;

  /* js/config.js memuat alamat server. Salinan lama di sini berarti seluruh
     aplikasi menunjuk ke alamat yang sudah usang, dan gejalanya muncul sebagai
     "tidak dapat menghubungi server" — padahal berkasnya sudah diperbaiki dan
     dikirim ulang. Berkas ini kecil, jadi jaringan selalu didahulukan; cache
     hanya dipakai bila benar-benar sedang luring. */
  if (/\/js\/config\.js(\?|$)/.test(url)) {
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(function (resp) {
        if (resp && resp.status === 200) {
          var salinan = resp.clone();
          caches.open(CACHE_INTI).then(function (c) { c.put(req, salinan); });
        }
        return resp;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (c) {
          return c || Response.error();
        });
      })
    );
    return;
  }

  // Permintaan lintas-asal lain (CDN Chart.js, qrcodejs) dibiarkan apa adanya.
  if (new URL(url).origin !== self.location.origin) return;

  /* Tautan QR selalu membawa ?id=...&token=..., sedangkan yang tersimpan di
     cache adalah ./absen.html polos. Tanpa ignoreSearch, pencocokan selalu
     meleset dan halaman absensi tidak pernah terbuka saat jaringan putus —
     justru keadaan yang paling sering terjadi di ruang rapat. */
  var opsiCocok = { ignoreSearch: req.mode === 'navigate' };

  // Aturan 2: sajikan dari cache, segarkan di latar belakang.
  e.respondWith(
    caches.open(CACHE_INTI).then(function (c) {
      return c.match(req, opsiCocok).then(function (tersimpan) {
        var dariJaringan = fetch(req).then(function (resp) {
          if (resp && resp.status === 200 && resp.type === 'basic') {
            /* Halaman absensi disimpan dengan alamat polosnya, supaya satu
               salinan melayani semua tautan QR apa pun token-nya — bukan
               menumpuk satu entri cache per rapat. */
            var kunci = (req.mode === 'navigate')
              ? new Request(new URL(req.url).pathname, { credentials: 'same-origin' })
              : req;
            c.put(kunci, resp.clone());
          }
          return resp;
        }).catch(function () {
          return tersimpan || caches.match('./index.html', { ignoreSearch: true })
                                    .then(function (c2) { return c2 || Response.error(); });
        });

        // Ada salinan: pakai sekarang, pembaruan berjalan di belakang.
        if (tersimpan) {
          e.waitUntil(dariJaringan.catch(function () {}));
          return tersimpan;
        }
        return dariJaringan;
      });
    })
  );
});
