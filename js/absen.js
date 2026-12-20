/* ==========================================================================
   AGENDA RAPAT DIGITAL — HALAMAN ABSENSI PESERTA (publik)
   Dibuka dari QR Code: absen.html?id=AGD-...&token=...
   Memerlukan js/config.js, js/ikon.js, dan js/inti.js lebih dahulu.
   ========================================================================== */

'use strict';

/* Parameter dari tautan QR menggantikan data bootstrap dari server. */
var PARAM = (function () {
  var q = new URLSearchParams(window.location.search);
  return { id: q.get('id') || '', token: q.get('token') || '' };
})();

/* -------------------- 17. HALAMAN ABSENSI PESERTA -------------------- */
var Absen = {
  konteks: null,
  pad: null,

  mulai: function () {
    if (!PARAM.id || !PARAM.token) {
      Absen.pesan('err', 'Tautan Tidak Lengkap',
        'Buka halaman ini dengan memindai QR Code yang ditampilkan di ruang rapat.');
      return;
    }
    Api.call('getKonteksAbsensi', [PARAM.id, PARAM.token], { loader: false, diam: true })
      .then(function (d) { Absen.konteks = d; Absen.form(d); })
      .catch(function (e) { Absen.pesan('err', 'Absensi Tidak Tersedia', e.message); });
  },

  pesan: function (jenis, judul, teks) {
    $('absenCard').innerHTML =
      '<div class="state-box ' + jenis + '"><div class="ic">' + ikon(jenis === 'ok' ? 'check' : 'x-circle') + '</div>' +
      '<h2>' + esc(judul) + '</h2><p>' + esc(teks) + '</p></div>';
  },

  form: function (d) {
    var t = d.teks || {};
    var tampilJk = t.tampilJk !== false;
    var wajibTelp = !!t.wajibTelp;

    $('absenCard').innerHTML =
      '<div class="public-logo">' + (d.logoUrl ? '<img src="' + esc(d.logoUrl) + '" alt="Logo instansi">' : ikon('calendar')) + '</div>' +
      '<div class="public-title">' + esc(t.judul || 'KEHADIRAN RAPAT') + '</div>' +
      '<div class="public-sub">' + esc(t.subjudul || d.kegiatan) + '</div>' +

      '<div class="public-field"><label>Asal Instansi</label>' +
        '<div class="segment" id="segAsal">' +
          '<button type="button" class="on" data-asal="Dalam" onclick="Absen.pilihAsal(\'Dalam\')">' + esc(t.labelDalam || 'Instansi Dalam') + '</button>' +
          '<button type="button" data-asal="Luar" onclick="Absen.pilihAsal(\'Luar\')">' + esc(t.labelLuar || 'Instansi Luar') + '</button>' +
        '</div></div>' +

      '<div class="public-field"><label for="abNik">NIK / NIP</label>' +
        '<input type="text" id="abNik" inputmode="numeric" maxlength="18" placeholder="16 digit NIK atau 18 digit NIP">' +
        '<span class="hint" id="abNikHint">Isi NIK (16 digit) atau NIP (18 digit). Data diri pegawai internal terisi otomatis.</span></div>' +

      '<div class="public-field"><label for="abNama">Nama Lengkap</label>' +
        '<input type="text" id="abNama" placeholder="Nama beserta gelar"></div>' +

      '<div class="public-field" id="abInstansiWrap"></div>' +

      '<div class="public-field"><label for="abTelp">Nomor Telepon' +
        (wajibTelp ? '' : ' <span class="hint">(opsional)</span>') + '</label>' +
        '<input type="text" id="abTelp" inputmode="numeric" placeholder="Contoh: 081234567890"></div>' +

      '<div class="public-field"' + (tampilJk ? '' : ' hidden') + '><label>Jenis Kelamin</label>' +
        '<div class="choice-grid">' +
          '<label class="choice on" id="chL"><input type="radio" name="abJk" value="L" checked onchange="Absen.pilihJk()"> Laki-laki</label>' +
          '<label class="choice" id="chP"><input type="radio" name="abJk" value="P" onchange="Absen.pilihJk()"> Perempuan</label>' +
        '</div></div>' +

      '<div class="public-field"><label>Peruntukan Tanda Tangan</label>' +
        '<div class="choice-grid">' +
          '<label class="choice on"><input type="checkbox" id="abResume" checked onchange="Absen.tandaiCentang(this)"> TTD Resume Rapat</label>' +
          '<label class="choice on"><input type="checkbox" id="abDaftar" checked onchange="Absen.tandaiCentang(this)"> TTD Daftar Hadir</label>' +
        '</div></div>' +

      '<div class="public-field">' +
        '<label style="display:flex;justify-content:space-between;align-items:baseline">Tanda Tangan Digital' +
        '<span class="hint">Goreskan di dalam kotak</span></label>' +
        '<div class="sign-wrap">' +
          '<canvas id="abCanvas" class="sign-canvas"></canvas>' +
          '<button type="button" class="sign-clear" onclick="Absen.pad.bersih()" aria-label="Hapus tanda tangan">' + ikon('trash') + '</button>' +
        '</div></div>' +

      '<button class="btn btn-primary btn-block" style="min-height:50px;margin-top:8px" id="abSimpan" onclick="Absen.simpan()">Simpan Kehadiran</button>';

    this.pad = new SignaturePad($('abCanvas'));

    $('abNik').addEventListener('input', debounce(function (e) {
      var n = String(e.target.value).replace(/\D/g, '');
      if (n.length === 16 || n.length === 18) Absen.autofill(n);
    }, 450));

    this.pilihAsal('Dalam');
  },

  asal: function () {
    var b = document.querySelector('#segAsal button.on');
    return b ? b.dataset.asal : 'Dalam';
  },

  /**
   * Instansi Dalam memakai dropdown dari daftar resmi yang dikelola Admin.
   * Bila Admin mengizinkan instansi bebas, dropdown diganti isian berdaftar-saran.
   * Instansi Luar selalu isian bebas.
   */
  pilihAsal: function (nilai) {
    document.querySelectorAll('#segAsal button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.asal === nilai);
    });

    var t = (Absen.konteks && Absen.konteks.teks) || {};
    var daftar = (Absen.konteks && Absen.konteks.instansi) || [];
    var wrap = $('abInstansiWrap');
    var terpilih = Absen.nilaiInstansi();

    if (nilai === 'Luar') {
      wrap.innerHTML = '<label for="abInstansi">Nama Instansi</label>' +
        '<input type="text" id="abInstansi" placeholder="Tulis nama instansi asal Anda">';
      $('abNama').value = '';
      $('abNikHint').textContent = 'Peserta dari instansi luar mengisi seluruh data secara manual.';
    } else if (t.izinInstansiBaru) {
      wrap.innerHTML = '<label for="abInstansi">Instansi / Unit Kerja</label>' +
        '<input type="text" id="abInstansi" list="abInstansiOpsi" placeholder="Pilih atau ketik nama instansi">' +
        '<datalist id="abInstansiOpsi">' +
          daftar.map(function (r) { return '<option value="' + esc(r.nama) + '"></option>'; }).join('') +
        '</datalist>';
      $('abNikHint').textContent = 'Data diri akan terisi otomatis untuk pegawai internal.';
    } else {
      wrap.innerHTML = '<label for="abInstansi">Instansi / Unit Kerja</label>' +
        '<select id="abInstansi">' +
          '<option value="">— Pilih instansi —</option>' +
          daftar.map(function (r) {
            return '<option value="' + esc(r.nama) + '">' + esc(r.nama) +
                   (r.singkatan ? ' (' + esc(r.singkatan) + ')' : '') + '</option>';
          }).join('') +
        '</select>' +
        (daftar.length ? '' : '<span class="hint">Daftar instansi belum diisi Admin. Hubungi petugas ruang rapat.</span>');
      $('abNikHint').textContent = 'Data diri akan terisi otomatis untuk pegawai internal.';
    }

    if (terpilih && nilai !== 'Luar') Absen.setInstansi(terpilih);
  },

  nilaiInstansi: function () {
    var el = $('abInstansi');
    return el ? String(el.value || '').trim() : '';
  },

  /** Isi nilai instansi; kembalikan false bila tidak ada di daftar dropdown. */
  setInstansi: function (nama) {
    var el = $('abInstansi');
    if (!el || !nama) return false;
    if (el.tagName === 'SELECT') {
      var cocok = false;
      for (var i = 0; i < el.options.length; i++) {
        if (el.options[i].value.toLowerCase() === String(nama).toLowerCase()) {
          el.selectedIndex = i; cocok = true; break;
        }
      }
      return cocok;
    }
    el.value = nama;
    return true;
  },

  autofill: function (nomor) {
    Api.call('cariPegawaiByNomor', [PARAM.id, PARAM.token, nomor], { loader: false, diam: true })
      .then(function (d) {
        if (!d) {
          $('abNikHint').textContent = 'Nomor tidak terdaftar sebagai pegawai internal. Silakan isi data secara manual.';
          return;
        }
        $('abNama').value = d.nama || '';
        if (d.noTelp) $('abTelp').value = String(d.noTelp).replace(/^'/, '');
        if ($('chP') && d.jenisKelamin === 'P') { $('chP').querySelector('input').checked = true; }
        else if ($('chL')) { $('chL').querySelector('input').checked = true; }
        Absen.pilihJk();

        var cocok = (Absen.asal() === 'Luar') ? true : Absen.setInstansi(d.instansi);
        $('abNikHint').textContent = cocok
          ? 'Data diri ditemukan lewat ' + (d.jenis || 'nomor') + ' dan terisi otomatis.'
          : 'Data diri ditemukan. Instansi "' + d.instansi + '" belum ada di daftar — silakan pilih yang paling sesuai.';
      })
      .catch(function () {});
  },

  pilihJk: function () {
    var dipilih = document.querySelector('input[name=abJk]:checked');
    if (!dipilih || !$('chL')) return;
    $('chL').classList.toggle('on', dipilih.value === 'L');
    $('chP').classList.toggle('on', dipilih.value === 'P');
  },

  tandaiCentang: function (inp) {
    inp.closest('.choice').classList.toggle('on', inp.checked);
  },

  simpan: function () {
    var nik = String($('abNik').value).replace(/\D/g, '');
    if (nik.length !== 16 && nik.length !== 18) {
      Toast.warn('Nomor identitas harus 16 digit (NIK) atau 18 digit (NIP).');
      $('abNik').focus(); return;
    }
    if (!$('abNama').value.trim()) { Toast.warn('Nama lengkap wajib diisi.'); $('abNama').focus(); return; }
    var instansi = this.nilaiInstansi();
    var tks = (this.konteks && this.konteks.teks) || {};
    if (!instansi) {
      Toast.warn(this.asal() === 'Luar' ? 'Nama instansi wajib diisi.' : 'Pilih instansi dari daftar.');
      if ($('abInstansi')) $('abInstansi').focus();
      return;
    }
    if (tks.wajibTelp && !String($('abTelp').value).replace(/\D/g, '')) {
      Toast.warn('Nomor telepon wajib diisi.'); $('abTelp').focus(); return;
    }
    if (this.pad.kosong()) { Toast.warn('Tanda tangan wajib diisi.'); return; }
    if (!$('abResume').checked && !$('abDaftar').checked) {
      Toast.warn('Pilih minimal satu peruntukan tanda tangan.'); return;
    }

    var btn = $('abSimpan');
    btn.disabled = true;
    btn.innerHTML = '<span class="mini-spin"></span> Menyimpan...';

    Api.call('simpanKehadiran', [{
      idAgenda: PARAM.id, tokenAbsen: PARAM.token,
      asalInstansi: this.asal(), nik: nik,
      nama: $('abNama').value.trim(), instansi: instansi,
      noTelp: $('abTelp').value,
      jenisKelamin: (document.querySelector('input[name=abJk]:checked') || { value: 'L' }).value,
      tampilResume: $('abResume').checked, tampilDaftarHadir: $('abDaftar').checked,
      ttdBase64: this.pad.dataUrl()
    }], { loader: false, diam: true })
      .then(function (d) {
        var pesanSukses = ((Absen.konteks && Absen.konteks.teks) || {}).sukses ||
          'Kehadiran Anda sudah tersimpan pada daftar hadir rapat ini.';
        Absen.pesan('ok', 'Kehadiran Tercatat', 'Terima kasih, ' + d.nama + '. ' + pesanSukses);
      })
      .catch(function (e) {
        btn.disabled = false;
        btn.textContent = 'Simpan Kehadiran';
        if (String(e.message).indexOf('sudah melakukan presensi') > -1) {
          Absen.pesan('err', 'Pencatatan Kehadiran Gagal', 'Anda sudah melakukan presensi pada rapat ini.');
        } else {
          Toast.err(e.message);
        }
      });
  }
};



/* -------------------- JALANKAN -------------------- */
document.addEventListener('DOMContentLoaded', function () {
  Tema.terapkanAwal();

  // Identitas instansi dimuat lebih dulu agar judul dan logo tampil benar
  Api.call('konfigPublik', [], { loader: false, diam: true })
    .then(function (k) {
      if (!k) return;
      window.KONFIG = k;
      document.title = (k.namaInstansi || k.appName || 'Kehadiran Rapat');
      Tema.terapkanWarna(k.warnaPrimer, k.warnaSidebar);
      if (k.thumbUrl) {
        var ikon = document.querySelector('link[rel="icon"]');
        if (ikon) ikon.href = k.thumbUrl;
      }
    })
    .catch(function () {})
    .then(function () { Absen.mulai(); });
});
