/* ==========================================================================
   Pemasangan PWA — dipakai halaman pengelola maupun halaman absensi.

   Dimuat paling akhir dan sengaja berdiri sendiri: bila berkas ini gagal
   dimuat, aplikasinya tetap berjalan seperti biasa, hanya tanpa kemampuan
   dipasang ke layar utama.
   ========================================================================== */
var Pwa = {
  _tawaran: null,     // peristiwa beforeinstallprompt yang ditahan
  _swBaru: null,      // service worker versi baru yang menunggu izin

  mulai: function () {
    this.daftarkanSw();
    this.pantauTawaran();
  },

  /* ---------------- Service worker ---------------- */
  daftarkanSw: function () {
    if (!('serviceWorker' in navigator)) return;
    // Hanya di halaman yang disajikan lewat http(s); dibuka dari berkas lokal
    // service worker memang tidak diizinkan peramban.
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;

    var self = this;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').then(function (reg) {
        // Versi baru sudah menunggu dari kunjungan sebelumnya.
        if (reg.waiting) self.adaVersiBaru(reg.waiting);

        reg.addEventListener('updatefound', function () {
          var sw = reg.installing;
          if (!sw) return;
          sw.addEventListener('statechange', function () {
            // controller yang sudah ada berarti ini pembaruan, bukan pemasangan pertama.
            if (sw.state === 'installed' && navigator.serviceWorker.controller) {
              self.adaVersiBaru(sw);
            }
          });
        });
      }).catch(function () {
        /* Pendaftaran gagal bukan alasan mengganggu pengguna; aplikasi jalan terus. */
      });

      var memuatUlang = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (memuatUlang) return;
        memuatUlang = true;
        window.location.reload();
      });
    });
  },

  adaVersiBaru: function (sw) {
    this._swBaru = sw;
    // Pemberitahuan menunggu, tidak memuat ulang sendiri: notulis bisa sedang
    // mengetik resume atau peserta sedang membubuhkan tanda tangan.
    if (typeof Toast !== 'undefined' && Toast.aksi) {
      Toast.aksi('Versi baru aplikasi tersedia.', 'Muat Ulang', function () { Pwa.pasangVersiBaru(); });
    } else if (typeof Toast !== 'undefined') {
      Toast.info('Versi baru tersedia. Muat ulang halaman untuk memakainya.');
    }
  },

  pasangVersiBaru: function () {
    if (!this._swBaru) { window.location.reload(); return; }
    this._swBaru.postMessage({ aksi: 'pasangSekarang' });
    // Halaman dimuat ulang oleh penangan controllerchange di atas.
  },

  /* ---------------- Tombol "Pasang Aplikasi" ---------------- */
  pantauTawaran: function () {
    var self = this;

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();          // tahan tawaran bawaan peramban
      self._tawaran = e;
      self.tampilkanTombol(true);
    });

    window.addEventListener('appinstalled', function () {
      self._tawaran = null;
      self.tampilkanTombol(false);
      if (typeof Toast !== 'undefined') Toast.ok('Aplikasi terpasang di layar utama.');
    });
  },

  tampilkanTombol: function (tampil) {
    var b = document.getElementById('btnPasang');
    if (b) b.classList.toggle('hidden', !tampil);
  },

  /** Dapat dipasang? Hanya benar bila peramban memang menawarkannya. */
  bisaDipasang: function () { return !!this._tawaran; },

  pasang: function () {
    var self = this;
    if (!this._tawaran) {
      // iOS tidak pernah mengirim beforeinstallprompt; jalurnya lewat menu Bagikan.
      if (typeof Modal !== 'undefined') {
        Modal.buka({
          ukuran: 'sm',
          judul: 'Pasang ke Layar Utama',
          isi: '<p style="margin:0 0 10px">Peramban ini tidak menyediakan tombol pasang otomatis. ' +
                 'Cara memasangnya:</p>' +
               '<p style="margin:0 0 6px"><b>iPhone / iPad (Safari)</b><br>' +
                 'Ketuk tombol Bagikan di bawah layar, lalu pilih <b>Tambah ke Layar Utama</b>.</p>' +
               '<p style="margin:0"><b>Android (Chrome)</b><br>' +
                 'Ketuk menu tiga titik di pojok kanan atas, lalu pilih ' +
                 '<b>Tambahkan ke layar utama</b> atau <b>Instal aplikasi</b>.</p>',
          kaki: '<button class="btn btn-primary" onclick="Modal.tutup()">Mengerti</button>'
        });
      }
      return;
    }

    this._tawaran.prompt();
    this._tawaran.userChoice.then(function (pilihan) {
      if (pilihan && pilihan.outcome === 'accepted') self.tampilkanTombol(false);
      self._tawaran = null;
    }).catch(function () { self._tawaran = null; });
  }
};

Pwa.mulai();
