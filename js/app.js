/* ==========================================================================
   AGENDA RAPAT DIGITAL — HALAMAN PENGELOLA
   Memerlukan js/config.js, js/ikon.js, dan js/inti.js lebih dahulu.
   ========================================================================== */

'use strict';

/* -------------------- 6. APLIKASI & ROUTER -------------------- */
var App = {

  /* ---- Inisialisasi ---- */
  mulai: function () {
    Tema.terapkanAwal();
    this.pasangListener();

    var salah = this.periksaUrl(GAS_URL);
    if (salah) { this.layarGagal(salah.judul, salah.sebab, salah.perbaikan); return; }

    // Identitas aplikasi diambil lebih dulu agar layar masuk sudah berlogo benar
    Api.call('konfigPublik', [], { loader: false, diam: true })
      .then(function (k) {
        if (k) { window.KONFIG = k; App.terapkanIdentitas(k); }
        App.lanjutMulai();
      })
      .catch(function (e) {
        var pesan = String(e.message || '');
        if (/belum di-setup/i.test(pesan)) {
          App.layarGagal('Aplikasi belum di-setup',
            'Alamat server sudah benar, tetapi databasenya belum dibuat.',
            ['Buka editor Apps Script.',
             'Pilih fungsi <b>setupAplikasi</b>, lalu klik <b>Jalankan</b>.',
             'Tunggu log menulis <b>SETUP BERHASIL</b>, lalu muat ulang halaman ini.']);
        } else if (/bukan JSON/i.test(pesan)) {
          App.layarGagal('Server membalas halaman, bukan data',
            'Biasanya ini berarti deployment masih meminta login Google.',
            ['Apps Script → <b>Deploy</b> → <b>Kelola deployment</b> → ikon pensil.',
             'Setel <b>Who has access</b> menjadi <b>Anyone</b> (bukan "Anyone with Google account").',
             'Setel <b>Version</b> menjadi <b>New version</b>, lalu <b>Deploy</b>.']);
        } else {
          var langkah = ['Tekan tombol <b>Tes koneksi</b> di atas. Tab baru akan terbuka.',
             'Bila tab itu <b>meminta login Google</b> atau menampilkan halaman error: deployment belum disetel ' +
               '<b>Who has access: Anyone</b>. Perbaiki lewat <b>Deploy → Kelola deployment → pensil</b>, ' +
               'lalu pilih <b>Version: New version</b> dan <b>Deploy</b>.',
             'Bila tab itu menampilkan tulisan diawali <code>{"success":true</code>: backend sehat, ' +
               'berarti masalahnya di jaringan atau pemblokir iklan Anda. Coba jendela penyamaran.',
             'Bila tab itu <b>tidak terbuka sama sekali</b>: alamat di <b>js/config.js</b> salah ketik.'];
          if (!App.urlBaku(GAS_URL)) {
            langkah.push('Alamat di atas tidak berbentuk baku. Yang baku diawali ' +
              '<code>https://script.google.com/macros/s/</code> dan diakhiri <code>/exec</code>, ' +
              'tanpa tanda tanya atau garis miring tambahan.');
          }
          App.layarGagal('Tidak dapat menghubungi server',
            'Peramban tidak mendapat jawaban apa pun dari alamat di atas.', langkah);
        }
      });
  },

  /**
   * Memeriksa bentuk GAS_URL sebelum satu pun permintaan dikirim. Kesalahan
   * yang bisa dikenali dari bentuknya lebih baik dilaporkan apa adanya
   * daripada dibiarkan muncul sebagai "gagal menghubungi server".
   * @return {?{judul: string, sebab: string, perbaikan: Array<string>}}
   */
  periksaUrl: function (u) {
    u = String(u || '').trim();

    if (!u || /GANTI_DENGAN_ID_DEPLOYMENT/.test(u)) {
      return { judul: 'Alamat server belum diisi',
        sebab: 'Berkas <b>js/config.js</b> masih berisi alamat contoh.',
        perbaikan: ['Buka <b>js/config.js</b>, ganti nilai <b>GAS_URL</b> dengan URL Web App Anda.',
                    'Simpan, lalu kirim ulang ke GitHub: <code>git add . &amp;&amp; git commit -m "isi config" &amp;&amp; git push</code>.'] };
    }

    if (/\/dev$/.test(u)) {
      return { judul: 'Alamat yang dipakai salah jenis',
        sebab: 'URL berakhiran <b>/dev</b>. Alamat itu hanya bisa dibuka oleh pemilik skrip ' +
               'dan selalu meminta login Google, sehingga peserta rapat tidak akan bisa mengaksesnya.',
        perbaikan: ['Apps Script → <b>Deploy</b> → <b>Kelola deployment</b>.',
                    'Salin <b>URL Aplikasi web</b> yang berakhiran <b>/exec</b>.',
                    'Tempel ke <b>js/config.js</b>, simpan, lalu kirim ulang ke GitHub.'] };
    }

    /* Bentuk lain TIDAK diblokir. Alamat yang tampak ganjil bisa saja benar —
       misalnya bila dilewatkan proksi instansi — jadi permintaannya tetap
       dicoba. Bila gagal, bentuk URL disebut sebagai salah satu kemungkinan
       di layar diagnosis. */
    return null;
  },

  /** Benar-benar berbentuk URL Web App Apps Script yang baku? */
  urlBaku: function (u) {
    return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(String(u || '').trim());
  },

  /**
   * Layar kegagalan yang bisa dipakai mendiagnosis sendiri: menampilkan alamat
   * yang benar-benar dipakai, sebabnya, langkah perbaikan bernomor, dan tombol
   * tes koneksi. Tes itu dibuka di tab baru, jadi lolos dari pembatasan CORS
   * yang justru menyembunyikan jawaban server di dalam aplikasi.
   */
  layarGagal: function (judul, sebab, langkah) {
    var u = String(GAS_URL || '').trim();
    // Tombol tes berlaku untuk alamat http(s) apa pun yang sah, bukan hanya
    // yang berbentuk baku: justru alamat ganjil yang paling perlu diuji.
    var bisaUji = /^https?:\/\/[^\s]+$/.test(u) && !/GANTI_DENGAN_ID_DEPLOYMENT/.test(u);

    var html =
      '<div class="state-box err"><div class="ic">' + ikon('alert') + '</div>' +
        '<h2>' + esc(judul) + '</h2>' +
        '<p>' + sebab + '</p>' +
      '</div>' +
      '<div class="diag">' +
        '<div class="diag-baris">' +
          '<span class="diag-label">Alamat yang dipakai</span>' +
          '<code class="diag-url">' + esc(u || '(kosong)') + '</code>' +
        '</div>' +
        (bisaUji
          ? '<a class="btn btn-primary btn-block" target="_blank" rel="noopener" href="' +
              esc(u + '?action=ping') + '">' + ikon('link') + ' Tes koneksi di tab baru</a>'
          : '') +
        '<ol class="diag-langkah">' +
          langkah.map(function (x) { return '<li>' + x + '</li>'; }).join('') +
        '</ol>' +
        '<button class="btn btn-soft btn-block" onclick="window.location.reload()">' +
          ikon('refresh') + ' Muat ulang halaman</button>' +
      '</div>';

    $('screenLogin').classList.remove('hidden');
    $('formLogin').innerHTML = html;
  },

  /** Pesan sederhana tanpa langkah perbaikan. */
  layarPesan: function (judul, isiHtml) {
    $('screenLogin').classList.remove('hidden');
    $('formLogin').innerHTML =
      '<div class="state-box err"><div class="ic">' + ikon('alert') + '</div>' +
      '<h2>' + esc(judul) + '</h2><p>' + isiHtml + '</p></div>';
  },

  terapkanIdentitas: function (k) {
    document.title = k.appName || 'Agenda Rapat Digital';
    $('loginAppName').textContent = k.appName || 'Agenda Rapat Digital';
    if (k.namaInstansi) $('loginInstansi').textContent = k.namaInstansi;
    if (k.logoUrl) {
      $('loginLogoBox').innerHTML = '<img src="' + esc(k.logoUrl) + '" alt="" style="width:100%;height:100%;object-fit:contain">';
      $('loginLogoBox').style.background = 'transparent';
    }
    if (k.thumbUrl) {
      var ik = document.querySelector('link[rel="icon"]');
      if (ik) ik.href = k.thumbUrl;
    }
    Tema.terapkanWarna(k.warnaPrimer, k.warnaSidebar);
  },

  lanjutMulai: function () {
    var token = LS.get(LS.TOKEN);
    if (token) {
      S.token = token;
      this.pulihkanCache();        // tampilkan data lama dahulu (instan)
      this.muatBootstrap(true);    // lalu segarkan di latar belakang
    } else {
      // Kembalikan pilihan "Ingat saya" dari kunjungan sebelumnya.
      var cek = $('loginIngat');
      if (cek && LS.get(LS.INGAT) === '1') cek.checked = true;
      $('screenLogin').classList.remove('hidden');
    }
  },

  pasangListener: function () {
    var self = this;

    $('formLogin').addEventListener('submit', function (e) {
      e.preventDefault();
      self.login();
    });

    document.querySelectorAll('.nav-item[data-page]').forEach(function (b) {
      b.addEventListener('click', function () { self.goto(b.dataset.page); });
    });

    $('globalSearch').addEventListener('input', debounce(function (e) {
      Agenda.cari(e.target.value);
    }, 300));

    $('cariPegawai').addEventListener('input', debounce(function (e) {
      Pegawai.render(e.target.value);
    }, 300));

    ['cfgWarnaPrimer', 'cfgWarnaSidebar'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', function () {
        $(id + 'Txt').value = el.value.toUpperCase();
        Tema.terapkanWarna($('cfgWarnaPrimer').value, $('cfgWarnaSidebar').value);
      });
      $(id + 'Txt').addEventListener('input', function () {
        var v = $(id + 'Txt').value.trim();
        if (/^#[0-9A-Fa-f]{6}$/.test(v)) {
          el.value = v;
          Tema.terapkanWarna($('cfgWarnaPrimer').value, $('cfgWarnaSidebar').value);
        }
      });
    });

    $('fileAset').addEventListener('change', Setting.unggahAset);

    ['cfgNamaPemda', 'cfgNamaInstansi', 'cfgAlamat'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('input', debounce(function () { Kop.perbarui(); }, 150));
    });

    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
        if (LS.get(LS.TEMA) === 'system') Tema.terapkanAwal();
      });
    }
  },

  /* ---- Autentikasi ---- */

  /** Menampilkan atau menyembunyikan kata sandi pada layar login. */
  lihatSandi: function () {
    var inp = $('loginPass');
    var btn = $('btnLihatSandi');
    if (!inp || !btn) return;
    var tampil = inp.type === 'password';
    inp.type = tampil ? 'text' : 'password';
    btn.setAttribute('aria-pressed', tampil ? 'true' : 'false');
    btn.setAttribute('aria-label', tampil ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    var use = btn.querySelector('use');
    if (use) use.setAttribute('href', tampil ? '#ic-eye-off' : '#ic-eye');
    inp.focus();
  },

  login: function () {
    var email = $('loginEmail').value.trim();
    var pass = $('loginPass').value;
    var ingat = !!($('loginIngat') && $('loginIngat').checked);
    var btn = $('btnLogin');
    btn.disabled = true;
    btn.innerHTML = '<span class="mini-spin"></span> Memproses...';

    Api.call('login', [email, pass], { loader: false })
      .then(function (d) {
        S.token = d.token;
        /* Dicentang: token bertahan setelah peramban ditutup.
           Tidak dicentang: token hilang begitu tab ditutup. */
        if (ingat) { LS.set(LS.TOKEN, d.token); LS.set(LS.INGAT, '1'); }
        else { LS.setSesi(LS.TOKEN, d.token); LS.del(LS.INGAT); }
        $('loginPass').value = '';
        App.resetMataSandi();
        Toast.ok('Selamat datang, ' + d.user.nama + '!');
        App.muatBootstrap(false);
      })
      .catch(function () {})
      .then(function () {
        btn.disabled = false;
        btn.textContent = 'Masuk';
      });
  },

  /** Kembalikan kolom sandi ke keadaan tersembunyi. */
  resetMataSandi: function () {
    var inp = $('loginPass');
    var btn = $('btnLihatSandi');
    if (!inp || !btn) return;
    inp.type = 'password';
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Tampilkan kata sandi');
    var use = btn.querySelector('use');
    if (use) use.setAttribute('href', '#ic-eye');
  },

  logout: function () {
    Modal.konfirmasi('Keluar Aplikasi', 'Anda yakin ingin keluar dari aplikasi?', function () {
      Api.kirim('logout', [S.token]);
      LS.del(LS.TOKEN);
      LS.del(LS.CACHE);
      S.token = null; S.user = null;
      Resume.hentikanPantau();
      $('screenApp').classList.add('hidden');
      App.resetMataSandi();
      $('screenLogin').classList.remove('hidden');
      Toast.info('Anda telah keluar.');
    }, 'Keluar');
  },

  sesiHabis: function () {
    Loader.paksaTutup();
    LS.del(LS.TOKEN); LS.del(LS.CACHE);
    S.token = null;
    Resume.hentikanPantau();
    $('screenApp').classList.add('hidden');
    this.resetMataSandi();
    $('screenLogin').classList.remove('hidden');
    Toast.warn('Sesi Anda berakhir. Silakan masuk kembali.');
  },

  /* ---- Pemuatan data ---- */
  pulihkanCache: function () {
    try {
      var c = JSON.parse(LS.get(LS.CACHE) || 'null');
      if (!c || !c.user) return false;
      S.user = c.user; S.config = c.config || {}; S.agenda = c.agenda || [];
      S.pegawai = c.pegawai || []; S.stat = c.statistik || {}; S.instansi = c.instansi || [];
      S.users = c.users || []; S.webAppUrl = c.webAppUrl || '';
      S.jumlahHadir = c.jumlahHadir || {}; S.jumlahFoto = c.jumlahFoto || {};
      this.render(true);
      return true;
    } catch (e) { return false; }
  },

  muatBootstrap: function (diam) {
    return Api.call('getBootstrap', [S.token], { loader: !diam, diam: true })
      .then(function (d) {
        S.user = d.user; S.config = d.config; S.frontendUrl = d.frontendUrl;
        S.agenda = d.agenda; S.pegawai = d.pegawai; S.stat = d.statistik; S.instansi = d.instansi || [];
        S.users = d.users; S.log = d.log; S.jumlahHadir = d.jumlahHadir || {}; S.jumlahFoto = d.jumlahFoto || {};
        var sidik = JSON.stringify(d);
        LS.set(LS.CACHE, sidik);
        if (sidik === S.sidikData) return;      // tidak ada perubahan: tidak perlu render ulang
        S.sidikData = sidik;
        App.render(false);
      })
      .catch(function (e) {
        if (String(e.message) !== 'SESI_BERAKHIR' && !diam) Toast.err(e.message);
      });
  },

  render: function (dariCache) {
    $('screenLogin').classList.add('hidden');
    $('screenApp').classList.remove('hidden');

    // Profil sidebar
    var nama = (S.user && S.user.nama) || '-';
    $('sideName').textContent = nama;
    $('sideEmail').textContent = (S.user && S.user.email) || '';
    var admin = S.user && S.user.peran === 'Admin';
    var av = $('avatar');
    av.className = 'side-avatar' + (S.config.LOGO_URL ? ' berlogo' : '') + (admin ? ' bisa-ubah' : '');
    av.innerHTML = (S.config.LOGO_URL
      ? '<img src="' + esc(S.config.LOGO_URL) + '" alt="Logo instansi">'
      : esc(nama.charAt(0).toUpperCase())) +
      (admin ? '<span class="tudung">' + ikon('image') + 'Ubah</span>' : '');
    if (admin) {
      av.setAttribute('role', 'button');
      av.setAttribute('tabindex', '0');
      av.setAttribute('title', 'Ubah logo instansi');
      av.onclick = function () { Setting.dariAvatar(); };
      av.onkeydown = function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Setting.dariAvatar(); }
      };
    } else {
      av.removeAttribute('role'); av.setAttribute('tabindex', '-1');
      av.onclick = null; av.onkeydown = null;
    }

    document.querySelectorAll('[data-admin]').forEach(function (el) {
      el.style.display = admin ? '' : 'none';
    });

    Tema.terapkanWarna(S.config.WARNA_PRIMER, S.config.WARNA_SIDEBAR);

    Agenda.render();
    Qr.render();
    if (admin) { Dashboard.render(); Dokumen.render(); Pegawai.render(); Setting.render(); }

    // Operator tidak punya dashboard: arahkan ke halaman pertama yang boleh dibuka
    if (!bolehBuka(S.halaman)) this.goto('agenda');

    if (!dariCache) {
      var belum = (S.stat && S.stat.belumDiresume) || 0;
      $('notifDot').classList.toggle('hidden', belum === 0);
    }
  },

  /* ---- Navigasi SPA (0 ms, tanpa panggilan server) ---- */
  goto: function (halaman) {
    if (!bolehBuka(halaman)) {
      halaman = 'agenda';
      Toast.warn('Halaman tersebut hanya untuk Admin.');
    }
    if (halaman === S.halaman && $('page-' + halaman) &&
        $('page-' + halaman).classList.contains('active')) {
      this.tutupSidebar();
      return;                                   // sudah di halaman itu, tidak ada kerja ulang
    }

    var judul = {
      dashboard: 'Dashboard', agenda: 'Agenda Rapat', resume: 'Tulis Resume',
      qr: 'QR Absensi', dokumen: 'Dokumen Resume', laporan: 'Laporan',
      pegawai: 'Master Pegawai', pengaturan: 'Pengaturan'
    };

    document.querySelectorAll('.page').forEach(function (p) { p.classList.remove('active'); });
    var target = $('page-' + halaman);
    if (!target) return;
    target.classList.add('active');

    document.querySelectorAll('.nav-item[data-page]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.page === halaman);
    });

    $('topTitle').textContent = judul[halaman] || halaman;
    S.halaman = halaman;
    $('content').scrollTop = 0;
    this.tutupSidebar();

    // Pekerjaan berat dijadwalkan setelah frame pertama tergambar, sehingga
    // perpindahan halaman terasa seketika.
    if (halaman === 'dashboard') {
      requestAnimationFrame(function () { Dashboard.gambarGrafik(); });
    }
    if (halaman === 'laporan' && !$('lapDari').value) Laporan.pintasan('bulan');

    // Penyegaran daftar hadir hanya hidup selama halaman resume dibuka.
    if (halaman === 'resume') Resume.mulaiPantau();
    else Resume.hentikanPantau();
  },

  /* ---- Sidebar mobile ---- */
  bukaSidebar: function () {
    $('sidebar').classList.add('open');
    $('scrim').classList.add('show');
  },
  tutupSidebar: function () {
    $('sidebar').classList.remove('open');
    $('scrim').classList.remove('show');
  },

  toggleSearchMobile: function () { $('searchBox').classList.toggle('mobile-on'); },
  toggleTema: function () { Tema.ganti(); },

  bukaNotifikasi: function () {
    var belum = (S.stat && S.stat.belumDiresume) || 0;
    var hariIni = (S.stat && S.stat.rapatHariIni) || 0;
    Modal.buka({
      ukuran: 'sm', judul: 'Notifikasi',
      isi: '<ul style="margin:0;padding-left:20px;line-height:2">' +
           '<li><b>' + hariIni + '</b> rapat dijadwalkan hari ini</li>' +
           '<li><b>' + belum + '</b> rapat selesai tetapi belum diresume</li>' +
           '</ul>',
      kaki: '<button class="btn btn-soft" onclick="Modal.tutup()">Tutup</button>'
    });
  }
};

