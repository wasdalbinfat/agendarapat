/* ==========================================================================
   AGENDA RAPAT DIGITAL — INTI BERSAMA
   Dipakai oleh halaman pengelola (index.html) dan halaman absensi (absen.html).
   Berisi: state, utilitas, lapisan API berbasis fetch, pemuat, toast, modal,
   tema, dan kanvas tanda tangan.
   ========================================================================== */

'use strict';

/* -------------------- 1. STATE GLOBAL -------------------- */
var S = {
  token: null,
  user: null,
  config: {},
  frontendUrl: '',
  agenda: [],
  pegawai: [],
  instansi: [],
  users: [],
  log: [],
  stat: {},
  kehadiran: {},        // { IDAgenda: [baris...] }
  foto: {},             // { IDAgenda: [foto...] }
  jumlahFoto: {},
  jumlahHadir: {},      // { IDAgenda: jumlah } dari server
  agendaAktif: null,
  filterAgenda: 'hariini',
  halaman: 'dashboard',
  sidikData: '',
  grafik: {}
};

/** Halaman yang hanya boleh dibuka Admin. Operator dibatasi pada
    agenda rapat dan penayangan QR absensi. */
var HALAMAN_ADMIN = { dashboard: 1, dokumen: 1, laporan: 1, pegawai: 1, pengaturan: 1 };
function bolehBuka(halaman) {
  return !HALAMAN_ADMIN[halaman] || (S.user && S.user.peran === 'Admin');
}

var LS = {
  TOKEN: 'arp_token',
  TEMA: 'arp_tema',
  CACHE: 'arp_cache',
  get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
};

/* -------------------- 2. UTILITAS -------------------- */
function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function ikon(nama, kelas) {
  return '<svg class="ic ' + (kelas || '') + '" aria-hidden="true"><use href="#ic-' + nama + '"/></svg>';
}
function tglIndo(iso) {
  if (!iso) return '-';
  var b = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  var d = new Date(String(iso).substring(0, 10) + 'T00:00:00');
  if (isNaN(d)) return String(iso).substring(0, 10);
  return d.getDate() + ' ' + b[d.getMonth()] + ' ' + d.getFullYear();
}
function waktuIndo(iso) {
  if (!iso) return '-';
  var d = new Date(iso);
  if (isNaN(d)) return String(iso);
  return tglIndo(iso) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
}
function hariIniIso() {
  var d = new Date();
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}
function debounce(fn, ms) {
  var t;
  return function () {
    var a = arguments, k = this;
    clearTimeout(t);
    t = setTimeout(function () { fn.apply(k, a); }, ms || 300);
  };
}
function badgeStatus(st) {
  var k = String(st || 'Draft').toLowerCase();
  return '<span class="badge badge-' + k + '">' + esc(st || 'Draft') + '</span>';
}

/* -------------------- 3. LAPISAN API (fetch ke GAS) -------------------- */

/**
 * Seluruh komunikasi memakai POST dengan Content-Type text/plain.
 * Ini disengaja: dengan application/json peramban mengirim permintaan
 * preflight OPTIONS lebih dulu, dan Apps Script tidak pernah menjawabnya,
 * sehingga permintaan gagal oleh CORS.
 */
var Api = {
  call: function (aksi, args, opsi) {
    opsi = opsi || {};
    if (opsi.loader !== false) Loader.show();

    return fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: aksi, args: args || [] }),
      redirect: 'follow'
    })
      .then(function (res) {
        if (!res.ok) throw new Error('Server menjawab dengan kode ' + res.status + '.');
        return res.text();
      })
      .then(function (teks) {
        var hasil;
        try {
          hasil = JSON.parse(teks);
        } catch (e) {
          // Balasan berupa HTML biasanya berarti URL salah atau akses deployment
          // belum disetel ke "Anyone".
          throw new Error('Balasan server bukan JSON. Periksa GAS_URL di js/config.js ' +
                          'dan pastikan deployment disetel "Who has access: Anyone".');
        }
        if (opsi.loader !== false) Loader.hide();

        if (hasil && hasil.success) return hasil.data;

        var pesan = (hasil && hasil.message) ? hasil.message : 'Terjadi kesalahan sistem.';
        if (pesan === 'SESI_BERAKHIR') { App.sesiHabis(); throw new Error(pesan); }
        if (opsi.diam !== true) Toast.err(pesan);
        throw new Error(pesan);
      })
      .catch(function (err) {
        if (opsi.loader !== false) Loader.hide();
        var pesan = String(err && err.message ? err.message : err);
        if (/Failed to fetch|NetworkError|Load failed/i.test(pesan)) {
          pesan = 'Tidak dapat menghubungi server. Periksa koneksi internet Anda.';
          if (opsi.diam !== true) Toast.err(pesan);
        }
        throw new Error(pesan);
      });
  },

  /** Kirim tanpa menunggu balasan, mis. saat keluar aplikasi. */
  kirim: function (aksi, args) {
    try {
      fetch(GAS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: aksi, args: args || [] }),
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }
};

