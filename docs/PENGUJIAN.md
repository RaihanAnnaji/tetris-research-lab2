# Laporan pengujian perangkat lunak

Pemeriksaan dilakukan pada 16 Desember 2026 menggunakan Linux, Node.js 24.24.0, npm 11, Vitest 4.1.12 dan Chromium headless. Seluruh identitas, persetujuan, sesi dan undangan yang dipakai selama pemeriksaan adalah data teknis lokal. Tidak ada orang yang direkrut. ZIP tidak memuat hasil pengujian, database emulator atau kredensial.

## Hasil akhir

| Pemeriksaan | Hasil yang diamati |
|---|---|
| Instalasi di direktori bersih | Lulus. `npm install --no-audit --no-fund` menambahkan 119 paket. Isi lockfile secara semantik sama. |
| `npm run check` | Lulus tanpa galat TypeScript. |
| `npm test` | 34 dari 34 kasus lulus pada 3 file. |
| `npm run benchmark` | 1 dari 1 uji tambahan lulus. Mencakup 576 evaluasi partikel di 48 generasi termasuk evaluasi awal, 4.608 simulasi T dan 60 simulasi V. Durasi keseluruhan pemanggilan Vitest pada salinan bersih 18,34 detik. |
| `npm run build` | Lulus. TypeScript diperiksa ulang dan Vite menghasilkan aplikasi, font, CSS serta berkas Web Worker. |
| `npm run preview` | Halaman awal merespons HTTP 200. API `who` mengenali mode lokal. Permintaan daftar tanpa otorisasi dan permintaan login dengan origin berbeda sama-sama ditolak dengan HTTP 403. |
| Validasi dashboard | Sembilan pemeriksaan bawaan lulus pada konfigurasi awal. |
| Chromium dengan server lokal | Halaman awal tampil pada viewport 1320 × 900 dan 390 × 840. Playground menerima tombol spasi. Dashboard, pengaturan, grafik pelatihan, dataset dan undangan dijalankan melalui antarmuka. |
| Pekerjaan di Web Worker | Uji singkat D, 60 sesi bot P, penguncian protokol uji, pelatihan utama dengan konfigurasi awal, penguncian bobot dan 200 sesi bot utama selesai. Seluruh proses dilakukan pada ruang uji lokal. |
| Ketahanan pengiriman | Setelah latihan dua menit, satu sesi uji manusia dijalankan dengan tombol keyboard otomatis di Chromium. Permintaan submit sengaja diputus. Halaman menunjukkan status menunggu, paket bertahan setelah muat ulang, lalu kirim ulang berhasil saat akses dipulihkan. Sinkronisasi menampilkan hasil di tahap emulator. |
| Akses berkas lokal | Pengambilan langsung `.trl-secret` dari Vite ditolak dengan HTTP 403. Empat nama variabel rahasia tidak ditemukan pada berkas JavaScript hasil build klien. |

Waktu komputasi merupakan pengamatan pada lingkungan pengembangan. Durasi tersebut tidak dapat dipakai sebagai ukuran laptop peneliti. Saat pengujian awal, perpindahan rute sempat memanggil fungsi gambar setelah kanvas dilepas. Pemeriksaan elemen ditambahkan dan alur berikutnya selesai tanpa galat itu. Dua kegagalan jaringan pada uji pemulihan sengaja dipicu untuk menguji antrean. Tidak ada pengujian otomatis yang masih gagal pada pemeriksaan akhir.

## Cakupan pengujian

- `engine.test.ts` memeriksa tujuh bentuk, rotasi unik, tabrakan, gravitasi, perintah per interval, skor 0–4 baris, penghentian, fitur, pemutus seri, eksekusi jalur, replay, MT19937, 7-Bag, pemisahan seed dan keseimbangan Williams. Uji kesamaan mesin membandingkan logika antrean interaktif dengan simulasi dan replay. Pengujian tersebut tidak membandingkan piksel.
- `pso.test.ts` memeriksa pembaruan satu koordinat, batas posisi dan kecepatan, anggaran, fitness, resume setelah serialisasi, independensi dari seed pengujian, validasi, aturan saat seri, tahap penguncian dan perhitungan pasangan serta peserta lengkap.
- `server.test.ts` memeriksa penyimpanan melalui fake-indexeddb, perlindungan formula, autentikasi, penolakan skor yang diubah, pengendalian waktu, lima sesi dengan jam virtual, duplikasi, gangguan, alokasi kembali setelah pencabutan, potongan data besar dan konsistensi kandidat. Uji integrasi menjalankan logika `handle_` pada `Code.gs` di tabel pengganti. Lapisan HTTP Google dan kunci nyata Google tidak dijalankan.
- `budget.test.ts` memakai daftar terpisah yang dibuat di memori dan memeriksa anggaran penuh serta pemilihan bobot. Perintah ini dipisah dari pengujian cepat agar pengembangan sehari-hari tetap praktis.

## Verifikasi independen contoh Bab II

Papan awal contoh memuat 12 sel terisi. Tetromino I menambah 4 sel. Dengan L baris terhapus, jumlah sel tersisa harus sama dengan 16 − 10L. Definisi tinggi dan lubang juga memberi jumlah sel terisi sebesar A − H. Ketiga penempatan memenuhi identitas tersebut. Nilai di bawah dihitung dengan bobot ilustrasi [−0,1, 0,6, −0,5, −0,7].

| Penempatan | A | L | H | B | A − H | Evaluasi |
|---|---:|---:|---:|---:|---:|---:|
| P | 6 | 1 | 0 | 4 | 6 | −2,8 |
| Q | 16 | 0 | 0 | 2 | 16 | −3,0 |
| R | 17 | 0 | 1 | 2 | 16 | −3,6 |

P memperoleh nilai tertinggi di antara tiga contoh. Kasus uji membentuk papan dan mengunci keping pada setiap posisi, lalu menghitung fitur dari papan hasil. Contoh pembaruan PSO menggunakan x = −0,70, v = −0,10, pbest = −0,80, gbest = −0,95, w = 0,5, kedua koefisien = 1, dan bilangan acak 0,5 serta 0,4. Komponen kecepatannya −0,05, −0,05 dan −0,10, sehingga v baru = −0,20 dan x baru = −0,90. Contoh menggunakan parameter ilustrasi Bab II. Parameter eksperimen mengikuti Bab III.

## Belum diuji

- Deployment nyata GitHub, Vercel, eksekusi `doPost` pada akun Google, izin spreadsheet, kuota dan penguncian tulis serentak.
- Uji lapangan pada komputer peserta, keyboard dan layar sentuh fisik, lintas peramban, kelelahan, kenyamanan, serta validitas prosedur daring.
- Pemulihan data setelah kerusakan perangkat atau penghapusan penyimpanan peramban. Audit keamanan independen dan uji kapasitas produksi juga belum dilakukan.

Sebelum merekrut, gunakan spreadsheet khusus uji. Jalankan satu undangan hingga lima sesi, coba gangguan dan pengiriman ulang, bandingkan hasil dashboard dengan baris Sheets, lalu periksa satu pengganti dan satu pencabutan. Pastikan data uji tidak ikut terbawa saat berpindah ke proyek penelitian.