/* -------------------- 8. DASHBOARD -------------------- */
var Dashboard = {
  render: function () {
    var st = S.stat || {};
    $('stTotalRapat').textContent = st.totalRapat || 0;
    $('stRapatHariIni').textContent = st.rapatHariIni || 0;
    $('stKehadiran').textContent = st.totalKehadiran || 0;
    $('stBelumResume').textContent = st.belumDiresume || 0;
    $('stPegawai').textContent = (st.pegawaiAktif || 0).toLocaleString('id-ID');

    this.barTop(st.topInstansi || []);
    this.agendaHariIni();
    this.gambarGrafik();
  },

  barTop: function (data) {
    var box = $('barTop');
    if (!data.length) { box.innerHTML = '<div class="empty">' + ikon('inbox') + '<div>Belum ada data kehadiran.</div></div>'; return; }
    var maks = Math.max.apply(null, data.map(function (d) { return d.nilai; })) || 1;
    box.innerHTML = data.map(function (d) {
      var lebar = Math.max(4, Math.round(d.nilai / maks * 100));
      return '<div class="bar-row">' +
        '<div class="lbl" title="' + esc(d.label) + '">' + esc(d.label) + '</div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + lebar + '%"></div></div>' +
        '<div class="val">' + d.nilai + '</div></div>';
    }).join('');
  },

  agendaHariIni: function () {
    var hari = hariIniIso();
    var list = S.agenda.filter(function (a) { return String(a.TanggalAgenda).substring(0, 10) === hari; });
    var box = $('agendaHariIni');
    if (!list.length) {
      box.innerHTML = '<div class="empty">' + ikon('calendar') + '<div>Tidak ada rapat hari ini.</div></div>';
      return;
    }
    box.innerHTML = list.map(function (a) {
      var st = String(a.Status || 'Draft').toLowerCase();
      return '<div class="agenda-item" onclick="Resume.buka(\'' + esc(a.id) + '\')">' +
        '<div class="agenda-bar ' + st + '"></div>' +
        '<div style="flex:1;min-width:0">' +
          '<div class="agenda-judul">' + esc(a.Kegiatan) + '</div>' +
          '<div class="agenda-meta">' + esc(a.JamMulai) + ' - ' + esc(a.JamSelesai) + ' &nbsp;•&nbsp; ' + esc(a.Tempat) + '</div>' +
        '</div>' + badgeStatus(a.Status) + '</div>';
    }).join('');
  },

  /**
   * Gambar ulang hanya bila perlu. Membuat ulang objek Chart setiap kali
   * berpindah menu memakan waktu ratusan milidetik; di sini objeknya dipakai
   * lagi dan cukup datanya yang diperbarui.
   */
  legendaDonat: function () {
    var css = getComputedStyle(document.documentElement);
    var kuat = css.getPropertyValue('--data-strong').trim() || '#537C8E';
    var lembut = css.getPropertyValue('--data-soft').trim() || '#BAD1D9';
    var kom = (S.stat || {}).komposisi || { dalam: 0, luar: 0 };
    var total = (kom.dalam + kom.luar) || 1;
    var baris = function (warna, judul, nilai) {
      return '<li><span class="sw" style="background:' + warna + '"></span><div><b>' + judul + '</b>' +
        '<span>' + Math.round(nilai / total * 100) + '% (' + nilai + ' orang)</span></div></li>';
    };
    $('legendDonut').innerHTML = baris(kuat, 'Instansi Dalam', kom.dalam) +
                                 baris(lembut, 'Instansi Luar', kom.luar);
  },

  tungguChart: 0,

  gambarGrafik: function () {
    // Chart.js dimuat dari CDN. Bila jaringan memblokirnya, berhenti setelah
    // ~9 detik dan beri tahu pengguna, bukan mencoba ulang tanpa henti.
    if (typeof Chart === 'undefined') {
      if (++Dashboard.tungguChart > 30) {
        var kotak = $('chArea') && $('chArea').parentNode;
        if (kotak && !kotak.dataset.gagal) {
          kotak.dataset.gagal = '1';
          kotak.innerHTML = '<div class="empty">' + ikon('alert') +
            '<div>Pustaka grafik gagal dimuat. Periksa koneksi internet, lalu muat ulang halaman.</div></div>';
        }
        return;
      }
      setTimeout(Dashboard.gambarGrafik, 300);
      return;
    }
    Dashboard.tungguChart = 0;

    var tema = document.documentElement.getAttribute('data-theme');
    var sidik = tema + '|' + JSON.stringify(S.stat || {});
    if (S.grafik.donut && S.grafik.area && S.grafik.sidik === sidik) return;

    var temaBerubah = (S.grafik.tema !== tema);
    if (S.grafik.donut && S.grafik.area && !temaBerubah) {
      var st2 = S.stat || {};
      var k2 = st2.komposisi || { dalam: 0, luar: 0 };
      S.grafik.donut.data.datasets[0].data = [k2.dalam, k2.luar];
      S.grafik.donut.update('none');

      var tr2 = st2.tren || [];
      S.grafik.area.data.labels = tr2.map(function (t) { return t.bulan; });
      S.grafik.area.data.datasets[0].data = tr2.map(function (t) { return t.kehadiran; });
      S.grafik.area.data.datasets[1].data = tr2.map(function (t) { return t.rapat; });
      S.grafik.area.update('none');

      S.grafik.sidik = sidik;
      Dashboard.legendaDonat();
      return;
    }
    S.grafik.sidik = sidik;
    S.grafik.tema = tema;
    var css = getComputedStyle(document.documentElement);
    var warnaKuat = css.getPropertyValue('--data-strong').trim() || '#537C8E';
    var warnaLembut = css.getPropertyValue('--data-soft').trim() || '#BAD1D9';
    var warnaTeks = css.getPropertyValue('--text-muted').trim() || '#55707E';
    var warnaGaris = css.getPropertyValue('--border').trim() || '#DCE8EF';
    var primer = css.getPropertyValue('--primary').trim() || '#2E6B84';
    var warning = css.getPropertyValue('--warning').trim() || '#A75C3C';

    var st = S.stat || {};
    var kom = st.komposisi || { dalam: 0, luar: 0 };
    var total = (kom.dalam + kom.luar) || 1;

    // --- Donat komposisi peserta ---
    if (S.grafik.donut) S.grafik.donut.destroy();
    S.grafik.donut = new Chart($('chDonut'), {
      type: 'doughnut',
      data: {
        labels: ['Instansi Dalam', 'Instansi Luar'],
        datasets: [{ data: [kom.dalam, kom.luar], backgroundColor: [warnaKuat, warnaLembut], borderWidth: 0, hoverOffset: 6 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '62%',
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: function (c) {
            return c.label + ': ' + c.raw + ' (' + Math.round(c.raw / total * 100) + '%)';
          } } }
        }
      }
    });

    Dashboard.legendaDonat();

    // --- Area rapat vs kehadiran ---
    var tren = st.tren || [];
    if (S.grafik.area) S.grafik.area.destroy();
    S.grafik.area = new Chart($('chArea'), {
      type: 'line',
      data: {
        labels: tren.map(function (t) { return t.bulan; }),
        datasets: [
          { label: 'Kehadiran (orang)', data: tren.map(function (t) { return t.kehadiran; }),
            borderColor: warning, backgroundColor: 'rgba(167,92,60,.12)', yAxisID: 'y',
            fill: true, tension: .4, borderWidth: 2, pointRadius: 3, pointHoverRadius: 5 },
          { label: 'Rapat (kali)', data: tren.map(function (t) { return t.rapat; }),
            borderColor: primer, backgroundColor: 'rgba(46,107,132,.12)', yAxisID: 'y1',
            fill: true, tension: .4, borderWidth: 2, pointRadius: 3, pointHoverRadius: 5 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { color: warnaTeks, boxWidth: 12, usePointStyle: true, padding: 16, font: { size: 12 } } }
        },
        /* Dua sumbu terpisah: jumlah rapat (belasan) dan jumlah kehadiran (ratusan)
           berbeda skala, sehingga satu sumbu akan membuat garis rapat terlihat datar. */
        scales: {
          x: { grid: { display: false }, ticks: { color: warnaTeks, font: { size: 11 } } },
          y: { position: 'left', beginAtZero: true,
               grid: { color: warnaGaris, borderDash: [4, 4] },
               ticks: { color: warning, font: { size: 11 }, precision: 0 },
               title: { display: true, text: 'Kehadiran', color: warning, font: { size: 10 } } },
          y1: { position: 'right', beginAtZero: true,
                grid: { display: false },
                ticks: { color: primer, font: { size: 11 }, precision: 0 },
                title: { display: true, text: 'Rapat', color: primer, font: { size: 10 } } }
        }
      }
    });
  }
};

/* -------------------- 9. AGENDA -------------------- */
var Agenda = {
  kataCari: '',

  filter: function (f, btn) {
    S.filterAgenda = f;
    document.querySelectorAll('#page-agenda .tab').forEach(function (t) { t.classList.remove('on'); });
    if (btn) btn.classList.add('on');
    this.render();
  },

  cari: function (kata) {
    this.kataCari = String(kata || '').toLowerCase();
    if (S.halaman !== 'agenda') App.goto('agenda');
    this.render();
  },

  daftarTersaring: function () {
    var hari = hariIniIso();
    var self = this;
    return S.agenda.filter(function (a) {
      var t = String(a.TanggalAgenda).substring(0, 10);
      var lolosFilter =
        S.filterAgenda === 'semua' ? true :
        S.filterAgenda === 'hariini' ? t === hari :
        S.filterAgenda === 'mendatang' ? t > hari : t < hari;

      var lolosCari = !self.kataCari ||
        (String(a.Kegiatan) + ' ' + String(a.Tempat) + ' ' + t).toLowerCase().indexOf(self.kataCari) > -1;

      return lolosFilter && lolosCari;
    });
  },

  jumlahPeserta: function (idAgenda) {
    var c = S.kehadiran[idAgenda];
    if (c) return c.length;                       // data termuat penuh di layar resume
    if (S.jumlahHadir && S.jumlahHadir[idAgenda] !== undefined) return S.jumlahHadir[idAgenda];
    return 0;
  },

  render: function () {
    var list = this.daftarTersaring();
    var tb = $('tblAgenda');
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="7"><div class="empty">' + ikon('calendar') +
        '<div>Tidak ada agenda pada tampilan ini.</div></div></td></tr>';
      return;
    }
    tb.innerHTML = list.map(function (a, i) {
      var jml = Agenda.jumlahPeserta(a.IDAgenda);
      return '<tr>' +
        '<td class="c">' + (i + 1) + '</td>' +
        '<td>' + tglIndo(a.TanggalAgenda) + '</td>' +
        '<td><b>' + esc(a.Kegiatan) + '</b><br><span class="card-sub">' + esc(a.JamMulai) + ' - ' + esc(a.JamSelesai) + '</span></td>' +
        '<td>' + esc(a.Tempat) + '</td>' +
        '<td class="c">' + badgeStatus(a.Status) + '</td>' +
        '<td class="c">' + (jml === null ? '–' : jml) + '</td>' +
        '<td class="c">' +
          '<button class="row-btn" title="Buka resume" aria-label="Buka resume" onclick="Resume.buka(\'' + esc(a.id) + '\')">' + ikon('edit') + '</button> ' +
          '<button class="row-btn" title="Pratinjau dokumen" aria-label="Pratinjau dokumen" onclick="Dokumen.pratinjau(\'' + esc(a.id) + '\')">' + ikon('eye') + '</button> ' +
          '<button class="row-btn danger" title="Hapus agenda" aria-label="Hapus agenda" onclick="Agenda.hapus(\'' + esc(a.id) + '\')">' + ikon('trash') + '</button>' +
        '</td></tr>';
    }).join('');
  },

  formBaru: function () {
    Resume.kosongkan();
    App.goto('resume');
  },

  hapus: function (id) {
    var a = S.agenda.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    Modal.konfirmasi('Hapus Agenda',
      'Agenda "' + a.Kegiatan + '" beserta seluruh data kehadirannya akan dihapus permanen. Lanjutkan?',
      function () {
        // Optimistic UI: hilangkan dari tampilan lebih dulu
        var simpan = S.agenda.slice();
        S.agenda = S.agenda.filter(function (x) { return x.id !== id; });
        Agenda.render(); Dashboard.render(); Dokumen.render(); Qr.render();

        Api.call('hapusAgenda', [S.token, a.IDAgenda])
          .then(function () { Toast.ok('Agenda dihapus.'); App.muatBootstrap(true); })
          .catch(function () { S.agenda = simpan; Agenda.render(); Dashboard.render(); });
      });
  }
};