/* -------------------- 4. PEMUAT & TOAST -------------------- */
var Loader = {
  n: 0,
  show: function () { this.n++; $('loader').classList.remove('hidden'); },
  hide: function () { this.n = Math.max(0, this.n - 1); if (!this.n) $('loader').classList.add('hidden'); },
  paksaTutup: function () { this.n = 0; $('loader').classList.add('hidden'); }
};

var Toast = {
  tampil: function (pesan, jenis, durasi) {
    var ic = jenis === 'ok' ? 'check' : (jenis === 'err' ? 'x-circle' : (jenis === 'warn' ? 'alert' : 'info'));
    var el = document.createElement('div');
    el.className = 'toast ' + (jenis || '');
    el.setAttribute('role', 'status');
    el.innerHTML = ikon(ic) + '<div>' + esc(pesan) + '</div>';
    $('toastArea').appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity 200ms';
      el.style.opacity = '0';
      setTimeout(function () { el.remove(); }, 220);
    }, durasi || 3600);
  },
  ok:   function (p) { this.tampil(p, 'ok'); },
  err:  function (p) { this.tampil(p, 'err', 5200); },
  warn: function (p) { this.tampil(p, 'warn', 4600); },
  info: function (p) { this.tampil(p, ''); }
};

/* -------------------- 5. MODAL -------------------- */
var Modal = {
  onTutup: null,
  buka: function (opsi) {
    $('modalTitle').textContent = opsi.judul || '';
    $('modalBody').innerHTML = opsi.isi || '';
    $('modalFoot').innerHTML = opsi.kaki || '';
    $('modalBox').className = 'modal' + (opsi.ukuran ? ' ' + opsi.ukuran : '');
    $('modalBg').classList.add('show');
    this.onTutup = opsi.onTutup || null;
    var f = $('modalBody').querySelector('input,textarea,select,button');
    if (f && !opsi.tanpaFokus) setTimeout(function () { f.focus(); }, 60);
  },
  tutup: function () {
    $('modalBg').classList.remove('show');
    if (this.onTutup) { try { this.onTutup(); } catch (e) {} this.onTutup = null; }
    setTimeout(function () {
      if (!$('modalBg').classList.contains('show')) { $('modalBody').innerHTML = ''; }
    }, 200);
  },
  konfirmasi: function (judul, pesan, aksi, labelAksi, bahaya) {
    Modal.buka({
      ukuran: 'sm', judul: judul,
      isi: '<p style="margin:0">' + esc(pesan) + '</p>',
      kaki: '<button class="btn btn-soft" onclick="Modal.tutup()">Batal</button>' +
            '<button class="btn ' + (bahaya === false ? 'btn-primary' : 'btn-danger') + '" id="btnKonfirmasi">' +
            esc(labelAksi || 'Hapus') + '</button>'
    });
    $('btnKonfirmasi').onclick = function () { Modal.tutup(); aksi(); };
  },
  pratinjauBerkas: function (judul, urlPreview, urlUnduh) {
    Modal.buka({
      ukuran: 'lg', judul: judul, tanpaFokus: true,
      isi: '<iframe src="' + esc(urlPreview) + '" title="Pratinjau dokumen"></iframe>',
      kaki: '<button class="btn btn-soft" onclick="Modal.tutup()">Tutup</button>' +
            '<a class="btn btn-primary" href="' + esc(urlUnduh) + '" target="_blank" rel="noopener">' +
            ikon('download') + ' Unduh</a>'
    });
  }
};

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && $('modalBg').classList.contains('show')) Modal.tutup();
});

