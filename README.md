# Agenda Rapat Digital — Frontend

Frontend statis untuk aplikasi Agenda Rapat Digital. Backend-nya adalah Google
Apps Script yang berjalan sebagai REST API JSON (berkas `Kode.gs`, tidak ikut
di repositori ini).

## Isi

| Berkas | Keterangan |
| --- | --- |
| `index.html` | Halaman pengelola: login, dashboard, agenda, resume, laporan, pengaturan |
| `absen.html` | Halaman absensi peserta, dibuka dari QR Code |
| `css/style.css` | Seluruh gaya tampilan, termasuk mode gelap |
| `js/config.js` | **Satu-satunya berkas yang perlu Anda sunting** — isi `GAS_URL` |
| `js/ikon.js` | Pustaka ikon SVG |
| `js/inti.js` | Utilitas, lapisan API `fetch`, toast, modal, kanvas tanda tangan |
| `js/app.js` | Logika halaman pengelola |
| `js/absen.js` | Logika halaman absensi |
| `.nojekyll` | Mematikan pemrosesan Jekyll di GitHub Pages |

## Cara pakai singkat

1. Sunting `js/config.js`, tempel URL Web App Apps Script (berakhiran `/exec`).
2. Unggah seluruh berkas ini ke repositori GitHub, aktifkan GitHub Pages.
3. Buka aplikasi, masuk sebagai Admin, lalu isi **URL Frontend** di
   Pengaturan → Identitas & Tema dengan alamat GitHub Pages Anda.

Panduan lengkap ada di `PANDUAN-MIGRASI.md`.