/* -------------------- 10. EDITOR TEKS KAYA -------------------- */
var Editor = {

  /**
   * Teks yang disalin dari Word atau Google Docs membawa gaya huruf, ukuran,
   * dan warna bawaannya. Bila ikut tertempel, dokumen cetak jadi campur aduk.
   * Tempelan di sini disaring dulu menjadi tag sederhana yang seragam.
   */
  pasangPembersihTempel: function () {
    var area = $('rKesimpulan');
    if (!area || area.dataset.siapTempel) return;
    area.dataset.siapTempel = '1';

    area.addEventListener('paste', function (e) {
      e.preventDefault();
      var dt = e.clipboardData || window.clipboardData;
      if (!dt) return;
      var html = dt.getData('text/html');
      var teks = dt.getData('text/plain');
      var bersih = html ? Editor.bersihkan(html)
                        : esc(teks).replace(/\r?\n/g, '<br>');
      try { document.execCommand('insertHTML', false, bersih); }
      catch (err) { document.execCommand('insertText', false, teks || ''); }
    });
  },

  bersihkan: function (html) {
    var kotak = document.createElement('div');
    kotak.innerHTML = String(html || '');

    kotak.querySelectorAll('script,style,meta,link,img,object,iframe,svg').forEach(function (el) { el.remove(); });

    var boleh = { P:1, BR:1, B:1, STRONG:1, I:1, EM:1, U:1, OL:1, UL:1, LI:1,
                  TABLE:1, THEAD:1, TBODY:1, TR:1, TD:1, TH:1 };

    // Lepas pembungkus yang tidak diizinkan tanpa membuang isinya
    var bongkar = function () {
      var sisa = false;
      Array.prototype.slice.call(kotak.querySelectorAll('*')).forEach(function (el) {
        if (boleh[el.tagName]) {
          while (el.attributes.length) el.removeAttribute(el.attributes[0].name);
          return;
        }
        var induk = el.parentNode;
        while (el.firstChild) induk.insertBefore(el.firstChild, el);
        induk.removeChild(el);
        sisa = true;
      });
      return sisa;
    };
    for (var i = 0; i < 5 && bongkar(); i++) {}

    return kotak.innerHTML
      .replace(/<p>(\s|&nbsp;|<br>)*<\/p>/gi, '')
      .replace(/(<br>\s*){3,}/gi, '<br><br>')
      .trim();
  },

  /** Rapikan isi editor saat ini: buang paragraf kosong dan spasi berlebih. */
  rapikan: function () {
    var area = $('rKesimpulan');
    if (!area) return;
    var sebelum = area.innerHTML;
    area.innerHTML = Editor.bersihkan(sebelum);
    Toast.ok(area.innerHTML === sebelum ? 'Isi kesimpulan sudah rapi.' : 'Isi kesimpulan dirapikan.');
  },

  cmd: function (perintah) {
    $('rKesimpulan').focus();
    try { document.execCommand(perintah, false, null); } catch (e) {}
  },
  tabel: function () {
    $('rKesimpulan').focus();
    var html = '<table><tbody>' +
      '<tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>' +
      '<tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>' +
      '</tbody></table><p><br></p>';
    try { document.execCommand('insertHTML', false, html); } catch (e) {}
  }
};

/* -------------------- 11. FORM RESUME -------------------- */
var Resume = {

  kosongkan: function () {
    Editor.pasangPembersihTempel();
    S.agendaAktif = null;
    $('resumeId').value = '';
    $('rTanggal').value = hariIniIso();
    $('rJamMulai').value = '09:00';
    $('rJamSelesai').value = '11:00';
    $('rTempat').value = '';
    $('rKegiatan').value = '';
    $('rKesimpulan').innerHTML = '';
    $('resumeStatus').className = 'badge badge-draft';
    $('resumeStatus').textContent = 'Draft';
    $('tblKehadiran').innerHTML = '<tr><td colspan="7"><div class="empty">' + ikon('user-check') +
      '<div>Simpan agenda terlebih dahulu, lalu terbitkan QR Code untuk mulai mencatat kehadiran.</div></div></td></tr>';
    Foto.pasang();
    Foto.render();
  },

  buka: function (id) {
    Editor.pasangPembersihTempel();
    var a = S.agenda.filter(function (x) { return x.id === id; })[0];
    if (!a) { Toast.err('Agenda tidak ditemukan.'); return; }
    S.agendaAktif = a;

    $('resumeId').value = a.id;
    $('rTanggal').value = String(a.TanggalAgenda).substring(0, 10);
    $('rJamMulai').value = a.JamMulai || '';
    $('rJamSelesai').value = a.JamSelesai || '';
    $('rTempat').value = a.Tempat || '';
    $('rKegiatan').value = a.Kegiatan || '';
    $('rKesimpulan').innerHTML = a.Kesimpulan || '';
    $('resumeStatus').className = 'badge badge-' + String(a.Status || 'Draft').toLowerCase();
    $('resumeStatus').textContent = a.Status === 'Berlangsung' ? 'Sedang Berlangsung' : (a.Status || 'Draft');

    App.goto('resume');
    this.muatKehadiran(false);
    Foto.pasang();
    Foto.muat(true);
  },

  kumpulkan: function () {
    return {
      id: $('resumeId').value || '',
      TanggalAgenda: $('rTanggal').value,
      JamMulai: $('rJamMulai').value,
      JamSelesai: $('rJamSelesai').value,
      Tempat: $('rTempat').value.trim(),
      Kegiatan: $('rKegiatan').value.trim(),
      Kesimpulan: Editor.bersihkan($('rKesimpulan').innerHTML)
    };
  },

  validasi: function (d) {
    if (!d.TanggalAgenda) { Toast.warn('Tanggal agenda wajib diisi.'); $('rTanggal').focus(); return false; }
    if (!d.Tempat) { Toast.warn('Tempat rapat wajib diisi.'); $('rTempat').focus(); return false; }
    if (!d.Kegiatan) { Toast.warn('Nama kegiatan wajib diisi.'); $('rKegiatan').focus(); return false; }
    if (d.JamMulai && d.JamSelesai && d.JamSelesai <= d.JamMulai) {
      Toast.warn('Jam selesai harus lebih besar daripada jam mulai.'); $('rJamSelesai').focus(); return false;
    }
    return true;
  },

  simpan: function (diam) {
    var d = this.kumpulkan();
    if (!this.validasi(d)) return Promise.reject(new Error('validasi'));

    return Api.call('simpanAgenda', [S.token, d])
      .then(function (hasil) {
        $('resumeId').value = hasil.id;
        S.agendaAktif = hasil;
        var i = -1;
        S.agenda.forEach(function (x, n) { if (x.id === hasil.id) i = n; });
        if (i > -1) S.agenda[i] = hasil; else S.agenda.unshift(hasil);

        Agenda.render(); Dashboard.render(); Dokumen.render(); Qr.render();
        if (!diam) Toast.ok('Agenda tersimpan.');
        App.muatBootstrap(true);
        return hasil;
      });
  },

  /* ---- QR Code ---- */
  buatQr: function () {
    var lanjut = function () {
      Api.call('mulaiRapat', [S.token, S.agendaAktif.IDAgenda]).then(function (d) {
        S.agendaAktif.Status = 'Berlangsung';
        S.agendaAktif.TokenAbsen = d.token;
        $('resumeStatus').className = 'badge badge-berlangsung';
        $('resumeStatus').textContent = 'Sedang Berlangsung';
        App.muatBootstrap(true);
        Resume.mulaiPantau();
        Qr.tampilkan(d.url, S.agendaAktif);
      });
    };

    if (!$('resumeId').value) {
      this.simpan(true).then(lanjut).catch(function () {});
    } else {
      this.simpan(true).then(lanjut).catch(function () {});
    }
  },

  /* ---- Penyegaran otomatis daftar hadir ----------------------------------
     Selama rapat berlangsung, peserta memindai QR satu per satu dan notulis
     ingin melihat namanya muncul tanpa menekan apa pun. Supaya itu tidak
     berubah menjadi pemborosan kuota eksekusi GAS, penyegaran hanya berjalan
     bila ketiganya terpenuhi: halaman resume terbuka, status rapat masih
     Berlangsung, dan tab sedang dilihat. Jedanya pun melebar saat tidak ada
     interaksi. ------------------------------------------------------------ */

  _jam: null,
  _sentuhTerakhir: 0,
  JEDA_AKTIF: 15000,
  JEDA_DIAM: 60000,

  mulaiPantau: function () {
    this.hentikanPantau();
    this._sentuhTerakhir = Date.now();

    if (!this._pasangSentuh) {
      this._pasangSentuh = true;
      var tandai = function () { Resume._sentuhTerakhir = Date.now(); };
      ['click', 'keydown', 'pointerdown'].forEach(function (ev) {
        document.addEventListener(ev, tandai, { passive: true });
      });
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible' && Resume._jam) {
          Resume._sentuhTerakhir = Date.now();
          Resume.muatKehadiran(false);     // susul perubahan selama tab tersembunyi
        }
      });
    }

    var denyut = function () {
      if (!Resume.layakPantau()) return;
      if (document.visibilityState !== 'visible') return;   // tab tersembunyi: lewati putaran ini
      Resume.muatKehadiran(false);
    };

    this._jam = setInterval(function () {
      if (!Resume.layakPantau()) { Resume.hentikanPantau(); return; }
      var diam = Date.now() - Resume._sentuhTerakhir > Resume.JEDA_DIAM;
      // Saat notulis menganggur, cukup setiap putaran keempat.
      if (diam && (Resume._tick = (Resume._tick || 0) + 1) % 4 !== 0) return;
      denyut();
    }, this.JEDA_AKTIF);
  },

  hentikanPantau: function () {
    if (this._jam) { clearInterval(this._jam); this._jam = null; }
    this._tick = 0;
  },

  layakPantau: function () {
    return !!(S.agendaAktif &&
              String(S.agendaAktif.Status) === 'Berlangsung' &&
              S.halaman === 'resume' &&
              S.token);
  },

  /* ---- Tabel kehadiran ---- */
  muatKehadiran: function (manual) {
    if (!S.agendaAktif) return;
    var idAgenda = S.agendaAktif.IDAgenda;
    Api.call('getKehadiran', [S.token, idAgenda], { loader: !!manual, diam: true })
      .then(function (rows) {
        S.kehadiran[idAgenda] = rows;
        Resume.renderKehadiran(rows);
        Agenda.render();
        if (manual) Toast.ok('Data kehadiran diperbarui.');
      })
      .catch(function () { if (manual) Toast.err('Gagal memuat data kehadiran.'); });
  },

  renderKehadiran: function (rows) {
    var tb = $('tblKehadiran');
    if (!rows || !rows.length) {
      tb.innerHTML = '<tr><td colspan="7"><div class="empty">' + ikon('user-check') +
        '<div>Belum ada daftar hadir. Tampilkan QR Code agar peserta dapat memindainya.</div></div></td></tr>';
      return;
    }
    tb.innerHTML = rows.map(function (k, i) {
      var resume = String(k.TampilDiResume).toLowerCase() === 'true';
      return '<tr>' +
        '<td class="c">' + (i + 1) + '</td>' +
        '<td class="c">' +
          '<button class="row-btn" aria-label="Naikkan urutan" ' + (i === 0 ? 'disabled' : '') +
            ' onclick="Resume.geser(\'' + esc(k.id) + '\',\'naik\')">' + ikon('up') + '</button> ' +
          '<button class="row-btn" aria-label="Turunkan urutan" ' + (i === rows.length - 1 ? 'disabled' : '') +
            ' onclick="Resume.geser(\'' + esc(k.id) + '\',\'turun\')">' + ikon('down') + '</button>' +
        '</td>' +
        '<td><b>' + esc(k.Nama) + '</b></td>' +
        '<td>' + esc(k.Instansi) + '</td>' +
        '<td class="c" title="' + (resume ? 'Tampil di resume rapat dan daftar hadir' : 'Hanya tampil di daftar hadir') + '">' +
          '<span class="' + (resume ? 'mark-ok' : 'mark-no') + '">' + ikon(resume ? 'check' : 'x-circle') + '</span>' +
        '</td>' +
        '<td class="c">' + (k.URL_TTD ? '<img class="ttd-thumb" src="' + esc(k.URL_TTD) + '" alt="Tanda tangan ' + esc(k.Nama) + '">' : '–') + '</td>' +
        '<td class="c"><button class="row-btn danger" aria-label="Hapus kehadiran" onclick="Resume.hapusHadir(\'' + esc(k.id) + '\')">' + ikon('trash') + '</button></td>' +
      '</tr>';
    }).join('');
  },

  geser: function (idKehadiran, arah) {
    var idAgenda = S.agendaAktif.IDAgenda;
    var rows = (S.kehadiran[idAgenda] || []).slice();
    var i = -1;
    rows.forEach(function (r, n) { if (r.id === idKehadiran) i = n; });
    var j = arah === 'naik' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= rows.length) return;

    // Optimistic UI: tukar posisi di layar seketika
    var tmp = rows[i]; rows[i] = rows[j]; rows[j] = tmp;
    S.kehadiran[idAgenda] = rows;
    this.renderKehadiran(rows);

    Api.call('geserUrutan', [S.token, idAgenda, idKehadiran, arah], { loader: false, diam: true })
      .catch(function () { Toast.err('Gagal mengubah urutan.'); Resume.muatKehadiran(false); });
  },

  hapusHadir: function (idKehadiran) {
    var idAgenda = S.agendaAktif.IDAgenda;
    var rows = S.kehadiran[idAgenda] || [];
    var k = rows.filter(function (r) { return r.id === idKehadiran; })[0];
    if (!k) return;

    Modal.konfirmasi('Hapus Data Kehadiran',
      'Hapus kehadiran atas nama ' + k.Nama + ' dari rapat ini?',
      function () {
        var simpan = rows.slice();
        S.kehadiran[idAgenda] = rows.filter(function (r) { return r.id !== idKehadiran; });
        Resume.renderKehadiran(S.kehadiran[idAgenda]);

        Api.call('hapusKehadiran', [S.token, idAgenda, idKehadiran])
          .then(function () { Toast.ok('Data kehadiran dihapus.'); Resume.muatKehadiran(false); })
          .catch(function () { S.kehadiran[idAgenda] = simpan; Resume.renderKehadiran(simpan); });
      });
  },

  /* ---- Pratinjau & akhiri ---- */
  pratinjau: function () {
    var self = this;
    this.simpan(true).then(function () {
      return Api.call('pratinjauPdf', [S.token, S.agendaAktif.IDAgenda]);
    }).then(function (d) {
      Modal.pratinjauBerkas('Pratinjau Resume Rapat & Daftar Hadir', d.preview, d.unduh);
    }).catch(function () {});
  },

  akhiri: function () {
    if (!$('resumeId').value) { Toast.warn('Simpan agenda terlebih dahulu.'); return; }
    var self = this;
    Modal.konfirmasi('Akhiri Rapat',
      'Rapat akan dikunci, tautan absensi dimatikan, dan dokumen PDF diterbitkan. Tindakan ini tidak dapat dibatalkan. Lanjutkan?',
      function () {
        self.simpan(true).then(function () {
          return Api.call('akhiriRapat', [S.token, S.agendaAktif.IDAgenda]);
        }).then(function (d) {
          Toast.ok('Rapat diakhiri dan dokumen PDF terbit.');
          Resume.hentikanPantau();
          $('resumeStatus').className = 'badge badge-selesai';
          $('resumeStatus').textContent = 'Selesai';
          App.muatBootstrap(true);
          Modal.pratinjauBerkas('Dokumen Rapat', d.linkPDF.replace('/view', '/preview'),
            'https://drive.google.com/uc?export=download&id=' + d.fileId);
        }).catch(function () {});
      }, 'Akhiri Rapat');
  }
};