/* -------------------- 7. TEMA -------------------- */
var Tema = {
  terapkanAwal: function () {
    var pref = LS.get(LS.TEMA) || (window.KONFIG && KONFIG.temaDefault) || 'light';
    var tema = pref;
    if (pref === 'system') {
      tema = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', tema);
    this.perbaruiIkon(tema);
    this.terapkanWarna((S.config && S.config.WARNA_PRIMER) || (window.KONFIG && KONFIG.warnaPrimer),
                       (S.config && S.config.WARNA_SIDEBAR) || (window.KONFIG && KONFIG.warnaSidebar));
  },
  ganti: function () {
    var kini = document.documentElement.getAttribute('data-theme');
    var baru = kini === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', baru);
    LS.set(LS.TEMA, baru);
    this.perbaruiIkon(baru);
    // Warna turunan dihitung ulang karena ambang kontras berbeda di tiap mode
    this.terapkanWarna((S.config && S.config.WARNA_PRIMER) || (window.KONFIG && KONFIG.warnaPrimer),
                       (S.config && S.config.WARNA_SIDEBAR) || (window.KONFIG && KONFIG.warnaSidebar));
    if (typeof Dashboard !== 'undefined' && S.halaman === 'dashboard') Dashboard.gambarGrafik();
  },
  perbaruiIkon: function (tema) {
    // SVG butuh setAttribute; innerHTML pada elemen SVG tidak membuat <use> yang sah.
    var el = $('icTema');
    if (!el) return;
    var u = el.querySelector('use');
    if (u) u.setAttribute('href', '#ic-' + (tema === 'dark' ? 'sun' : 'moon'));
  },

  /** Luminansi relatif (WCAG) untuk memilih warna teks di atas warna tersebut. */
  luminansi: function (hex) {
    var n = parseInt(hex.slice(1), 16);
    var c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
      v = v / 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  },

  /**
   * Terapkan warna pilihan Admin. Di mode gelap warna dicerahkan agar tetap
   * terbaca di atas permukaan gelap, dan warna teks tombol dipilih otomatis
   * mengikuti luminansi supaya kontras tetap memenuhi WCAG AA.
   */
  terapkanWarna: function (primer, sidebar) {
    var r = document.documentElement.style;
    var gelap = document.documentElement.getAttribute('data-theme') === 'dark';

    if (primer && /^#[0-9A-Fa-f]{6}$/.test(primer)) {
      var efektif = gelap ? Tema.terangkan(primer, 34) : primer;
      r.setProperty('--primary', efektif);
      r.setProperty('--primary-hover', gelap ? Tema.terangkan(efektif, 14) : Tema.gelapkan(efektif, 14));
      r.setProperty('--primary-soft', gelap ? Tema.gelapkan(primer, 55) : Tema.terangkan(primer, 82));
      r.setProperty('--on-primary', Tema.luminansi(efektif) > 0.42 ? '#082029' : '#FFFFFF');
      r.setProperty('--link', gelap ? Tema.terangkan(primer, 58) : primer);
    }
    if (sidebar && /^#[0-9A-Fa-f]{6}$/.test(sidebar)) {
      r.setProperty('--sidebar', sidebar);
      r.setProperty('--sidebar-active', Tema.terangkan(sidebar, 12));
    }
  },
  _mix: function (hex, persen, keArah) {
    var n = parseInt(hex.slice(1), 16);
    var c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
      return Math.round(v + (keArah - v) * (persen / 100));
    });
    return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  },
  terangkan: function (hex, p) { return this._mix(hex, p, 255); },
  gelapkan: function (hex, p) { return this._mix(hex, p, 0); }
};

/* -------------------- 18. KANVAS TANDA TANGAN -------------------- */
function SignaturePad(canvas) {
  var ctx = canvas.getContext('2d');
  var menggambar = false, adaGoresan = false, x0 = 0, y0 = 0;

  function ukur() {
    var r = canvas.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    var simpan = adaGoresan ? canvas.toDataURL() : null;
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1A2B33';
    if (simpan) {
      var img = new Image();
      img.onload = function () { ctx.drawImage(img, 0, 0, r.width, r.height); };
      img.src = simpan;
    }
  }

  function posisi(e) {
    var r = canvas.getBoundingClientRect();
    var p = e.touches ? e.touches[0] : e;
    return { x: p.clientX - r.left, y: p.clientY - r.top };
  }

  function mulai(e) {
    e.preventDefault();
    menggambar = true;
    var p = posisi(e);
    x0 = p.x; y0 = p.y;
  }

  function gerak(e) {
    if (!menggambar) return;
    e.preventDefault();
    var p = posisi(e);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    x0 = p.x; y0 = p.y;
    adaGoresan = true;
  }

  function selesai() { menggambar = false; }

  canvas.addEventListener('pointerdown', mulai);
  canvas.addEventListener('pointermove', gerak);
  window.addEventListener('pointerup', selesai);
  canvas.addEventListener('touchstart', mulai, { passive: false });
  canvas.addEventListener('touchmove', gerak, { passive: false });
  window.addEventListener('touchend', selesai);
  window.addEventListener('resize', debounce(ukur, 200));

  setTimeout(ukur, 40);

  this.bersih = function () {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    adaGoresan = false;
  };
  this.kosong = function () { return !adaGoresan; };

  /** Ekspor PNG berlatar putih, lebar maksimum 600 px agar berkas tetap ringan. */
  this.dataUrl = function () {
    var out = document.createElement('canvas');
    var skala = Math.min(1, 600 / canvas.width);
    out.width = Math.round(canvas.width * skala);
    out.height = Math.round(canvas.height * skala);
    var o = out.getContext('2d');
    o.fillStyle = '#FFFFFF';
    o.fillRect(0, 0, out.width, out.height);
    o.drawImage(canvas, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  };
}

