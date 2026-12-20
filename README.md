# Tetris Research Lab

**Analisis Performa Bot Tetris Berbasis Heuristik yang Dioptimasi Menggunakan Particle Swarm Optimization dibandingkan dengan Pemain Manusia**

Aplikasi penelitian mandiri dengan antarmuka dan grafis orisinal. Aturan mengacu pada protokol khusus tugas akhir. Satu mesin menjalankan pemain, bot acuan dan bot hasil optimasi. PSO mencari empat bobot. Kedua bot memakai pengambil keputusan yang sama.

## 1. Jalankan di komputer Anda

Gunakan Node.js 22.14 atau lebih baru. Untuk menyamakan lingkungan uji, gunakan Node.js 24 dan npm 11. Ekstrak ZIP terlebih dahulu, buka folder **tetris-research-lab** di VS Code, lalu buka terminal pada folder yang memuat `package.json`. Tidak perlu membuat proyek Vite lagi.

```bash
npm install
npm run dev
```

Buka alamat **Local** yang tercetak di terminal, biasanya [http://127.0.0.1:5173](http://127.0.0.1:5173). Biarkan terminal menyala. Jika port dipakai, gunakan alamat yang diberikan Vite. Pakai peramban modern dengan IndexedDB dan cookie aktif. Gunakan profil normal dan alamat yang sama setiap kali membuka proyek.

| Halaman | Kegunaan |
|---|---|
| `/#/play` | Bermain bebas dengan keyboard atau sentuhan, atau mengamati bot acuan. Tidak merekam hasil penelitian. |
| `/#/lab` | Pilih **Peneliti → Masuk ke lab lokal**. Ruang kerja pertama dibuat kosong. |
| `/#/join` | Masukkan token undangan untuk latihan dan lima sesi. Gunakan laptop atau komputer dengan keyboard. |

Saat menjalankan `npm run dev` atau `npm run preview`, API hanya menerima koneksi lokal dan menggunakan emulator. Anda dapat menjalankan pelatihan dan pengujian bot tanpa internet setelah seluruh dependensi terpasang. Font ikut dibundel. Jangan memublikasikan server pengembangan atau mengarahkannya melalui terowongan jaringan. Akses lokal dirancang untuk satu peneliti pada perangkat pribadi.

**Tidak perlu mengisi kredensial untuk mencoba aplikasi lokal.** API lokal memakai logika `apps-script/Code.gs` dengan tabel pengganti. File `.trl-local.json` dan `.trl-secret` dibuat saat digunakan dan harus tetap privat. Mengisi `.env` tidak mengalihkan Vite ke Google. Hasil manusia dari emulator diberi tahap `sandbox` di Dataset. Latihan dan Playground tidak membuat baris hasil. Simulasi bot lokal dapat menjadi data penelitian jika peneliti sengaja memakai ruang kerja resmi. Gunakan ruang kerja terpisah saat mencoba program.

## 2. Periksa instalasi

```bash
npm run check
npm test
npm run build
npm run preview
```

`check` memeriksa TypeScript, `test` menjalankan Vitest, dan `build` memeriksa tipe lagi sebelum menghasilkan `dist/`. Hentikan server dengan Ctrl+C. Untuk mengukur beban penuh dengan daftar seed khusus pengujian di memori, jalankan `npm run benchmark`. Perintah ini tidak menulis ke Dataset. Gunakan `npm ci` jika ingin memasang persis versi lockfile pada salinan bersih.

## 3. Uji pendahuluan dan penguncian

Gunakan satu tab peneliti aktif. Jangan menjalankan dua pekerja pada konfigurasi yang sama dari tab berbeda.

1. Di **Pengaturan**, periksa interval tindakan, gravitasi, batas sesi dan parameter PSO. Nilai pada layar baru berlaku setelah disimpan. **Simpan sebagai revisi baru** membuat identitas baru dan mengarsipkan ruang kerja lama. **Eksperimen baru** menghasilkan protokol kosong dengan daftar baru. Buka kembali arsip melalui pemilih ruang kerja.
2. Di **Daftar seed**, periksa pembagian 163 urutan. Gunakan ekspor JSON privat untuk menyimpan atau mengimpor ulang daftar. Impor memeriksa urutan ID, kelompok, rentang dan keunikan. Pembuatan atau impor daftar membuat revisi baru. Jangan membagikan daftar tersebut kepada peserta.
3. Pilih **Validasi sistem → Jalankan pemeriksaan**. Periksa semua hasil dan jalankan pula `npm test` di terminal. Perbaiki penyebab kegagalan sebelum melanjutkan.
4. Pilih **Pelatihan PSO → Pendahuluan → Mulai pelatihan**. Mode ini menjalankan 6 partikel × 4 evaluasi × 4 urutan D, total 96 simulasi. Kandidat sementara hanya digunakan dalam pilot. Grafik mencatat nilai terbaik dan rata-rata fitness per generasi.
5. Pilih **Pengujian bot → Pendahuluan → Kedua bot berpasangan → Jalankan batch**. Tunggu 60 sesi P01–P30 selesai. Bandingkan variasi, frekuensi batas, skor seri, jejak dan waktu perencanaan. Gunakan **Amati bot** untuk meninjau perintah, kolom tujuan, fitur dan evaluasi. Pengamatan visual tidak disimpan sebagai hasil batch.
6. Untuk mencoba alur peserta, buka **Peserta → Pendahuluan → Uji koneksi → Terbitkan pilot → Buat undangan**. Salin hanya token setelah pemisah di belakang kode U01. Gunakan token itu di `/#/join`. Uji penutupan tab, pengiriman ulang dan sinkronisasi pada emulator. Untuk pilot manusia sungguhan, selesaikan bagian 4–5 lebih dahulu dan gunakan lingkungan daring penelitian. Rekrut 3–5 orang di luar peserta utama. Mereka berlatih lalu mencoba P01–P05. Catat kenyamanan kontrol, waktu, kelelahan dan kendala dalam catatan pilot berkode.
7. Jika pilot menunjukkan masalah, sepakati revisi lalu ulangi pemeriksaan. Setelah pilot manusia dan bot selesai serta protokol disetujui, kembali ke **Pengaturan**, centang konfirmasi dan klik **Kunci eksperimen**. Sistem memeriksa validasi dan 60 sesi bot. Persetujuan kelayakan pilot manusia merupakan pernyataan peneliti yang harus dibuktikan dengan catatan pilot.
8. Ekspor **Cadangan JSON** sebelum dan sesudah pelatihan utama. Cadangan berisi protokol, daftar seed, checkpoint, serta sesi bot. Data manusia dan keputusan audit memerlukan ekspor terpisah. Simpan semua cadangan di luar repositori.

## 4. Siapkan Google Sheets pribadi

Lakukan dahulu pada spreadsheet khusus uji integrasi. Pisahkan spreadsheet, deployment, secret dan ruang kerja uji dari penelitian. Jangan mengirim data asli sebelum petunjuk peserta, persetujuan dan kebijakan penyimpanan selesai diperiksa.

1. Buat spreadsheet kosong di akun peneliti. Atur **General access → Restricted**. Jangan aktifkan publikasi spreadsheet ke web. Salin ID di antara `/d/` dan `/edit` pada alamat spreadsheet.
2. Dari spreadsheet, buka **Extensions → Apps Script**. Ganti isi `Code.gs` dengan seluruh berkas `apps-script/Code.gs` di proyek, lalu simpan. Gunakan runtime V8.
3. Buka **Project Settings → Script Properties**. Tambahkan `SHEET_ID` berisi ID tadi dan `GOOGLE_SCRIPT_SECRET` berupa rahasia acak minimal 32 karakter. Untuk menghasilkan satu rahasia, jalankan perintah berikut di terminal pribadi. Ulangi secara terpisah untuk rahasia sesi.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

4. Pilih fungsi `setup` lalu **Run**. Tinjau dan berikan izin pada akun yang mengelola spreadsheet. Pastikan tab **Participants**, **Human Results**, **Bot Results**, **PSO Summary**, **PSO Weights**, **Seeds**, **Configuration**, dan **Audit** terbentuk. Tab bawaan kosong boleh dibiarkan. Jangan ubah urutan kolom, mengurutkan sel secara terpisah atau menyunting kolom JSON di tabel operasional.
5. Pilih **Deploy → New deployment → Web app**, jalankan sebagai pemilik **Execute as me**. Agar Vercel dapat mengirim POST tanpa login interaktif Google, akses web app harus mengizinkan **Anyone**. Spreadsheet tetap **Restricted**. Setiap permintaan wajib membawa rahasia server yang cocok. Jika organisasi melarang akses web app tersebut, gunakan akun atau rancangan autentikasi yang disetujui kampus. Jangan membuka spreadsheet kepada publik.
6. Simpan URL deployment yang berakhir `/exec` di pengaturan server Vercel. Setiap perubahan `Code.gs` perlu disimpan dan diterapkan sebagai versi deployment baru. Jangan menggunakan URL editor atau `/dev`.

## 5. Siapkan GitHub dan Vercel

1. Sesuaikan `src/study.ts` dengan identitas peneliti, perguruan tinggi, kontak aktif, retensi, prosedur penarikan, informasi studi dan versi persetujuan. Tetapkan `approved: true` hanya setelah tinjauan dan izin yang diperlukan selesai. API produksi menolak penerbitan selama `contact` atau `retention` kosong atau `approved` belum aktif. Kolom ini adalah pengingat operasional. Persetujuan resmi dan arsipnya tetap dikelola peneliti.
2. Periksa `.gitignore` serta daftar file sebelum commit. Unggah folder sumber ke repositori GitHub milik Anda tanpa hasil, ekspor, token atau kredensial. Pilih repositori privat selama penelitian bila diperlukan. Di Vercel, impor repositori tersebut. Root proyek adalah folder `package.json` yang juga memuat `api/` dan `vercel.json`. Gunakan preset Vite, Node.js 24.x, perintah build `npm run build` dan output `dist`. Vercel Functions harus aktif. Mengunggah folder statis saja tidak menyediakan API.
3. Di **Project Settings → Environment Variables**, isi empat variabel berikut pada lingkungan yang sesuai. `.env.example` hanya berisi nama variabel. Hindari awalan `VITE_` untuk semua rahasia. Pakai nilai unik untuk setiap fungsi dan lingkungan.

| Variabel server | Nilai |
|---|---|
| `GOOGLE_SCRIPT_URL` | URL `https://script.google.com/macros/s/.../exec` dari deployment Google. |
| `GOOGLE_SCRIPT_SECRET` | Persis sama dengan Script Property, minimal 32 karakter. |
| `ADMIN_PASSWORD` | Kata sandi peneliti yang unik, minimal 14 karakter. Gunakan pengelola kata sandi. |
| `SESSION_SECRET` | Nilai acak lain minimal 32 karakter untuk tanda tangan sesi dan HMAC token. Perubahan memutus akses seluruh kode lama. |

4. Deploy atau redeploy setelah mengubah variabel. Buka alamat HTTPS hasil deployment, masuk di `/#/lab` dan pilih **Peserta → Uji koneksi**. Pastikan tab tersedia. Pada lingkungan uji, periksa penerbitan, persetujuan, satu sesi tersimpan, pengulangan request, sinkronisasi, dan penolakan akses tanpa login. Terapkan pembatasan permintaan di sisi hosting sebelum membuka rekrutmen.
5. Vercel dan localhost mempunyai IndexedDB berbeda. Untuk melanjutkan pekerjaan dari komputer lokal, ekspor **Pengaturan → Cadangan JSON** di sumber dan gunakan **Pulihkan cadangan** pada peramban tujuan. Impor hanya cadangan sendiri yang tepercaya. Aplikasi menolak penggantian ruang kerja dengan ID yang sudah ada. Jika berpindah kembali ke perangkat lama, gunakan profil peramban baru untuk salinan paling mutakhir agar tidak melanjutkan versi lama. Tetapkan satu salinan sebagai sumber kerja utama.

Panduan penyedia dapat diperiksa di [Apps Script Web Apps](https://developers.google.com/apps-script/guides/web), [Content Service](https://developers.google.com/apps-script/guides/content), [Lock Service](https://developers.google.com/apps-script/reference/lock/lock-service) dan [Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js).

## 6. Pelatihan dan pengujian utama

1. Pastikan protokol yang tepat sudah terkunci. Pilih **Pelatihan PSO → Utama → Mulai pelatihan**. Konfigurasi awal menjalankan 4.608 simulasi pada T01–T08 dan 60 pada V01–V20. Progres bertambah setelah evaluasi satu generasi atau satu kandidat. Tombol **Hentikan** memutus pekerja. **Lanjutkan checkpoint** mengulang hanya unit yang belum selesai dari keadaan pengacak terakhir yang tersimpan.
2. Periksa tiga kandidat, masing-masing 20 skor validasi, grafik, waktu dan log. Pemenang dipilih otomatis dari rata-rata validasi tertinggi. Jika seri, pengulangan bernomor terkecil dipilih. Pilih **Kunci bobot akhir**. Ekspor log, bobot dengan presisi asli, serta cadangan baru. Jangan menyesuaikan bobot setelah melihat hasil utama.
3. Pilih **Pengujian bot → Utama → Kedua bot berpasangan → Jalankan batch**. Targetnya 100 sesi per bot, satu sesi per kombinasi kelompok dan seed. Jika terputus, jalankan batch lagi. Sesi yang sudah tersimpan dilewati. Visualisasi berada di luar dataset. Simpan audit lengkap secara lokal.
4. Pada dashboard daring buka **Peserta → Utama → Terbitkan main**. Jika sudah diterbitkan, pilih **Sinkronkan**. Sesudah penerbitan, ringkasan hasil bot dapat dikirim secara terpisah lewat **Pengujian bot → Utama → Salin ringkasan ke Sheets**. Tab ringkasan tidak menyimpan seluruh tindakan bot. Data rinci tetap berada di browser peneliti.
5. Buat undangan satu per satu. Catat pasangan kode peserta dan token di lokasi privat. Token hanya ditampilkan saat dibuat. Bagikan **alamat `/#/join` dan token**, tanpa kode R01, pemisah, atau daftar seed. Setiap token terikat pada satu slot. Gunakan satu peserta per token dan satu perangkat aktif per peserta. Kelola larangan partisipasi ganda dan keterpisahan pilot secara administratif tanpa meminta identitas tambahan di aplikasi.
6. Peserta berusia minimal 18 tahun mengisi persetujuan dan profil, berlatih dua menit, lalu mengikuti lima sesi. Tombol panah kiri/kanan menggeser, panah atas atau X memutar, panah bawah menurunkan, dan spasi menjatuhkan. Tekan sekali untuk setiap perintah. Saat latihan berakhir lebih awal, urutan latihan diulang sampai dua menit. Jeda satu menit dihitung sejak penyimpanan hasil dikonfirmasi server. Jangan membuka beberapa tab saat bermain.
7. Bila koneksi putus setelah bermain, tetap di perangkat asal. Kiriman dicoba ulang tiap 25 detik dan ketika peramban kembali daring. Gunakan **Kirim ulang** jika perlu. Jika cookie habis, gunakan kembali token yang sama. Hindari menghapus data situs sebelum lima sesi dikonfirmasi. Untuk permainan yang benar-benar terputus sebelum berakhir, gunakan pencatatan gangguan teknis, tunggu satu menit lalu ulangi urutan yang sama maksimal satu kali. Gangguan kedua pada sesi tersebut membuat status peserta tidak lengkap. **Keluar dari perangkat** mengakhiri sesi login. **Hentikan partisipasi** mencabut undangan dan memerlukan tindak lanjut peneliti untuk penghapusan data.
8. Gunakan **Sinkronkan** di halaman Peserta setelah pengumpulan dan sebelum analisis. Periksa kelengkapan, gangguan dan pencabutan. **Ganti** mencabut token lama dan mengalokasikan pola yang sama untuk pengganti. Batas utama 20 slot dengan maksimum empat undangan tambahan. Jangan mengganti peserta berdasarkan skor. Status lengkap secara teknis tetap memerlukan pemeriksaan validitas.

## 7. Ambil hasil dan cadangan

| Lokasi | Keluaran |
|---|---|
| Pengaturan | `config.json` dan cadangan privat untuk memindahkan konfigurasi, PSO dan hasil bot. |
| Daftar seed | CSV dan JSON dengan ID, seed, versi pembangkit dan urutan tujuh per kantong. Hanya keping sampai batas sesi yang dimainkan. |
| Pelatihan PSO | CSV per partikel per generasi, checkpoint JSON, bobot dan validasi JSON. Kolom validasi pilot kosong karena hanya tahap utama memakai V. |
| Peserta | Sinkronkan per tahap, ekspor profil berkode, pola, blok, waktu persetujuan dan progres. Token asli tidak disertakan. |
| Dataset | Tahap utama dipilih saat dibuka. Filter kelompok dan cari kode. **CSV** untuk ringkasan, **JSON + jejak** untuk seluruh sesi terpilih, **NDJSON** satu objek per sesi, **Audit CSV** untuk validitas dan keputusan lokal. |
| Ringkasan atau Dataset | **Analisis JSON** memuat statistik dan rincian setiap seed bersama. **Pasangan CSV** menyimpan selisih tiap pasangan. **Rerata peserta CSV** memuat satu baris per peserta lengkap. |

Buka status audit pada baris manusia untuk meninjau jejak. Sesi berstatus `review` memerlukan keputusan beralasan. Simpan keputusan melalui ekspor audit. Data mentah di Sheets tetap utuh. Peramban baru harus mengulangi keputusan lokal berdasarkan arsip audit. Catatan upaya yang terputus sebelum sesi selesai berada di tab **Audit** server. Ekspor pula salinan spreadsheet privat. Jangan gabungkan fase atau menggunakan sesi demonstrasi pada analisis resmi.

Periksa bahwa ada 100 pasangan sah dan 20 peserta lengkap sebelum menyebut jumlah 300 sesi tercapai. Laporkan jumlah aktual dan alasan data hilang bila target tidak tercapai. Ringkasan dapat menghitung data parsial. Penilaian manusia hanya memakai peserta dengan lima urutan A–E valid dan berbeda. Grafik pada Dataset memakai seluruh hasil utama valid di ruang kerja, terlepas dari filter tabel.

## 8. Bacaan teknis

- [Arsitektur, aturan dan data](docs/ARSITEKTUR.md)
- [Laporan pemeriksaan program](docs/PENGUJIAN.md)
- [Penyesuaian Bab I–III dan keterbatasan](docs/KESELARASAN.md)

Jika dashboard kosong setelah berganti perangkat, periksa alamat, port, profil peramban, ID eksperimen dan cadangan. Jika penerbitan gagal, periksa isian studi, keempat variabel, URL `/exec` dan versi deployment Apps Script. Jika sinkronisasi terputus, ulangi dengan koneksi stabil. Jangan membuat peserta baru untuk memperbaiki kendala pengiriman.