/* -------------------- 11b. FOTO DOKUMENTASI -------------------- */
var Foto = {
  MAKS: 12,
  MAKS_PX: 1600,      // sisi terpanjang setelah dikecilkan
  MUTU: 0.78,         // mutu JPEG; cukup tajam untuk dicetak, tetap ringan

  pasang: function () {
    var inp = $('fileFoto');
    if (!inp || inp.dataset.siap) return;
    inp.dataset.siap = '1';
    inp.addEventListener('change', function (e) {
      var berkas = Array.prototype.slice.call(e.target.files || []);
      e.target.value = '';
      if (berkas.length) Foto.unggahBanyak(berkas);
    });
  },

  pilih: function () {
    if (!S.agendaAktif) { Toast.warn('Simpan agenda terlebih dahulu sebelum mengunggah foto.'); return; }
    this.pasang();
    $('fileFoto').click();
  },

  daftar: function () {
    return (S.agendaAktif && S.foto[S.agendaAktif.IDAgenda]) || [];
  },

  muat: function (diam) {
    if (!S.agendaAktif) return;
    var idAgenda = S.agendaAktif.IDAgenda;
    Api.call('getDokumentasi', [S.token, idAgenda], { loader: !diam, diam: true })
      .then(function (rows) {
        S.foto[idAgenda] = rows || [];
        Foto.render();
      })
      .catch(function () { Foto.render(); });
  },

  /**
   * Foto dari kamera ponsel bisa berukuran 4–8 MB. Dikecilkan dulu di peramban
   * supaya unggahan cepat, kuota Drive hemat, dan PDF tidak berat.
   */
  kecilkan: function (file) {
    return new Promise(function (selesai) {
      if (!/^image\//.test(file.type)) { selesai(null); return; }
      var baca = new FileReader();
      baca.onload = function () {
        var img = new Image();
        img.onload = function () {
          try {
            var skala = Math.min(1, Foto.MAKS_PX / Math.max(img.width, img.height));
            var c = document.createElement('canvas');
            c.width = Math.round(img.width * skala);
            c.height = Math.round(img.height * skala);
            var x = c.getContext('2d');
            x.fillStyle = '#FFFFFF';
            x.fillRect(0, 0, c.width, c.height);
            x.drawImage(img, 0, 0, c.width, c.height);
            selesai({ base64: c.toDataURL('image/jpeg', Foto.MUTU), mime: 'image/jpeg' });
          } catch (e) {
            selesai({ base64: baca.result, mime: file.type });   // mis. HEIC yang tak bisa digambar
          }
        };
        img.onerror = function () { selesai({ base64: baca.result, mime: file.type }); };
        img.src = baca.result;
      };
      baca.onerror = function () { selesai(null); };
      baca.readAsDataURL(file);
    });
  },

  unggahBanyak: function (berkas) {
    var sisa = this.MAKS - this.daftar().length;
    if (sisa <= 0) { Toast.warn('Sudah mencapai batas ' + this.MAKS + ' foto.'); return; }
    if (berkas.length > sisa) {
      Toast.warn('Hanya ' + sisa + ' foto pertama yang diunggah (batas ' + this.MAKS + ' foto).');
      berkas = berkas.slice(0, sisa);
    }

    var idAgenda = S.agendaAktif.IDAgenda;
    var ke = 0;
    Loader.show();

    var berikutnya = function () {
      if (ke >= berkas.length) {
        Loader.hide();
        Toast.ok(berkas.length + ' foto dokumentasi tersimpan.');
        App.muatBootstrap(true);
        return;
      }
      var f = berkas[ke++];
      Foto.kecilkan(f).then(function (hasil) {
        if (!hasil) { berikutnya(); return; }
        // Diunggah satu per satu agar muatan tiap panggilan tetap kecil
        Api.call('unggahDokumentasi', [S.token, idAgenda, {
          base64: hasil.base64, mime: hasil.mime, keterangan: ''
        }], { loader: false, diam: true })
          .then(function (rows) { S.foto[idAgenda] = rows; Foto.render(); berikutnya(); })
          .catch(function (e) { Loader.hide(); Toast.err(e.message); });
      });
    };
    berikutnya();
  },

  render: function () {
    var box = $('galeriFoto');
    if (!box) return;
    var list = this.daftar();

    var kotakUnggah = '<div class="foto-unggah" role="button" tabindex="0" onclick="Foto.pilih()" ' +
      'onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();Foto.pilih();}">' +
      ikon('image') + '<div><b>Unggah foto</b><br>Ambil dari kamera atau pilih dari galeri</div></div>';

    if (!list.length) {
      box.innerHTML = '<div class="foto-grid">' + kotakUnggah + '</div>';
      return;
    }

    box.innerHTML = '<div class="foto-grid">' +
      list.map(function (f, i) {
        return '<div class="foto-item">' +
          '<div class="foto-gbr" onclick="Foto.lihat(\'' + esc(f.id) + '\')" title="Perbesar">' +
            '<img src="' + esc(f.URL) + '" alt="Dokumentasi rapat ' + (i + 1) + '" loading="lazy">' +
            '<span class="lensa">' + ikon('zoom') + '</span>' +
          '</div>' +
          '<div class="foto-kaki">' +
            '<span class="foto-urut">' + (i + 1) + '.</span>' +
            '<input type="text" value="' + esc(f.Keterangan || '') + '" placeholder="Keterangan foto..." ' +
              'aria-label="Keterangan foto ' + (i + 1) + '" ' +
              'onchange="Foto.simpanKeterangan(\'' + esc(f.id) + '\', this.value)">' +
            '<button class="row-btn danger" aria-label="Hapus foto ' + (i + 1) + '" ' +
              'onclick="Foto.hapus(\'' + esc(f.id) + '\')">' + ikon('trash') + '</button>' +
          '</div></div>';
      }).join('') +
      (list.length < this.MAKS ? kotakUnggah : '') +
      '</div>';
  },

  lihat: function (id) {
    var f = this.daftar().filter(function (x) { return x.id === id; })[0];
    if (!f) return;
    Modal.buka({
      ukuran: 'lg', tanpaFokus: true,
      judul: f.Keterangan || 'Foto Dokumentasi',
      isi: '<img class="lightbox-img" src="' + esc(f.URL) + '" alt="' + esc(f.Keterangan || 'Dokumentasi rapat') + '">',
      kaki: '<button class="btn btn-soft" onclick="Modal.tutup()">Tutup</button>' +
            '<a class="btn btn-primary" target="_blank" rel="noopener" ' +
            'href="https://drive.google.com/uc?export=download&id=' + esc(f.FileId) + '">' +
            ikon('download') + ' Unduh</a>'
    });
  },

  simpanKeterangan: function (id, teks) {
    var idAgenda = S.agendaAktif.IDAgenda;
    var lama = this.daftar().slice();
    this.daftar().forEach(function (f) { if (f.id === id) f.Keterangan = teks; });  // tampil dulu
    Api.call('ubahKeteranganFoto', [S.token, idAgenda, id, teks], { loader: false, diam: true })
      .then(function (rows) { S.foto[idAgenda] = rows; })
      .catch(function () { S.foto[idAgenda] = lama; Foto.render(); Toast.err('Keterangan gagal disimpan.'); });
  },

  hapus: function (id) {
    var idAgenda = S.agendaAktif.IDAgenda;
    Modal.konfirmasi('Hapus Foto', 'Foto ini akan dihapus dari dokumen dan dari Google Drive. Lanjutkan?',
      function () {
        Api.call('hapusDokumentasi', [S.token, idAgenda, id]).then(function (rows) {
          S.foto[idAgenda] = rows;
          Foto.render();
          Toast.ok('Foto dihapus.');
          App.muatBootstrap(true);
        });
      });
  }
};

/* -------------------- 12. QR ABSENSI -------------------- */
var Qr = {
  render: function () {
    var aktif = S.agenda.filter(function (a) { return String(a.Status) === 'Berlangsung'; });
    var hari = hariIniIso();
    var kandidat = S.agenda.filter(function (a) {
      return String(a.Status) !== 'Selesai' && String(a.TanggalAgenda).substring(0, 10) >= hari;
    });
    var box = $('qrDaftar');

    if (!aktif.length && !kandidat.length) {
      box.innerHTML = '<div class="empty">' + ikon('qr') +
        '<div>Belum ada rapat yang siap diabsen. Buat agenda terlebih dahulu.</div></div>';
      return;
    }

    var daftar = aktif.concat(kandidat.filter(function (a) {
      return aktif.indexOf(a) === -1;
    }));

    box.innerHTML = '<div class="table-scroll"><table class="data"><thead><tr>' +
      '<th style="width:110px">Tanggal</th><th>Kegiatan</th><th>Tempat</th>' +
      '<th style="width:110px" class="c">Status</th><th style="width:150px" class="c">Aksi</th>' +
      '</tr></thead><tbody>' +
      daftar.map(function (a) {
        var berlangsung = String(a.Status) === 'Berlangsung';
        return '<tr><td>' + tglIndo(a.TanggalAgenda) + '</td>' +
          '<td><b>' + esc(a.Kegiatan) + '</b></td><td>' + esc(a.Tempat) + '</td>' +
          '<td class="c">' + badgeStatus(a.Status) + '</td>' +
          '<td class="c"><button class="btn btn-sm ' + (berlangsung ? 'btn-primary' : 'btn-outline') + '" ' +
            'onclick="Qr.dariDaftar(\'' + esc(a.id) + '\')">' +
            ikon(berlangsung ? 'qr' : 'play') + ' ' + (berlangsung ? 'Tampilkan QR' : 'Buka Absensi') +
          '</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  },

  dariDaftar: function (id) {
    var a = S.agenda.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    S.agendaAktif = a;
    Api.call('mulaiRapat', [S.token, a.IDAgenda]).then(function (d) {
      a.Status = 'Berlangsung';
      App.muatBootstrap(true);
      Qr.tampilkan(d.url, a);
    });
  },

  /* Agenda yang QR-nya sedang ditampilkan — dipakai saat mengunduh PNG. */
  _aktif: null,

  /**
   * Menampilkan modal QR.
   * @param {string} url    Tautan absensi.
   * @param {Object|string} agenda  Objek agenda, atau sekadar nama kegiatan.
   */
  tampilkan: function (url, agenda) {
    var a = (agenda && typeof agenda === 'object') ? agenda : { Kegiatan: String(agenda || '') };
    this._aktif = { url: url, agenda: a };

    var baris = [];
    if (a.TanggalAgenda) baris.push(tglIndo(a.TanggalAgenda));
    if (a.JamMulai) baris.push(jamRentang(a.JamMulai, a.JamSelesai));
    if (a.Tempat) baris.push(a.Tempat);

    Modal.buka({
      judul: 'QR Code Absensi Rapat',
      tanpaFokus: true,
      isi: '<div class="qr-box">' +
             '<div class="qr-judul">' + esc(a.Kegiatan || 'Rapat') + '</div>' +
             (baris.length ? '<div class="qr-meta">' + esc(baris.join(' • ')) + '</div>' : '') +
             '<div class="qr-canvas" id="qrTarget"></div>' +
             '<div class="qr-ajakan">Scan di sini untuk hadir</div>' +
             '<p class="qr-petunjuk">Arahkan kamera ponsel atau Google Lens untuk mengisi ' +
               'daftar hadir &amp; tanda tangan digital.</p>' +
             '<div class="qr-tautan">' +
               '<span class="qr-url" id="qrUrlTeks">' + esc(url) + '</span>' +
               '<button class="btn btn-soft btn-sm" onclick="Qr.salin(\'' + esc(url).replace(/'/g, "\\'") + '\')">' +
                 ikon('link') + ' Salin Tautan</button>' +
             '</div>' +
             '<div class="qr-status" id="qrStatus">' +
               '<span class="titik"></span> Aktif • Token terkunci' +
             '</div>' +
           '</div>',
      kaki: '<button class="btn btn-outline" id="btnUnduhQr" onclick="Qr.unduh()">' +
              ikon('download') + ' Unduh QR (PNG)</button>' +
            '<button class="btn btn-primary" onclick="Modal.tutup()">Tutup</button>'
    });

    var sisa = 32;   // ~8 detik; setelah itu tampilkan tautannya saja
    var gambar = function () {
      var t = $('qrTarget');
      if (!t) return;
      if (typeof QRCode === 'undefined') {
        if (--sisa <= 0) {
          t.innerHTML = '<div class="empty" style="padding:24px">' + ikon('alert') +
            '<div>Pustaka QR gagal dimuat. Bagikan tautan di bawah ini kepada peserta.</div></div>';
          var b = $('btnUnduhQr');
          if (b) b.disabled = true;      // tidak ada gambar untuk diunduh
          var st = $('qrStatus');
          if (st) { st.className = 'qr-status luring'; st.textContent = 'Gambar QR gagal dimuat — bagikan tautannya'; }
          return;
        }
        setTimeout(gambar, 250);
        return;
      }
      t.innerHTML = '';
      new QRCode(t, { text: url, width: 260, height: 260, correctLevel: QRCode.CorrectLevel.M });
    };
    gambar();
  },

  /**
   * Mengunduh QR sebagai PNG berlatar putih dengan bingkai kosong di tepinya,
   * supaya tetap terbaca pemindai saat dicetak dan ditempel di pintu ruang rapat.
   */
  unduh: function () {
    var t = $('qrTarget');
    var info = this._aktif;
    if (!t || !info) return;

    var sumber = t.querySelector('canvas');
    var dariImg = null;
    if (!sumber) {
      dariImg = t.querySelector('img');
      if (!dariImg || !dariImg.src) { Toast.warn('Gambar QR belum siap. Tunggu sebentar lalu coba lagi.'); return; }
    }

    var TEPI = 24;
    var lukis = function (gbr, lebar, tinggi) {
      try {
        var k = document.createElement('canvas');
        k.width = lebar + TEPI * 2;
        k.height = tinggi + TEPI * 2;
        var c = k.getContext('2d');
        c.fillStyle = '#FFFFFF';
        c.fillRect(0, 0, k.width, k.height);
        c.drawImage(gbr, TEPI, TEPI, lebar, tinggi);
        var data = k.toDataURL('image/png');
        var a = document.createElement('a');
        a.href = data;
        a.download = Qr.namaBerkas(info.agenda);
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        Toast.ok('QR Code tersimpan sebagai PNG.');
      } catch (e) {
        Toast.err('Peramban menolak mengunduh gambar QR. Gunakan tombol Salin Tautan.');
      }
    };

    if (sumber) { lukis(sumber, sumber.width, sumber.height); return; }

    var im = new Image();
    im.onload = function () { lukis(im, im.naturalWidth || 260, im.naturalHeight || 260); };
    im.onerror = function () { Toast.err('Gambar QR tidak dapat dibaca untuk diunduh.'); };
    im.src = dariImg.src;
  },

  /** Nama berkas unduhan: QR-<kegiatan>-<tanggal>.png, bersih dari karakter terlarang. */
  namaBerkas: function (a) {
    var judul = String((a && a.Kegiatan) || 'Rapat')
      .replace(/[^0-9A-Za-z \-_]/g, '').replace(/\s+/g, '-').substring(0, 48) || 'Rapat';
    var tgl = String((a && a.TanggalAgenda) || '').substring(0, 10);
    return 'QR-' + judul + (tgl ? '-' + tgl : '') + '.png';
  },

  salin: function (url) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url)
        .then(function () { Toast.ok('Tautan disalin.'); })
        .catch(function () { Toast.warn('Tidak dapat menyalin otomatis. Salin manual dari kotak tautan.'); });
    } else {
      Toast.warn('Peramban tidak mendukung salin otomatis.');
    }
  }
};

/* -------------------- 13. DOKUMEN / ARSIP -------------------- */
var Dokumen = {
  render: function () {
    var list = S.agenda.filter(function (a) { return String(a.Status) === 'Selesai' || a.LinkPDF; });
    var tb = $('tblDokumen');
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="6"><div class="empty">' + ikon('file') +
        '<div>Belum ada dokumen. Dokumen terbit otomatis saat rapat diakhiri.</div></div></td></tr>';
      return;
    }
    tb.innerHTML = list.map(function (a, i) {
      var jml = Agenda.jumlahPeserta(a.IDAgenda);
      return '<tr><td class="c">' + (i + 1) + '</td><td>' + tglIndo(a.TanggalAgenda) + '</td>' +
        '<td><b>' + esc(a.Kegiatan) + '</b></td><td>' + esc(a.Tempat) + '</td>' +
        '<td class="c">' + (jml === null ? '–' : jml) + '</td>' +
        '<td class="c"><button class="btn btn-outline btn-sm" onclick="Dokumen.pratinjau(\'' + esc(a.id) + '\')">' +
          ikon('eye') + ' Lihat PDF</button></td></tr>';
    }).join('');
  },

  pratinjau: function (id) {
    var a = S.agenda.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    Api.call('pratinjauPdf', [S.token, a.IDAgenda]).then(function (d) {
      Modal.pratinjauBerkas('Resume Rapat — ' + a.Kegiatan, d.preview, d.unduh);
    });
  }
};

/* -------------------- 14. LAPORAN -------------------- */
var Laporan = {
  pintasan: function (jenis) {
    var d = new Date(), y = d.getFullYear(), m = d.getMonth();
    var dari, sampai;
    if (jenis === 'bulan') {
      dari = new Date(y, m, 1); sampai = new Date(y, m + 1, 0);
    } else if (jenis === 'triwulan') {
      var q = Math.floor(m / 3) * 3;
      dari = new Date(y, q, 1); sampai = new Date(y, q + 3, 0);
    } else {
      dari = new Date(y, 0, 1); sampai = new Date(y, 11, 31);
    }
    var f = function (x) {
      return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2);
    };
    $('lapDari').value = f(dari);
    $('lapSampai').value = f(sampai);
  },

  rentang: function () {
    var dari = $('lapDari').value, sampai = $('lapSampai').value;
    if (!dari || !sampai) { Toast.warn('Pilih rentang tanggal terlebih dahulu.'); return null; }
    if (dari > sampai) { Toast.warn('Tanggal awal tidak boleh melewati tanggal akhir.'); return null; }
    return { dari: dari, sampai: sampai };
  },

  tampilkan: function () {
    var r = this.rentang();
    if (!r) return;
    Api.call('getLaporan', [S.token, r.dari, r.sampai]).then(function (d) {
      $('lapHasil').classList.remove('hidden');
      $('lapRingkas').textContent = d.ringkasan.totalRapat + ' rapat • ' +
        d.ringkasan.totalPeserta + ' kehadiran • ' + d.ringkasan.selesai + ' selesai';
      var tb = $('tblLaporan');
      if (!d.rekap.length) {
        tb.innerHTML = '<tr><td colspan="6"><div class="empty">' + ikon('inbox') +
          '<div>Tidak ada rapat pada rentang tanggal ini.</div></div></td></tr>';
        return;
      }
      tb.innerHTML = d.rekap.map(function (r2, i) {
        return '<tr><td class="c">' + (i + 1) + '</td><td>' + tglIndo(r2.Tanggal) + '</td>' +
          '<td><b>' + esc(r2.Kegiatan) + '</b></td><td>' + esc(r2.Tempat) + '</td>' +
          '<td class="c">' + badgeStatus(r2.Status) + '</td><td class="c">' + r2.JumlahPeserta + '</td></tr>';
      }).join('');
    });
  },

  excel: function () {
    var r = this.rentang();
    if (!r) return;
    Api.call('exportLaporanExcel', [S.token, r.dari, r.sampai]).then(function (d) {
      if (unduhBase64(d.base64, d.nama, MIME_XLSX)) Toast.ok('Berkas Excel diunduh.');
      else Toast.err('Peramban memblokir unduhan. Coba lagi lewat tombol Cetak PDF.');
    });
  },

  pdf: function () {
    var r = this.rentang();
    if (!r) return;
    Api.call('exportLaporanPdf', [S.token, r.dari, r.sampai]).then(function (d) {
      Modal.pratinjauBerkas('Laporan Rekap Rapat', d.preview, d.unduh);
    });
  }
};

/* -------------------- 15. MASTER PEGAWAI -------------------- */
var Pegawai = {
  render: function (kata) {
    kata = String(kata || '').toLowerCase();
    var list = S.pegawai.filter(function (p) {
      if (!kata) return true;
      return (String(p.Nama) + ' ' + String(p.NIK) + ' ' + String(p.NIP) + ' ' + String(p.Instansi))
        .toLowerCase().indexOf(kata) > -1;
    });
    var tb = $('tblPegawai');
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="8"><div class="empty">' + ikon('users') +
        '<div>Belum ada data pegawai yang cocok.</div></div></td></tr>';
      return;
    }
    tb.innerHTML = list.map(function (p, i) {
      var aktif = String(p.Aktif).toLowerCase() !== 'false';
      var nik = String(p.NIK || '').replace(/^'/, '');
      var nip = String(p.NIP || '').replace(/^'/, '');
      var nomor = (nik ? 'NIK ' + esc(nik) : '') +
                  (nip ? '<small>NIP ' + esc(nip) + '</small>' : '');
      return '<tr><td class="c">' + (i + 1) + '</td>' +
        '<td class="nomor-id">' + (nomor || '–') + '</td>' +
        '<td><b>' + esc(p.Nama) + (p.Gelar ? ', ' + esc(p.Gelar) : '') + '</b>' +
        (p.Jabatan ? '<br><span class="card-sub">' + esc(p.Jabatan) + '</span>' : '') + '</td>' +
        '<td>' + esc(p.Instansi) + '</td>' +
        '<td>' + esc(String(p.NoTelp).replace(/^'/, '')) + '</td>' +
        '<td class="c">' + esc(p.JenisKelamin) + '</td>' +
        '<td class="c"><span class="badge badge-' + (aktif ? 'aktif' : 'nonaktif') + '">' + (aktif ? 'Aktif' : 'Nonaktif') + '</span></td>' +
        '<td class="c">' +
          '<button class="row-btn" aria-label="Ubah data pegawai" onclick="Pegawai.form(\'' + esc(p.id) + '\')">' + ikon('edit') + '</button> ' +
          '<button class="row-btn danger" aria-label="Hapus pegawai" onclick="Pegawai.hapus(\'' + esc(p.id) + '\')">' + ikon('trash') + '</button>' +
        '</td></tr>';
    }).join('');
  },

  form: function (id) {
    var p = id ? S.pegawai.filter(function (x) { return x.id === id; })[0] : {};
    p = p || {};
    var nik = String(p.NIK || '').replace(/^'/, '');
    var nip = String(p.NIP || '').replace(/^'/, '');
    var telp = String(p.NoTelp || '').replace(/^'/, '');

    Modal.buka({
      judul: id ? 'Ubah Data Pegawai' : 'Tambah Pegawai',
      isi: '<div class="form-grid">' +
        '<div class="field"><label for="pgNik">NIK (16 digit)</label>' +
          '<input type="text" id="pgNik" inputmode="numeric" maxlength="16" value="' + esc(nik) + '"></div>' +
        '<div class="field"><label for="pgNip">NIP (18 digit)</label>' +
          '<input type="text" id="pgNip" inputmode="numeric" maxlength="18" value="' + esc(nip) + '"></div>' +
        '<div class="field full"><span class="hint">Isi salah satu atau keduanya. Peserta dapat absen memakai nomor mana pun yang terdaftar di sini.</span></div>' +
        '<div class="field"><label for="pgNama">Nama Lengkap</label><input type="text" id="pgNama" value="' + esc(p.Nama || '') + '"></div>' +
        '<div class="field"><label for="pgGelar">Gelar</label><input type="text" id="pgGelar" value="' + esc(p.Gelar || '') + '" placeholder="S.Kom."></div>' +
        '<div class="field full"><label for="pgInstansi">Instansi / Unit Kerja</label>' +
          Pegawai.pilihanInstansi(p.Instansi || '') + '</div>' +
        '<div class="field"><label for="pgJabatan">Jabatan</label><input type="text" id="pgJabatan" value="' + esc(p.Jabatan || '') + '"></div>' +
        '<div class="field"><label for="pgTelp">Nomor Telepon</label><input type="text" id="pgTelp" inputmode="numeric" value="' + esc(telp) + '"></div>' +
        '<div class="field"><label for="pgJk">Jenis Kelamin</label><select id="pgJk">' +
          '<option value="L"' + (p.JenisKelamin === 'P' ? '' : ' selected') + '>Laki-laki</option>' +
          '<option value="P"' + (p.JenisKelamin === 'P' ? ' selected' : '') + '>Perempuan</option></select></div>' +
        '<div class="field"><label for="pgEmail">Email</label><input type="email" id="pgEmail" value="' + esc(p.Email || '') + '"></div>' +
        '<div class="field"><label for="pgAktif">Status</label><select id="pgAktif">' +
          '<option value="true"' + (String(p.Aktif).toLowerCase() === 'false' ? '' : ' selected') + '>Aktif</option>' +
          '<option value="false"' + (String(p.Aktif).toLowerCase() === 'false' ? ' selected' : '') + '>Nonaktif</option></select></div>' +
        '</div>',
      kaki: '<button class="btn btn-soft" onclick="Modal.tutup()">Batal</button>' +
            '<button class="btn btn-primary" onclick="Pegawai.simpan(\'' + esc(id || '') + '\')">Simpan</button>'
    });
  },

  /**
   * Dropdown instansi memakai daftar yang sama persis dengan yang dipilih
   * peserta di halaman absensi, yaitu master instansi yang dikelola Admin.
   */
  pilihanInstansi: function (terpilih) {
    var daftar = S.instansi || [];
    if (!daftar.length) {
      return '<input type="text" id="pgInstansi" value="' + esc(terpilih) + '" placeholder="Nama instansi">' +
             '<span class="hint">Daftar instansi masih kosong. Isi di Pengaturan → Halaman Kehadiran.</span>';
    }
    var adaDiDaftar = daftar.filter(function (r) {
      return String(r.NamaInstansi).toLowerCase() === String(terpilih).toLowerCase();
    }).length > 0;

    return '<select id="pgInstansi"><option value="">— Pilih instansi —</option>' +
      daftar.map(function (r) {
        var pilih = String(r.NamaInstansi).toLowerCase() === String(terpilih).toLowerCase();
        return '<option value="' + esc(r.NamaInstansi) + '"' + (pilih ? ' selected' : '') + '>' +
          esc(r.NamaInstansi) + (r.Singkatan ? ' (' + esc(r.Singkatan) + ')' : '') + '</option>';
      }).join('') +
      (terpilih && !adaDiDaftar
        ? '<option value="' + esc(terpilih) + '" selected>' + esc(terpilih) + ' (belum terdaftar)</option>'
        : '') +
      '</select>';
  },

  simpan: function (id) {
    var d = {
      id: id || '', NIK: $('pgNik').value, NIP: $('pgNip').value,
      Nama: $('pgNama').value, Gelar: $('pgGelar').value,
      Instansi: $('pgInstansi').value, Jabatan: $('pgJabatan').value, NoTelp: $('pgTelp').value,
      JenisKelamin: $('pgJk').value, Email: $('pgEmail').value, Aktif: $('pgAktif').value === 'true'
    };
    var nikBersih = String(d.NIK).replace(/\D/g, '');
    var nipBersih = String(d.NIP).replace(/\D/g, '');
    if (!nikBersih && !nipBersih) { Toast.warn('Isi NIK (16 digit) atau NIP (18 digit), minimal salah satu.'); return; }
    if (nikBersih && nikBersih.length !== 16) { Toast.warn('NIK harus 16 digit angka.'); return; }
    if (nipBersih && nipBersih.length !== 18) { Toast.warn('NIP harus 18 digit angka.'); return; }
    if (!d.Nama.trim()) { Toast.warn('Nama wajib diisi.'); return; }
    if (!String(d.Instansi).trim()) { Toast.warn('Pilih instansi.'); return; }

    Api.call('simpanPegawai', [S.token, d]).then(function (list) {
      S.pegawai = list;
      Modal.tutup();
      Pegawai.render($('cariPegawai').value);
      Toast.ok('Data pegawai tersimpan.');
      App.muatBootstrap(true);
    });
  },

  hapus: function (id) {
    var p = S.pegawai.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    Modal.konfirmasi('Hapus Pegawai', 'Hapus data pegawai ' + p.Nama + '?', function () {
      Api.call('hapusPegawai', [S.token, id]).then(function (list) {
        S.pegawai = list;
        Pegawai.render($('cariPegawai').value);
        Toast.ok('Pegawai dihapus.');
      });
    });
  },

  formImpor: function () {
    Modal.buka({
      judul: 'Impor Data Pegawai dari Spreadsheet',
      ukuran: 'lg',
      isi:
        '<p class="card-sub" style="margin:0 0 18px">Unggah berkas Excel (.xlsx) atau CSV untuk ' +
          'menambahkan atau memperbarui data pegawai secara massal.</p>' +

        '<div class="langkah">Langkah 1 — Unduh Templat</div>' +
        '<div class="kotak-templat">' +
          '<div class="ikon">' + ikon('sheet') + '</div>' +
          '<p>Pastikan format kolom sesuai templat resmi (NIK, Nama, Gelar, Instansi, ' +
            'Jabatan, NoTelp, JenisKelamin, Email).</p>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btnTemplat" onclick="Pegawai.unduhTemplat()">' +
            ikon('download') + ' Unduh Templat (.xlsx)</button>' +
        '</div>' +

        '<div class="langkah">Langkah 2 — Unggah Berkas</div>' +
        '<div class="zona-unggah" id="zonaImpor" tabindex="0" role="button"' +
             ' aria-label="Pilih berkas untuk diimpor">' +
          '<div class="ikon">' + ikon('cloud-up') + '</div>' +
          '<div class="utama">Seret &amp; lepas berkas di sini, atau klik untuk memilih berkas</div>' +
          '<div class="sub">Format yang didukung: .xlsx, .xls, .csv (Maks. 5 MB)</div>' +
          '<div class="terpilih hidden" id="imporTerpilih"></div>' +
        '</div>' +
        '<input type="file" id="imporBerkas" class="sr-only" accept=".csv,.xlsx,.xls,text/csv">' +

        '<div class="langkah">Jika ditemukan NIK yang sudah ada:</div>' +
        '<div class="pilih-kartu">' +
          '<label class="kartu-radio"><input type="radio" name="imporMode" value="lewati" checked>' +
            '<span>Lewati data yang sudah ada</span></label>' +
          '<label class="kartu-radio"><input type="radio" name="imporMode" value="perbarui">' +
            '<span>Perbarui data yang sudah ada</span></label>' +
        '</div>' +

        '<details class="impor-tempel">' +
          '<summary>Atau tempel data CSV langsung</summary>' +
          '<textarea id="csvTeks" rows="5" placeholder="NIK,NIP,Nama,Gelar,Instansi,Jabatan,NoTelp,JenisKelamin,Email"></textarea>' +
        '</details>',

      kaki: '<button class="btn btn-soft" onclick="Modal.tutup()">Batal</button>' +
            '<button class="btn btn-primary" id="btnMulaiImpor" onclick="Pegawai.impor()">' +
              ikon('upload') + ' Mulai Impor</button>'
    });

    this._berkas = null;
    this.pasangZonaImpor();
  },

  /** Berkas yang dipilih pengguna, menunggu tombol "Mulai Impor" ditekan. */
  _berkas: null,

  pasangZonaImpor: function () {
    var zona = $('zonaImpor');
    var input = $('imporBerkas');
    if (!zona || !input) return;

    var buka = function () { input.click(); };
    zona.addEventListener('click', buka);
    zona.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); buka(); }
    });

    ['dragenter', 'dragover'].forEach(function (ev) {
      zona.addEventListener(ev, function (e) {
        e.preventDefault(); e.stopPropagation();
        zona.classList.add('seret');
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      zona.addEventListener(ev, function (e) {
        e.preventDefault(); e.stopPropagation();
        zona.classList.remove('seret');
      });
    });
    zona.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) Pegawai.pilihBerkas(f);
    });

    input.addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) Pegawai.pilihBerkas(f);
    });
  },

  pilihBerkas: function (f) {
    var nama = String(f.name || '');
    if (!/\.(csv|xlsx|xls)$/i.test(nama)) {
      Toast.warn('Format tidak didukung. Gunakan berkas .xlsx, .xls, atau .csv.');
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      Toast.warn('Ukuran berkas melebihi 5 MB.');
      return;
    }
    this._berkas = f;
    var kb = f.size < 1024 * 1024
      ? Math.max(1, Math.round(f.size / 1024)) + ' KB'
      : (f.size / 1048576).toFixed(1) + ' MB';
    var box = $('imporTerpilih');
    if (box) {
      box.innerHTML = ikon('check') + ' <b>' + esc(nama) + '</b> <span>(' + kb + ')</span>';
      box.classList.remove('hidden');
    }
    var teks = $('csvTeks');
    if (teks) teks.value = '';     // berkas menang atas data tempelan
  },

  unduhTemplat: function () {
    var btn = $('btnTemplat');
    if (btn) btn.disabled = true;
    Api.call('templatPegawai', [S.token])
      .then(function (d) {
        if (unduhBase64(d.base64, d.nama, MIME_XLSX)) Toast.ok('Templat diunduh.');
        else Toast.err('Peramban memblokir unduhan templat.');
      })
      .catch(function () {})
      .then(function () { if (btn) btn.disabled = false; });
  },

  mode: function () {
    var r = document.querySelector('input[name="imporMode"]:checked');
    return r ? r.value : 'lewati';
  },

  impor: function () {
    var f = this._berkas;
    var teks = $('csvTeks') ? $('csvTeks').value.trim() : '';
    if (!f && !teks) { Toast.warn('Pilih berkas terlebih dahulu, atau tempel data CSV.'); return; }

    var btn = $('btnMulaiImpor');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="mini-spin"></span> Mengimpor...'; }

    var selesai = function (d) {
      S.pegawai = d.pegawai;
      Modal.tutup();
      Pegawai.render();
      Toast.ok(d.ditambah + ' ditambahkan, ' + (d.diperbarui || 0) + ' diperbarui, ' +
               d.dilewati + ' dilewati.');
    };
    var gagal = function () {
      if (btn) { btn.disabled = false; btn.innerHTML = ikon('upload') + ' Mulai Impor'; }
    };

    if (!f) {
      Api.call('imporPegawai', [S.token, teks, this.mode()]).then(selesai).catch(gagal);
      return;
    }

    var mode = this.mode();
    var baca = new FileReader();

    if (/\.csv$/i.test(f.name)) {
      baca.onload = function () {
        Api.call('imporPegawai', [S.token, String(baca.result || '').trim(), mode])
          .then(selesai).catch(gagal);
      };
      baca.onerror = function () { Toast.err('Berkas tidak dapat dibaca.'); gagal(); };
      baca.readAsText(f);
      return;
    }

    // Excel dikirim apa adanya; konversi dikerjakan di sisi server lewat Drive.
    baca.onload = function () {
      var hasil = String(baca.result || '');
      var base64 = hasil.substring(hasil.indexOf(',') + 1);
      Api.call('imporPegawaiBerkas', [S.token, base64, f.name, mode])
        .then(selesai).catch(gagal);
    };
    baca.onerror = function () { Toast.err('Berkas tidak dapat dibaca.'); gagal(); };
    baca.readAsDataURL(f);
  }
};

/* -------------------- 16. PENGATURAN -------------------- */
var Setting = {
  jenisAset: 'logo',

  tab: function (nama, btn) {
    ['identitas', 'kehadiran', 'akun', 'notifikasi', 'log', 'migrasi'].forEach(function (t) {
      $('set-' + t).classList.toggle('hidden', t !== nama);
    });
    document.querySelectorAll('#page-pengaturan .tab').forEach(function (t) { t.classList.remove('on'); });
    if (btn) btn.classList.add('on');
    if (nama === 'log') this.muatLog();
    if (nama === 'kehadiran') this.renderInstansi();
    if (nama === 'notifikasi') Notif.muat();
  },

  render: function () {
    var c = S.config || {};
    $('cfgFrontendUrl').value = c.FRONTEND_URL || '';
    $('cfgNamaPemda').value = c.NAMA_PEMDA || '';
    $('cfgNamaInstansi').value = c.NAMA_INSTANSI || '';
    $('cfgAlamat').value = c.ALAMAT_INSTANSI || '';
    $('cfgWarnaPrimer').value = c.WARNA_PRIMER || '#2E6B84';
    $('cfgWarnaPrimerTxt').value = (c.WARNA_PRIMER || '#2E6B84').toUpperCase();
    $('cfgWarnaSidebar').value = c.WARNA_SIDEBAR || '#255267';
    $('cfgWarnaSidebarTxt').value = (c.WARNA_SIDEBAR || '#255267').toUpperCase();
    this.pilihTema(c.TEMA_DEFAULT || 'light', true);

    if (c.LOGO_URL) { $('prevLogo').src = c.LOGO_URL; $('prevLogo').style.display = 'block'; }
    if (c.THUMB_URL) { $('prevThumb').src = c.THUMB_URL; $('prevThumb').style.display = 'block'; }

    // Halaman kehadiran
    $('cfgAbsenJudul').value = c.ABSEN_JUDUL || 'KEHADIRAN RAPAT';
    $('cfgAbsenSub').value = c.ABSEN_SUBJUDUL || '';
    $('cfgAbsenSukses').value = c.ABSEN_SUKSES || '';
    $('cfgLabelDalam').value = c.ABSEN_LABEL_DALAM || 'Instansi Dalam';
    $('cfgLabelLuar').value = c.ABSEN_LABEL_LUAR || 'Instansi Luar';
    this.setCentang('cfgWajibTelp', String(c.ABSEN_WAJIB_TELP).toLowerCase() === 'true');
    this.setCentang('cfgTampilJk', String(c.ABSEN_TAMPIL_JK).toLowerCase() !== 'false');
    this.setCentang('cfgInstansiBebas', String(c.ABSEN_IZIN_INSTANSI_BARU).toLowerCase() === 'true');

    Kop.muat();
    Kop.perbarui();

    this.renderInstansi();
    this.renderUser();
    this.renderLog(S.log || []);
  },

  tandai: function (inp) { inp.closest('.choice').classList.toggle('on', inp.checked); },

  setCentang: function (id, nilai) {
    var el = $(id);
    if (!el) return;
    el.checked = !!nilai;
    this.tandai(el);
  },

  simpanAbsen: function () {
    var d = {
      ABSEN_JUDUL: $('cfgAbsenJudul').value.trim() || 'KEHADIRAN RAPAT',
      ABSEN_SUBJUDUL: $('cfgAbsenSub').value.trim(),
      ABSEN_SUKSES: $('cfgAbsenSukses').value.trim(),
      ABSEN_LABEL_DALAM: $('cfgLabelDalam').value.trim() || 'Instansi Dalam',
      ABSEN_LABEL_LUAR: $('cfgLabelLuar').value.trim() || 'Instansi Luar',
      ABSEN_WAJIB_TELP: $('cfgWajibTelp').checked ? 'true' : 'false',
      ABSEN_TAMPIL_JK: $('cfgTampilJk').checked ? 'true' : 'false',
      ABSEN_IZIN_INSTANSI_BARU: $('cfgInstansiBebas').checked ? 'true' : 'false'
    };
    Api.call('simpanPengaturan', [S.token, d]).then(function (cfg) {
      S.config = cfg;
      Toast.ok('Pengaturan halaman kehadiran tersimpan.');
      App.muatBootstrap(true);
    });
  },

  /* ---- Master instansi ---- */
  renderInstansi: function () {
    var tb = $('tblInstansi');
    if (!tb) return;
    var list = (S.instansi || []).slice().sort(function (a, b) {
      return (Number(a.Urutan || 999) - Number(b.Urutan || 999)) ||
             String(a.NamaInstansi).localeCompare(String(b.NamaInstansi));
    });
    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="5"><div class="empty">' + ikon('building') +
        '<div>Belum ada instansi. Tambahkan atau tarik dari master pegawai.</div></div></td></tr>';
      return;
    }
    tb.innerHTML = list.map(function (r) {
      var aktif = String(r.Aktif).toLowerCase() !== 'false';
      return '<tr><td class="c">' + esc(r.Urutan || '-') + '</td>' +
        '<td><b>' + esc(r.NamaInstansi) + '</b></td>' +
        '<td>' + esc(r.Singkatan || '-') + '</td>' +
        '<td class="c"><span class="badge badge-' + (aktif ? 'aktif' : 'nonaktif') + '">' +
          (aktif ? 'Aktif' : 'Nonaktif') + '</span></td>' +
        '<td class="c">' +
          '<button class="row-btn" aria-label="Ubah instansi" onclick="Setting.formInstansi(\'' + esc(r.id) + '\')">' + ikon('edit') + '</button> ' +
          '<button class="row-btn danger" aria-label="Hapus instansi" onclick="Setting.hapusInstansi(\'' + esc(r.id) + '\')">' + ikon('trash') + '</button>' +
        '</td></tr>';
    }).join('');
  },

  formInstansi: function (id) {
    var r = id ? (S.instansi || []).filter(function (x) { return x.id === id; })[0] : {};
    r = r || {};
    Modal.buka({
      judul: id ? 'Ubah Instansi' : 'Tambah Instansi',
      isi: '<div class="form-grid">' +
        '<div class="field full"><label for="inNama">Nama Instansi</label>' +
          '<input type="text" id="inNama" value="' + esc(r.NamaInstansi || '') + '" placeholder="Dinas Komunikasi dan Informatika"></div>' +
        '<div class="field"><label for="inSingkat">Singkatan</label>' +
          '<input type="text" id="inSingkat" value="' + esc(r.Singkatan || '') + '" placeholder="Diskominfo"></div>' +
        '<div class="field"><label for="inUrutan">Urutan Tampil</label>' +
          '<input type="number" id="inUrutan" min="1" value="' + esc(r.Urutan || ((S.instansi || []).length + 1)) + '"></div>' +
        '<div class="field full"><label for="inAktif">Status</label><select id="inAktif">' +
          '<option value="true"' + (String(r.Aktif).toLowerCase() === 'false' ? '' : ' selected') + '>Aktif (tampil di dropdown)</option>' +
          '<option value="false"' + (String(r.Aktif).toLowerCase() === 'false' ? ' selected' : '') + '>Nonaktif</option></select></div>' +
        '</div>',
      kaki: '<button class="btn btn-soft" onclick="Modal.tutup()">Batal</button>' +
            '<button class="btn btn-primary" onclick="Setting.simpanInstansi(\'' + esc(id || '') + '\')">Simpan</button>'
    });
  },

  simpanInstansi: function (id) {
    var d = {
      id: id || '', NamaInstansi: $('inNama').value.trim(), Singkatan: $('inSingkat').value.trim(),
      Urutan: $('inUrutan').value, Aktif: $('inAktif').value === 'true'
    };
    if (!d.NamaInstansi) { Toast.warn('Nama instansi wajib diisi.'); return; }
    Api.call('simpanInstansi', [S.token, d]).then(function (list) {
      S.instansi = list;
      Modal.tutup();
      Setting.renderInstansi();
      Toast.ok('Data instansi tersimpan.');
    });
  },

  hapusInstansi: function (id) {
    var r = (S.instansi || []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    Modal.konfirmasi('Hapus Instansi',
      'Hapus "' + r.NamaInstansi + '" dari daftar pilihan? Data kehadiran yang sudah tersimpan tidak terpengaruh.',
      function () {
        Api.call('hapusInstansi', [S.token, id]).then(function (list) {
          S.instansi = list;
          Setting.renderInstansi();
          Toast.ok('Instansi dihapus.');
        });
      });
  },

  tarikInstansi: function () {
    Api.call('tarikInstansiDariPegawai', [S.token]).then(function (list) {
      S.instansi = list;
      Setting.renderInstansi();
      Toast.ok('Daftar instansi diperbarui dari master pegawai.');
    });
  },

  pilihTema: function (nilai, diam) {
    document.querySelectorAll('#segTema button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tema === nilai);
    });
    if (!diam) {
      LS.set(LS.TEMA, nilai);
      Tema.terapkanAwal();
    }
  },

  simpan: function () {
    var temaAktif = document.querySelector('#segTema button.on');
    var d = {
      FRONTEND_URL: $('cfgFrontendUrl').value.trim().replace(/\/+$/, ''),
      NAMA_PEMDA: $('cfgNamaPemda').value.trim(),
      NAMA_INSTANSI: $('cfgNamaInstansi').value.trim(),
      ALAMAT_INSTANSI: $('cfgAlamat').value.trim(),
      WARNA_PRIMER: $('cfgWarnaPrimer').value,
      WARNA_SIDEBAR: $('cfgWarnaSidebar').value,
      TEMA_DEFAULT: temaAktif ? temaAktif.dataset.tema : 'light'
    };
    var kop = Kop.nilai();
    for (var k in kop) d[k] = kop[k];
    Api.call('simpanPengaturan', [S.token, d]).then(function (cfg) {
      S.config = cfg;
      Tema.terapkanWarna(cfg.WARNA_PRIMER, cfg.WARNA_SIDEBAR);
      Toast.ok('Pengaturan tersimpan.');
      App.muatBootstrap(true);
    });
  },

  reset: function () {
    Modal.konfirmasi('Reset Tampilan', 'Kembalikan warna dan mode tampilan ke setelan bawaan?', function () {
      $('cfgWarnaPrimer').value = '#2E6B84';
      $('cfgWarnaPrimerTxt').value = '#2E6B84';
      $('cfgWarnaSidebar').value = '#255267';
      $('cfgWarnaSidebarTxt').value = '#255267';
      Setting.pilihTema('light');
      Tema.terapkanWarna('#2E6B84', '#255267');
      Toast.info('Setelan dikembalikan. Tekan Simpan Pengaturan untuk menyimpannya.');
    }, 'Reset', false);
  },

  pilihAset: function (jenis) {
    this.jenisAset = jenis;
    $('fileAset').value = '';
    $('fileAset').click();
  },

  /** Dari avatar di sidebar: langsung ke pemilihan logo. */
  dariAvatar: function () {
    if (!S.user || S.user.peran !== 'Admin') return;
    App.goto('pengaturan');
    var tombol = document.querySelector('#page-pengaturan .tab');
    Setting.tab('identitas', tombol);
    setTimeout(function () { Setting.pilihAset('logo'); }, 80);
  },

  unggahAset: function (e) {
    var f = e.target.files[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { Toast.warn('Ukuran berkas maksimal 5 MB.'); return; }

    var jenis = Setting.jenisAset;
    var r = new FileReader();
    r.onload = function () {
      // SVG tidak dapat digambar ulang di kanvas tanpa kehilangan ketajaman,
      // jadi dikirim apa adanya; format lain lewat penyunting dulu.
      if (/svg/i.test(f.type)) { Setting.kirimAset(r.result, f.name, f.type); return; }

      Potong.buka({
        sumber: r.result,
        bentuk: jenis === 'thumb' ? 'kotak' : 'bulat',
        judul: jenis === 'thumb' ? 'Atur Thumbnail Aplikasi' : 'Atur Logo Instansi',
        onSimpan: function (dataUrl) {
          Setting.kirimAset(dataUrl, (f.name || 'logo').replace(/\.[^.]+$/, '') + '.png', 'image/png');
        }
      });
    };
    r.readAsDataURL(f);
  },

  kirimAset: function (dataUrl, nama, mime) {
    var jenis = Setting.jenisAset;
    Api.call('unggahAset', [S.token, jenis, dataUrl, nama, mime]).then(function (d) {
      var el = $(jenis === 'thumb' ? 'prevThumb' : 'prevLogo');
      el.src = d.url; el.style.display = 'block';
      S.config[d.key] = d.url;
      Toast.ok('Gambar berhasil disimpan.');
      App.muatBootstrap(true);
    });
  },

  hapusAset: function (jenis) {
    var nama = jenis === 'thumb' ? 'thumbnail aplikasi' : 'logo instansi';
    Modal.konfirmasi('Hapus Gambar', 'Hapus ' + nama + ' yang sedang dipakai?', function () {
      var patch = {};
      patch[jenis === 'thumb' ? 'THUMB_URL' : 'LOGO_URL'] = '';
      patch[jenis === 'thumb' ? 'THUMB_FILE_ID' : 'LOGO_FILE_ID'] = '';
      Api.call('simpanPengaturan', [S.token, patch]).then(function (cfg) {
        S.config = cfg;
        var el = $(jenis === 'thumb' ? 'prevThumb' : 'prevLogo');
        el.removeAttribute('src'); el.style.display = 'none';
        Toast.ok('Gambar dihapus.');
        App.muatBootstrap(true);
      });
    });
  },

  gantiSandi: function () {
    var lama = $('pwLama').value, baru = $('pwBaru').value;
    if (!lama || !baru) { Toast.warn('Isi kata sandi lama dan baru.'); return; }
    if (baru.length < 6) { Toast.warn('Kata sandi baru minimal 6 karakter.'); return; }
    Api.call('gantiSandi', [S.token, lama, baru]).then(function (d) {
      $('pwLama').value = ''; $('pwBaru').value = '';
      /* Mengganti sandi mencabut seluruh sesi lama — termasuk sesi ini.
         Server mengirim token pengganti agar pengguna tidak ikut terlempar. */
      if (d && d.token) {
        S.token = d.token;
        if (LS.get(LS.INGAT) === '1') LS.set(LS.TOKEN, d.token);
        else LS.setSesi(LS.TOKEN, d.token);
      }
      Toast.ok('Kata sandi berhasil diganti. Perangkat lain yang masih masuk akan diminta login ulang.');
    });
  },

  /* ---- Akun pengguna ---- */
  renderUser: function () {
    var tb = $('tblUser');
    if (!S.users || !S.users.length) { tb.innerHTML = '<tr><td colspan="5"><div class="empty">Belum ada akun.</div></td></tr>'; return; }
    tb.innerHTML = S.users.map(function (u) {
      var aktif = String(u.Aktif).toLowerCase() !== 'false';
      return '<tr><td><b>' + esc(u.NamaLengkap) + '</b></td><td>' + esc(u.Email) + '</td>' +
        '<td class="c"><span class="badge badge-' + (u.Peran === 'Admin' ? 'admin' : 'operator') + '">' + esc(u.Peran) + '</span></td>' +
        '<td class="c"><span class="badge badge-' + (aktif ? 'aktif' : 'nonaktif') + '">' + (aktif ? 'Aktif' : 'Nonaktif') + '</span></td>' +
        '<td class="c">' +
          '<button class="row-btn" aria-label="Ubah akun" onclick="Setting.formUser(\'' + esc(u.id) + '\')">' + ikon('edit') + '</button> ' +
          '<button class="row-btn danger" aria-label="Hapus akun" onclick="Setting.hapusUser(\'' + esc(u.id) + '\')">' + ikon('trash') + '</button>' +
        '</td></tr>';
    }).join('');
  },

  formUser: function (id) {
    var u = id ? S.users.filter(function (x) { return x.id === id; })[0] : {};
    u = u || {};
    Modal.buka({
      judul: id ? 'Ubah Akun Pengguna' : 'Tambah Akun Pengguna',
      isi: '<div class="form-grid">' +
        '<div class="field full"><label for="usNama">Nama Lengkap</label><input type="text" id="usNama" value="' + esc(u.NamaLengkap || '') + '"></div>' +
        '<div class="field full"><label for="usEmail">Email</label><input type="email" id="usEmail" value="' + esc(u.Email || '') + '"></div>' +
        '<div class="field"><label for="usPeran">Peran</label><select id="usPeran">' +
          '<option value="Operator"' + (u.Peran === 'Admin' ? '' : ' selected') + '>Notulis / Operator</option>' +
          '<option value="Admin"' + (u.Peran === 'Admin' ? ' selected' : '') + '>Admin</option></select></div>' +
        '<div class="field"><label for="usAktif">Status</label><select id="usAktif">' +
          '<option value="true"' + (String(u.Aktif).toLowerCase() === 'false' ? '' : ' selected') + '>Aktif</option>' +
          '<option value="false"' + (String(u.Aktif).toLowerCase() === 'false' ? ' selected' : '') + '>Nonaktif</option></select></div>' +
        '<div class="field full"><label for="usPass">Kata Sandi' + (id ? ' (kosongkan bila tidak diubah)' : '') + '</label>' +
          '<input type="password" id="usPass" autocomplete="new-password" placeholder="Minimal 6 karakter"></div>' +
        '</div>',
      kaki: '<button class="btn btn-soft" onclick="Modal.tutup()">Batal</button>' +
            '<button class="btn btn-primary" onclick="Setting.simpanUser(\'' + esc(id || '') + '\')">Simpan</button>'
    });
  },

  simpanUser: function (id) {
    var d = {
      id: id || '', NamaLengkap: $('usNama').value.trim(), Email: $('usEmail').value.trim(),
      Peran: $('usPeran').value, Aktif: $('usAktif').value === 'true', Password: $('usPass').value
    };
    if (!d.NamaLengkap) { Toast.warn('Nama lengkap wajib diisi.'); return; }
    if (!id && d.Password.length < 6) { Toast.warn('Kata sandi minimal 6 karakter.'); return; }

    Api.call('simpanUser', [S.token, d]).then(function (list) {
      S.users = list;
      Modal.tutup();
      Setting.renderUser();
      Toast.ok('Akun tersimpan.');
    });
  },

  hapusUser: function (id) {
    var u = S.users.filter(function (x) { return x.id === id; })[0];
    if (!u) return;
    Modal.konfirmasi('Hapus Akun', 'Hapus akun ' + u.NamaLengkap + ' (' + u.Email + ')?', function () {
      Api.call('hapusUser', [S.token, id]).then(function (list) {
        S.users = list;
        Setting.renderUser();
        Toast.ok('Akun dihapus.');
      });
    });
  },

  /* ---- Log aktivitas ---- */
  muatLog: function () {
    Api.call('getLog', [S.token, 150], { diam: true })
      .then(function (rows) { S.log = rows; Setting.renderLog(rows); })
      .catch(function () {});
  },

  renderLog: function (rows) {
    var tb = $('tblLog');
    if (!rows || !rows.length) { tb.innerHTML = '<tr><td colspan="5"><div class="empty">Belum ada aktivitas tercatat.</div></td></tr>'; return; }
    tb.innerHTML = rows.map(function (l) {
      return '<tr><td>' + waktuIndo(l.Waktu) + '</td><td>' + esc(l.Pengguna) + '</td>' +
        '<td>' + esc(l.Aksi) + '</td><td>' + esc(l.IDAgenda || '–') + '</td>' +
        '<td>' + esc(String(l.Keterangan).substring(0, 160)) + '</td></tr>';
    }).join('');
  },

  /* ---- Migrasi database ---- */
  migrasi: function (dryRun) {
    var id = $('migId').value.trim();
    if (!id) { Toast.warn('Masukkan ID atau URL spreadsheet lama.'); return; }

    var jalan = function () {
      Api.call('migrasiData', [S.token, id, !!dryRun]).then(function (h) {
        var baris = function (nama, r) {
          return '<tr><td><b>' + nama + '</b></td><td class="c">' + r.ditambah + '</td>' +
            '<td class="c">' + r.diperbarui + '</td><td class="c">' + r.dilewati + '</td></tr>';
        };
        $('migHasil').innerHTML =
          '<div class="card" style="margin:0;background:var(--surface-sunken)">' +
          '<h3 class="card-title" style="margin-bottom:12px">' +
          (dryRun ? 'Hasil Pemindaian (belum ada data ditulis)' : 'Migrasi Selesai') + '</h3>' +
          '<div class="table-scroll"><table class="data" style="min-width:420px"><thead><tr>' +
          '<th>Tabel</th><th class="c">Ditambah</th><th class="c">Diperbarui</th><th class="c">Dilewati</th>' +
          '</tr></thead><tbody>' +
          baris('Master Pegawai', h.pegawai) + baris('Agenda', h.agenda) + baris('Kehadiran', h.kehadiran) +
          '</tbody></table></div></div>';

        Toast.ok(dryRun ? 'Pemindaian selesai. Spreadsheet lama tidak disentuh.' : 'Migrasi berhasil.');
        if (!dryRun) App.muatBootstrap(true);
      });
    };

    if (dryRun) { jalan(); return; }
    Modal.konfirmasi('Jalankan Migrasi',
      'Data dari spreadsheet lama akan disalin ke aplikasi ini. Spreadsheet lama hanya dibaca dan tidak akan diubah. Lanjutkan?',
      jalan, 'Jalankan', false);
  }
};

/* -------------------- 16b. NOTIFIKASI WA & EMAIL -------------------- */
var Notif = {
  data: null,

  muat: function () {
    var self = this;
    Api.call('getNotif', [S.token], { loader: false, diam: true })
      .then(function (d) { self.data = d; self.render(); })
      .catch(function () {
        var tb = $('tblNotif');
        if (tb) tb.innerHTML = '<tr><td colspan="5"><div class="empty">' + ikon('alert') +
          '<div>Pengaturan notifikasi tidak dapat dimuat.</div></div></td></tr>';
      });
  },

  render: function () {
    var d = this.data;
    if (!d) return;

    $('notifWa').checked = !!d.waAktif;
    $('notifEmail').checked = !!d.emailAktif;
    $('notifBatch').value = String(d.batch);
    $('notifJedaMin').value = d.jedaMin;
    $('notifJedaMaks').value = d.jedaMaks;
    $('notifToken').value = '';
    $('tplUndangan').value = d.tplUndangan || '';
    $('tplResume').value = d.tplResume || '';

    $('notifTokenInfo').textContent = d.tokenAda
      ? 'Tersimpan: ' + d.tokenContoh + ' — isi hanya bila ingin menggantinya.'
      : 'Belum diisi. Ambil dari dashboard Fonnte, menu Device.';

    $('notifKuota').textContent = d.kuotaEmail >= 0
      ? 'Sisa kuota email hari ini: ' + d.kuotaEmail + ' pesan.'
      : 'Sisa kuota email tidak dapat dibaca.';

    var tr = $('notifTrigger');
    tr.textContent = d.triggerAktif ? 'Pengirim latar belakang aktif' : 'Pengirim belum aktif';
    tr.className = 'lencana-trigger' + (d.triggerAktif ? ' on' : '');

    // Matriks kejadian
    var m = d.matriks || {};
    $('tblMatriks').innerHTML = Object.keys(m).map(function (k) {
      return '<tr><td>' + esc(m[k].label || k) + '</td>' +
        '<td class="c"><label class="sakelar kecil"><input type="checkbox" data-mat="' + esc(k) + '" data-kanal="wa"' +
          (m[k].wa ? ' checked' : '') + '><span class="jalur"></span></label></td>' +
        '<td class="c"><label class="sakelar kecil"><input type="checkbox" data-mat="' + esc(k) + '" data-kanal="email"' +
          (m[k].email ? ' checked' : '') + '><span class="jalur"></span></label></td></tr>';
    }).join('');

    // Ringkasan antrean
    var a = d.antrian || {};
    $('notifAntrian').innerHTML =
      '<div class="ar-item"><b>' + (a.Antri || 0) + '</b><span>Menunggu</span></div>' +
      '<div class="ar-item"><b>' + (a.Terkirim || 0) + '</b><span>Terkirim</span></div>' +
      '<div class="ar-item' + ((a.Gagal || 0) ? ' buruk' : '') + '"><b>' + (a.Gagal || 0) + '</b><span>Gagal</span></div>';

    // Riwayat
    var tb = $('tblNotif');
    if (!d.terbaru || !d.terbaru.length) {
      tb.innerHTML = '<tr><td colspan="5"><div class="empty">' + ikon('inbox') +
        '<div>Belum ada pemberitahuan yang dikirim.</div></div></td></tr>';
    } else {
      tb.innerHTML = d.terbaru.map(function (r) {
        return '<tr><td>' + ikon(r.Kanal === 'WA' ? 'wa' : 'mail') + ' ' + esc(r.Kanal) + '</td>' +
          '<td>' + esc(r.Tujuan) + '<br><span class="card-sub">' + esc(r.Nama || '') + '</span></td>' +
          '<td>' + esc(r.Event) + '</td>' +
          '<td class="c">' + Notif.lencana(r.Status) + '</td>' +
          '<td><span class="card-sub">' + esc(r.Respon || '—') + '</span></td></tr>';
      }).join('');
    }
  },

  lencana: function (st) {
    var kelas = { Terkirim: 'badge-selesai', Antri: 'badge-draft',
                  Proses: 'badge-berlangsung', Gagal: 'badge-batal' }[st] || 'badge-draft';
    return '<span class="badge ' + kelas + '">' + esc(st) + '</span>';
  },

  lihatToken: function () {
    var inp = $('notifToken');
    var btn = $('btnLihatToken');
    var tampil = inp.type === 'password';
    inp.type = tampil ? 'text' : 'password';
    btn.setAttribute('aria-pressed', tampil ? 'true' : 'false');
    var use = btn.querySelector('use');
    if (use) use.setAttribute('href', tampil ? '#ic-eye-off' : '#ic-eye');
  },

  kumpulkanMatriks: function () {
    var out = {};
    document.querySelectorAll('#tblMatriks input[data-mat]').forEach(function (el) {
      var k = el.dataset.mat;
      out[k] = out[k] || {};
      out[k][el.dataset.kanal] = el.checked;
    });
    return out;
  },

  simpan: function () {
    var min = parseFloat($('notifJedaMin').value);
    var maks = parseFloat($('notifJedaMaks').value);
    if (isNaN(min) || isNaN(maks)) { Toast.warn('Isi jeda minimum dan maksimum.'); return; }
    if (maks < min) { Toast.warn('Jeda maksimum tidak boleh lebih kecil dari jeda minimum.'); return; }

    var waNyala = $('notifWa').checked;
    var token = $('notifToken').value.trim();
    if (waNyala && !token && !(this.data && this.data.tokenAda)) {
      Toast.warn('Isi token Fonnte terlebih dahulu sebelum menyalakan WhatsApp.');
      return;
    }

    var self = this;
    var lanjut = function () {
      return Api.call('simpanNotifPengaturan', [S.token, {
        waAktif: waNyala,
        emailAktif: $('notifEmail').checked,
        batch: $('notifBatch').value,
        jedaMin: min, jedaMaks: maks,
        matriks: self.kumpulkanMatriks(),
        tplUndangan: $('tplUndangan').value,
        tplResume: $('tplResume').value
      }]);
    };

    // Token disimpan lewat jalur rahasia terpisah, bukan bersama pengaturan biasa.
    var awal = token
      ? Api.call('simpanRahasia', [S.token, { FONNTE_TOKEN: token }])
      : Promise.resolve(null);

    awal.then(lanjut).then(function (d) {
      self.data = d;
      self.render();
      Toast.ok('Pengaturan notifikasi tersimpan.');
    }).catch(function () {});
  },

  uji: function (kanal) {
    var tujuan = (kanal === 'WA' ? $('ujiWa') : $('ujiEmail')).value.trim();
    if (!tujuan) { Toast.warn('Isi tujuan pesan percobaan.'); return; }

    var token = $('notifToken').value.trim();
    var awal = (kanal === 'WA' && token)
      ? Api.call('simpanRahasia', [S.token, { FONNTE_TOKEN: token }])
      : Promise.resolve(null);

    awal.then(function () {
      return Api.call('ujiNotif', [S.token, kanal, tujuan]);
    }).then(function () {
      Toast.ok('Pesan percobaan terkirim. Silakan periksa.');
      Notif.muat();
    }).catch(function () {});
  },

  /* ---- Undangan dari halaman resume ---- */
  formUndangan: function () {
    if (!S.agendaAktif || !$('resumeId').value) {
      Toast.warn('Simpan agenda terlebih dahulu.');
      return;
    }
    var pegawai = (S.pegawai || []).filter(function (p) {
      return String(p.Aktif).toLowerCase() !== 'false';
    });
    if (!pegawai.length) { Toast.warn('Belum ada data pegawai.'); return; }

    Modal.buka({
      ukuran: 'lg',
      judul: 'Kirim Undangan Rapat',
      isi: '<p class="card-sub" style="margin:0 0 14px">Pilih pegawai yang akan diundang. ' +
             'Pesan masuk antrean dan dikirim di latar belakang.</p>' +
           '<div class="field" style="margin-bottom:12px">' +
             '<input type="search" id="cariUndang" placeholder="Cari nama atau instansi...">' +
           '</div>' +
           '<div class="pilih-semua">' +
             '<label class="cek-kecil"><input type="checkbox" id="undangSemua" onchange="Notif.toggleSemua()">' +
               '<span>Pilih semua</span></label>' +
             '<span class="card-sub" id="undangJumlah">0 dipilih</span>' +
           '</div>' +
           '<div class="daftar-pilih" id="daftarUndang"></div>',
      kaki: '<button class="btn btn-soft" onclick="Modal.tutup()">Batal</button>' +
            '<button class="btn btn-primary" id="btnKirimUndangan" onclick="Notif.kirimUndangan()">' +
              ikon('send') + ' Kirim Undangan</button>'
    });

    this.renderPilihan(pegawai);
    $('cariUndang').addEventListener('input', debounce(function (e) {
      var q = e.target.value.toLowerCase();
      Notif.renderPilihan(pegawai.filter(function (p) {
        return (String(p.Nama) + ' ' + String(p.Instansi)).toLowerCase().indexOf(q) > -1;
      }));
    }, 250));
  },

  renderPilihan: function (daftar) {
    $('daftarUndang').innerHTML = daftar.map(function (p) {
      var optOut = String(p.OptOutNotif).toLowerCase() === 'true';
      var kontak = [];
      if (p.NoTelp) kontak.push('WA');
      if (p.Email) kontak.push('Email');

      return '<label class="baris-pilih' + (optOut ? ' menolak' : '') + '">' +
        '<input type="checkbox" value="' + esc(p.id) + '"' + (optOut ? ' disabled' : '') +
          ' onchange="Notif.hitungPilihan()">' +
        '<span class="isi"><b>' + esc(p.Nama) + '</b>' +
          '<span class="card-sub">' + esc(p.Instansi || '-') + '</span></span>' +
        '<span class="tanda">' + (optOut ? 'Menolak notifikasi'
            : (kontak.length ? kontak.join(' · ') : 'Tanpa kontak')) + '</span>' +
      '</label>';
    }).join('');
    this.hitungPilihan();
  },

  toggleSemua: function () {
    var on = $('undangSemua').checked;
    document.querySelectorAll('#daftarUndang input[type=checkbox]:not(:disabled)')
      .forEach(function (el) { el.checked = on; });
    this.hitungPilihan();
  },

  hitungPilihan: function () {
    var n = document.querySelectorAll('#daftarUndang input[type=checkbox]:checked').length;
    var lbl = $('undangJumlah');
    if (lbl) lbl.textContent = n + ' dipilih';
  },

  kirimUndangan: function () {
    var ids = [];
    document.querySelectorAll('#daftarUndang input[type=checkbox]:checked')
      .forEach(function (el) { ids.push(el.value); });
    if (!ids.length) { Toast.warn('Pilih minimal satu pegawai.'); return; }

    var btn = $('btnKirimUndangan');
    btn.disabled = true;
    btn.innerHTML = '<span class="mini-spin"></span> Mengantrekan...';

    Api.call('kirimUndangan', [S.token, S.agendaAktif.IDAgenda, ids])
      .then(function () { Modal.tutup(); })
      .catch(function () {
        btn.disabled = false;
        btn.innerHTML = ikon('send') + ' Kirim Undangan';
      });
  }
};


/* -------------------- 16b. PENYUNTING GAMBAR (geser & perbesar) -------------------- */
var Potong = {
  KELUARAN: 512,        // sisi hasil akhir dalam piksel
  img: null, skala: 1, minSkala: 1, dx: 0, dy: 0,
  kanvas: null, ctx: null, bentuk: 'bulat', onSimpan: null,

  buka: function (opsi) {
    var self = this;
    this.bentuk = opsi.bentuk || 'bulat';
    this.onSimpan = opsi.onSimpan;

    Modal.buka({
      ukuran: 'sm',
      judul: opsi.judul || 'Atur Gambar',
      tanpaFokus: true,
      isi: '<div class="potong-area" id="potongArea">' +
             '<canvas id="potongKanvas" width="600" height="600"></canvas>' +
             '<div class="potong-bingkai ' + this.bentuk + '"></div>' +
           '</div>' +
           '<div class="potong-kontrol">' +
             '<label for="potongZoom">Perbesaran</label>' +
             '<input type="range" id="potongZoom" min="100" max="300" value="100">' +
           '</div>' +
           '<p class="potong-petunjuk">Geser gambar untuk mengatur posisi, tarik penggeser untuk memperbesar.</p>',
      kaki: '<button class="btn btn-soft" onclick="Potong.pasKan()">Paskan</button>' +
            '<button class="btn btn-soft" onclick="Modal.tutup()">Batal</button>' +
            '<button class="btn btn-primary" onclick="Potong.simpan()">Simpan Gambar</button>',
      onTutup: function () { self.img = null; }
    });

    this.kanvas = $('potongKanvas');
    this.ctx = this.kanvas.getContext('2d');

    var img = new Image();
    img.onload = function () { self.img = img; self.pasKan(); self.pasangGeser(); };
    img.onerror = function () { Toast.err('Gambar tidak dapat dibaca.'); Modal.tutup(); };
    img.src = opsi.sumber;
  },

  /**
   * Skala awal = seluruh gambar muat di dalam bidang (contain), bukan menutupi
   * penuh (cover). Lambang instansi umumnya tidak persegi, dan memotongnya
   * secara bawaan justru menghilangkan bagian atas atau bawah perisai.
   * Pengguna tetap bisa memperbesar sampai 300% bila ingin memenuhi bingkai.
   */
  hitungMin: function () {
    var sisi = this.kanvas.width;
    return Math.min(sisi / this.img.width, sisi / this.img.height);
  },

  pasKan: function () {
    if (!this.img) return;
    this.minSkala = this.hitungMin();
    this.skala = this.minSkala;
    var sisi = this.kanvas.width;
    this.dx = (sisi - this.img.width * this.skala) / 2;
    this.dy = (sisi - this.img.height * this.skala) / 2;
    var z = $('potongZoom');
    if (z) z.value = 100;
    this.gambar();
  },

  batasi: function () {
    var sisi = this.kanvas.width;
    var l = this.img.width * this.skala, t = this.img.height * this.skala;
    this.dx = l <= sisi ? (sisi - l) / 2 : Math.min(0, Math.max(sisi - l, this.dx));
    this.dy = t <= sisi ? (sisi - t) / 2 : Math.min(0, Math.max(sisi - t, this.dy));
  },

  gambar: function () {
    if (!this.img) return;
    var sisi = this.kanvas.width;
    this.batasi();
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.fillRect(0, 0, sisi, sisi);
    this.ctx.drawImage(this.img, this.dx, this.dy,
      this.img.width * this.skala, this.img.height * this.skala);
  },

  pasangGeser: function () {
    var self = this, area = $('potongArea'), zoom = $('potongZoom');
    if (!area) return;
    var seret = false, x0 = 0, y0 = 0;

    var titik = function (e) {
      var p = e.touches ? e.touches[0] : e;
      return { x: p.clientX, y: p.clientY };
    };
    var rasio = function () { return self.kanvas.width / area.getBoundingClientRect().width; };

    var mulai = function (e) { seret = true; var p = titik(e); x0 = p.x; y0 = p.y; };
    var gerak = function (e) {
      if (!seret || !self.img) return;
      e.preventDefault();
      var p = titik(e), r = rasio();
      self.dx += (p.x - x0) * r;
      self.dy += (p.y - y0) * r;
      x0 = p.x; y0 = p.y;
      self.gambar();
    };
    var henti = function () { seret = false; };

    area.addEventListener('pointerdown', mulai);
    area.addEventListener('pointermove', gerak);
    window.addEventListener('pointerup', henti);
    area.addEventListener('touchstart', mulai, { passive: true });
    area.addEventListener('touchmove', gerak, { passive: false });
    window.addEventListener('touchend', henti);

    zoom.addEventListener('input', function () {
      if (!self.img) return;
      var sisi = self.kanvas.width;
      var lama = self.skala;
      self.skala = self.minSkala * (Number(zoom.value) / 100);
      // Perbesaran berpusat di tengah bidang, bukan di pojok kiri atas
      var k = self.skala / lama;
      self.dx = sisi / 2 - (sisi / 2 - self.dx) * k;
      self.dy = sisi / 2 - (sisi / 2 - self.dy) * k;
      self.gambar();
    });
  },

  simpan: function () {
    if (!this.img) { Toast.warn('Gambar belum siap.'); return; }
    var keluar = document.createElement('canvas');
    keluar.width = keluar.height = this.KELUARAN;
    var x = keluar.getContext('2d');
    x.fillStyle = '#FFFFFF';
    x.fillRect(0, 0, this.KELUARAN, this.KELUARAN);
    x.drawImage(this.kanvas, 0, 0, this.KELUARAN, this.KELUARAN);

    var hasil = keluar.toDataURL('image/png');
    var simpan = this.onSimpan;
    Modal.tutup();
    if (simpan) simpan(hasil);
  }
};

/* -------------------- 16e. TATA LETAK KOP SURAT -------------------- */
var Kop = {
  BARIS: [
    { kode: 'Pemda',  awalan: 'PEMDA',  ukuran: 12,   tebal: false, spasi: 0.2 },
    { kode: 'Nama',   awalan: 'NAMA',   ukuran: 14.5, tebal: true,  spasi: 0.2 },
    { kode: 'Alamat', awalan: 'ALAMAT', ukuran: 9,    tebal: false, spasi: 0 }
  ],
  FONT: {
    arial: "Arial, Helvetica, sans-serif",
    times: "'Times New Roman', Times, serif",
    georgia: "Georgia, 'Times New Roman', serif",
    garamond: "Garamond, 'Times New Roman', serif",
    cambria: "Cambria, Georgia, serif",
    bookman: "'Bookman Old Style', Georgia, serif",
    calibri: "Calibri, Candara, 'Segoe UI', Arial, sans-serif",
    tahoma: "Tahoma, Geneva, Verdana, sans-serif",
    verdana: "Verdana, Geneva, sans-serif",
    trebuchet: "'Trebuchet MS', Tahoma, sans-serif",
    courier: "'Courier New', Courier, monospace"
  },
  rataTerpilih: {},

  /* ---- Muat nilai tersimpan ke dalam kendali ---- */
  muat: function () {
    var c = S.config || {};
    this.BARIS.forEach(function (b) {
      var a = 'KOP_' + b.awalan + '_';
      $('kop' + b.kode + 'Font').value = c[a + 'FONT'] || 'arial';
      $('kop' + b.kode + 'Ukuran').value = c[a + 'UKURAN'] || b.ukuran;
      $('kop' + b.kode + 'Spasi').value = (c[a + 'SPASIHURUF'] === undefined || c[a + 'SPASIHURUF'] === '')
        ? b.spasi : c[a + 'SPASIHURUF'];
      Kop.setAlih('kop' + b.kode + 'Tebal', String(c[a + 'TEBAL']).toLowerCase() === 'true' ||
        (c[a + 'TEBAL'] === undefined && b.tebal));
      Kop.setAlih('kop' + b.kode + 'Miring', String(c[a + 'MIRING']).toLowerCase() === 'true');
      Kop.setAlih('kop' + b.kode + 'Kapital', String(c[a + 'KAPITAL']).toLowerCase() === 'true');
      Kop.rata(b.kode, c[a + 'RATA'] || c.KOP_RATA || 'center', true);
    });
    $('kopJarakBaris').value = c.KOP_ALAMAT_SPASI || 1.45;
    $('kopLogoTinggi').value = c.KOP_LOGO_TINGGI || 82;
    $('kopLogoPosisi').value = c.KOP_LOGO_POSISI || 'kiri';
    $('kopGaris').value = c.KOP_GARIS || 'tebal';
  },

  /* ---- Tombol alih (tebal / miring / kapital) ---- */
  alih: function (id) { this.setAlih(id, !$(id).classList.contains('on')); this.perbarui(); },
  setAlih: function (id, nyala) { var el = $(id); if (el) el.classList.toggle('on', !!nyala); },
  aktif: function (id) { var el = $(id); return !!(el && el.classList.contains('on')); },

  rata: function (kode, nilai, diam) {
    this.rataTerpilih[kode] = nilai;
    var alat = $('kop' + kode + 'Font').closest('.kop-alat');
    alat.querySelectorAll('[data-rata]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.rata === nilai);
    });
    if (!diam) this.perbarui();
  },

  /* ---- Kumpulkan seluruh nilai untuk dikirim ke server ---- */
  nilai: function () {
    var out = {};
    this.BARIS.forEach(function (b) {
      var a = 'KOP_' + b.awalan + '_';
      out[a + 'FONT'] = $('kop' + b.kode + 'Font').value;
      out[a + 'UKURAN'] = $('kop' + b.kode + 'Ukuran').value;
      out[a + 'SPASIHURUF'] = $('kop' + b.kode + 'Spasi').value;
      out[a + 'TEBAL'] = Kop.aktif('kop' + b.kode + 'Tebal') ? 'true' : 'false';
      out[a + 'MIRING'] = Kop.aktif('kop' + b.kode + 'Miring') ? 'true' : 'false';
      out[a + 'KAPITAL'] = Kop.aktif('kop' + b.kode + 'Kapital') ? 'true' : 'false';
      out[a + 'RATA'] = Kop.rataTerpilih[b.kode] || 'center';
    });
    out.KOP_ALAMAT_SPASI = $('kopJarakBaris').value;
    out.KOP_LOGO_TINGGI = $('kopLogoTinggi').value;
    out.KOP_LOGO_POSISI = $('kopLogoPosisi').value;
    out.KOP_GARIS = $('kopGaris').value;
    return out;
  },

  /**
   * Pratinjau memakai satuan pt dan tumpukan huruf yang sama dengan dokumen
   * cetak, sehingga yang terlihat di layar setara dengan hasil PDF-nya.
   */
  perbarui: function () {
    if (!$('kopPratinjau')) return;
    var v = this.nilai();

    var isi = {
      Pemda: $('cfgNamaPemda').value.trim(),
      Nama: $('cfgNamaInstansi').value.trim() || 'Nama Instansi',
      Alamat: $('cfgAlamat').value.trim()
    };

    this.BARIS.forEach(function (b) {
      var a = 'KOP_' + b.awalan + '_';
      var el = $('kopPv' + b.kode);
      var teks = isi[b.kode];

      if (b.kode === 'Alamat') {
        el.innerHTML = teks
          ? teks.split(/\r?\n/).filter(function (x) { return x.trim(); }).map(esc).join('<br>')
          : '';
        el.style.lineHeight = v.KOP_ALAMAT_SPASI;
      } else {
        el.textContent = teks;
      }

      el.style.display = teks ? '' : 'none';
      el.style.fontFamily = Kop.FONT[v[a + 'FONT']] || Kop.FONT.arial;
      el.style.fontSize = v[a + 'UKURAN'] + 'pt';
      el.style.fontWeight = v[a + 'TEBAL'] === 'true' ? '700' : '400';
      el.style.fontStyle = v[a + 'MIRING'] === 'true' ? 'italic' : 'normal';
      el.style.textTransform = v[a + 'KAPITAL'] === 'true' ? 'uppercase' : 'none';
      el.style.letterSpacing = v[a + 'SPASIHURUF'] + 'px';
      el.style.textAlign = v[a + 'RATA'];
    });

    $('valAlamatSpasi').textContent = '(' + Number(v.KOP_ALAMAT_SPASI).toFixed(2) + '×)';
    $('valLogoTinggi').textContent = '(' + v.KOP_LOGO_TINGGI + ' px)';

    // Letak logo pada pratinjau mengikuti pilihan posisi
    var wadah = $('kopPratinjau'), kotak = $('kopPvLogoBox'), logo = $('kopPvLogo');
    var adaLogo = !!(S.config && S.config.LOGO_URL) && v.KOP_LOGO_POSISI !== 'tanpa';
    kotak.style.display = adaLogo ? 'flex' : 'none';
    if (adaLogo) {
      logo.src = S.config.LOGO_URL;
      logo.style.height = v.KOP_LOGO_TINGGI + 'px';
      logo.style.width = v.KOP_LOGO_TINGGI + 'px';
      logo.style.display = 'block';
    }
    wadah.style.flexDirection = v.KOP_LOGO_POSISI === 'atas' ? 'column' : 'row';
    wadah.style.alignItems = v.KOP_LOGO_POSISI === 'atas' ? 'stretch' : 'center';
    kotak.style.order = v.KOP_LOGO_POSISI === 'kanan' ? '2' : '0';

    var garis = { tebal: '<div class="garis-tebal"></div>',
                  ganda: '<div class="garis-tebal"></div><div class="garis-tipis"></div>',
                  tipis: '<div class="garis-tipis"></div>',
                  tanpa: '<div class="kosong"></div>' };
    $('kopPvGaris').innerHTML = garis[v.KOP_GARIS] || garis.tebal;
  },

  reset: function () {
    this.BARIS.forEach(function (b) {
      $('kop' + b.kode + 'Font').value = 'arial';
      $('kop' + b.kode + 'Ukuran').value = b.ukuran;
      $('kop' + b.kode + 'Spasi').value = b.spasi;
      Kop.setAlih('kop' + b.kode + 'Tebal', b.tebal);
      Kop.setAlih('kop' + b.kode + 'Miring', false);
      Kop.setAlih('kop' + b.kode + 'Kapital', false);
      Kop.rata(b.kode, 'center', true);
    });
    $('kopJarakBaris').value = 1.45;
    $('kopLogoTinggi').value = 82;
    $('kopLogoPosisi').value = 'kiri';
    $('kopGaris').value = 'tebal';
    this.perbarui();
    Toast.info('Tata letak kop dikembalikan ke bawaan. Tekan Simpan Pengaturan untuk menerapkannya.');
  }
};

/* -------------------- 19. JALANKAN -------------------- */
document.addEventListener('DOMContentLoaded', function () {
  try {
    App.mulai();
  } catch (e) {
    console.error(e);
    Loader.paksaTutup();
    Toast.err('Gagal memuat aplikasi: ' + e.message);
  }
});
