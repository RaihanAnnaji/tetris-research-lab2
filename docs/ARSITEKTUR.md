# Arsitektur dan spesifikasi operasional

## Komponen

| Letak | Tanggung jawab |
|---|---|
| `src/main.tsx`, `src/ui/`, `src/style.css` | React, React Router, Tailwind, komponen antarmuka dan gambar Canvas. Rute peserta, Playground dan dashboard dimuat terpisah. |
| `src/study.ts` | Teks publik dan versi persetujuan. Jangan menyimpan rahasia di sini. |
| `src/core/config.ts` | Versi, bobot acuan, nilai awal dan rentang konfigurasi yang boleh disunting. |
| `src/core/engine.ts` | Papan, tetromino, waktu logis, tabrakan, kunci, skor, fitur, jejak dan replay. Berjalan di browser, worker dan Node.js. |
| `src/core/human.ts` | Antrean satu masukan per interval, waktu masukan dan peristiwa fokus. |
| `src/core/bot.ts` | Pencarian lintasan, evaluasi, pemutus seri dan simulasi cepat. |
| `src/core/pso.ts` | Partikel, pembaruan sinkron, evaluasi pelatihan, checkpoint dan validasi. |
| `src/core/random.ts` | MT19937, Fisher–Yates, daftar seed serta alokasi Williams. |
| `src/core/experiment.ts` | Identitas protokol, pemeriksaan tahap, penguncian hasil serta pencatatan sesi bot. |
| `src/core/validation.ts` | Kasus pembanding tetap untuk pemeriksaan langsung dari dashboard. |
| `src/workers/lab.ts` | Satu Web Worker per pekerjaan. Mengirim hasil sesi atau checkpoint lengkap ke UI. |
| `src/data/store.ts`, `src/data/stats.ts` | Transaksi IndexedDB, pengiriman, ekspor dan statistik. |
| `api/lab.ts`, `server/http.ts`, `server/service.ts` | HTTP, autentikasi, pembatasan akses, replay server dan pemanggilan Apps Script. |
| `server/local.ts` dan `vite.config.ts` | API lokal khusus loopback yang menjalankan logika tabel Apps Script di Node. |
| `apps-script/Code.gs` | Pengelolaan konfigurasi, alokasi, sesi, audit, penguncian tulis dan penyimpanan Sheets. |
| `tests/` | Pengujian unit, integrasi dan beban penuh. |

## Aturan dan waktu

Papan memuat 20 baris bitmask 10 bit, dari atas ke bawah. Bit terendah mewakili kolom kiri. Keping aktif muncul di tengah bagian atas menggunakan orientasi awal yang tetap. Rotasi dilakukan searah jarum jam pada kotak pembatas dengan sudut kiri atas tetap. Tidak ada koreksi otomatis, pratinjau, hold, bayangan, kenaikan level, bonus jatuh, maupun bonus beruntun.

Pada protokol awal, jam logis maju 50 ms per langkah. Sebelum menjalankan tindakan, mesin memeriksa apakah waktu sudah mencapai 300.000 ms. Jika masih ada waktu, mesin menjalankan paling banyak satu perintah, kemudian gravitasi tiap 1.000 ms sejak munculnya keping. Gerak turun tertahan atau hard drop mengunci keping. Mesin menghitung baris lengkap, memadatkan papan, menambahkan 0, 100, 300, 500 atau 800 poin untuk 0–4 baris, lalu menambah penghitung keping terkunci. Jika 150 keping tercapai, permainan selesai. Jika belum, kegagalan memunculkan keping baru menandai kekalahan. Kecepatan menggambar tidak menentukan waktu logis.

Dalam mode visual, waktu monoton peramban menentukan berapa langkah logis yang tertinggal. Perintah keyboard berulang otomatis diabaikan. Jika dua masukan datang untuk interval yang sama, masukan pertama digunakan. Dalam simulasi tanpa tampilan, mesin tetap menjalankan langkah dan perintah yang sama tanpa menunggu milidetik fisik. Waktu komputasi optimasi dan durasi permainan dilaporkan terpisah.

## Pengendali dan optimasi

Bot menguji rotasi dan perpindahan kiri atau kanan dengan pencarian melebar. Setiap pose yang dapat dicapai menjadi calon titik awal hard drop. Pencarian memperhitungkan gravitasi pada jalur dan waktu yang tersisa. Rute tidak meliputi sengaja menunggu, soft drop untuk menyelinap ke bawah penghalang atau pencarian beberapa keping ke depan. Kandidat harus dapat dijalankan dengan tombol legal. Pengendali hanya menerima keadaan papan dan jenis keping yang aktif untuk evaluasi.

Fungsi evaluasi menggunakan urutan [A, L, H, B]. L adalah jumlah baris penuh dari satu penempatan sebelum penghapusan. Setelah pemadatan, A menjumlahkan tinggi kolom, H menghitung sel kosong di bawah sel terisi dalam kolom yang sama, dan B menjumlahkan selisih mutlak antartinggi kolom bertetangga. Nilai kandidat adalah hasil kali titik fitur dan bobot. Urutan pemilihan adalah nilai tertinggi, perintah paling sedikit, rotasi paling sedikit, kemudian kolom paling kiri. Bila seluruh kriteria sama, pencarian mempertahankan kandidat yang ditemukan dahulu.

Acuan menggunakan [−0,510066, 0,760666, −0,356630, −0,184483] dari [Lee, 2013](https://codemyroad.wordpress.com/2013/04/14/tetris-ai-the-near-perfect-player/). Bobot asal diperoleh melalui GA pada kondisi yang memakai pratinjau. Di sini kedua pengendali memakai aturan tanpa pratinjau. Perbedaan antara bot hanya vektor bobotnya.

PSO memaksimalkan **rata-rata skor akhir** pada delapan urutan T. A, H dan B memiliki bobot dalam [−1, 0], sedangkan bobot L dalam [0, 1]. Posisi awal diacak pada rentang masing-masing. Kecepatan awal dalam [−0,10, 0,10]. Konfigurasi awal memakai inersia 0,729 serta koefisien kognitif dan sosial masing-masing 1,49445. Dua nilai acak independen dibangkitkan per dimensi. Kecepatan dibatasi pada ±0,20 sebelum ditambahkan ke posisi. Bila posisi melampaui rentang, koordinat dipotong pada batas terdekat dan komponen kecepatannya menjadi nol.

Seluruh partikel bergerak dari terbaik lokal dan global generasi sebelumnya. Nilai sama mempertahankan catatan terbaik terdahulu. Saat evaluasi awal, indeks terkecil diprioritaskan. Tiga pencarian memakai seed pengoptimasi dasar, dasar + 1 dan dasar + 2. Setiap pencarian terdiri atas evaluasi awal dan 15 pembaruan, masing-masing 12 partikel × 8 sesi. Setiap pemenang dinilai pada V01–V20 yang sama. Validasi tertinggi menang, lalu nomor pencarian terkecil bila seri. Tidak ada pembulatan bobot saat mengunci.

## Urutan dan alokasi

Daftar awal memakai 163 bilangan 32 bit dari sumber acak perangkat. Pembuatan memeriksa seed serta awalan urutan permainan sampai batas keping agar unik. Untuk tiap seed, satu MT19937 independen mengacak kantong awal IJLOSTZ dengan Fisher–Yates. Pemilihan indeks menggunakan rejection sampling. Untuk 150 keping disiapkan 22 kantong utuh. Empat keping terakhir tidak dimainkan. Impor daftar dengan generator dan versi yang sama untuk mereproduksi kondisi.

| Kode | Jumlah | Akses |
|---|---:|---|
| W | 1 | Latihan manusia. |
| D01–D04 | 4 | Uji teknis PSO. |
| P01–P30 | 30 | Pilot kedua bot. P01–P05 juga dipakai dalam pilot manusia. |
| T01–T08 | 8 | Fitness tiap partikel selama pelatihan utama. |
| V01–V20 | 20 | Pemilihan bobot dari kandidat tiga pencarian. |
| A–E | 5 | Kedua bot dan seluruh peserta utama. |
| X01–X95 | 95 | Tambahan pasangan bot, tanpa peserta manusia. |

Urutan Williams terdiri atas ABECD, BCADE, CDBEA, DECAB, EADBC dan kelima kebalikannya. Dua blok masing-masing berisi sepuluh pola yang diacak dengan MT19937 terpisah untuk alokasi. Server menempatkan peserta pada slot saat undangan dibuat. Pola tersimpan saat halaman dimuat ulang. Penggantian memakai ulang slot dan membuat kode baru. Nomor peserta harus dibaca bersama identitas konfigurasi dan fase.

## Siklus hasil manusia

1. Browser mengirim token ke `/api/lab`. Server menghitung HMAC token, mengambil status peserta dari tabel privat dan memberi cookie bertanda tangan. Kode peserta berbeda dari token. Cookie peserta berlaku 24 jam, cookie peneliti 8 jam.
2. Server memeriksa kelayakan profil, waktu latihan, jeda, status dan nomor sesi. Hanya urutan keping untuk sesi yang sedang dijalankan yang dikirim. Nilai seed numerik dan daftar sesi lain tidak dimuat di halaman peserta.
3. Browser menyimpan paket hasil ke IndexedDB dengan kunci `pending:` dan ID sesi. API menerima log perintah dan ringkasan. Server mengambil konfigurasi, peserta dan seed dari sumber privat, menjalankan replay, kemudian memeriksa skor, baris, jumlah keping, waktu dan status akhir. Ada toleransi 1,5 detik pada pemeriksaan durasi minimum menurut jam server.
4. Apps Script mengambil kunci tulis, memeriksa kepemilikan serta posisi sesi kembali, menyimpan hasil ber-ID unik, kemudian memperbarui peserta. Pengiriman ulang ID yang sudah ada memberi konfirmasi tanpa baris tambahan. Jika penulisan status peserta sempat terputus sesudah hasil tersimpan, operasi selanjutnya memulihkan progres dari hasil.
5. Setelah server mengonfirmasi ID yang sama, aplikasi menyimpan salinan `ack:` dan menghapus antrean lokal. Sinkronisasi dari dashboard membaca hasil dalam halaman kecil. Tahap `sandbox` melindungi ringkasan terhadap hasil emulator. Perubahan fokus, jeda pemrosesan lebih dari 400 ms dan pengulangan teknis memicu pemeriksaan.
6. Pada penyimpanan daring, kolom awal memuat data ringkas. Kolom JSON menyimpan rekaman lengkap dalam potongan maksimum 44.000 karakter, masing-masing diberi awalan tetap. Jangan mengubah potongan secara manual. Ekspor melalui dashboard untuk memperoleh data terangkai.

## Kamus data inti

| Bidang | Makna |
|---|---|
| `sessionId`, `experimentId`, `configurationId` | UUID sesi manusia atau kunci deterministik bot, kode eksperimen dan UUID revisi. |
| `participantId`, `trial`, `phase`, `group` | Kode peserta bila manusia, urutan percobaan mulai 1, fase dan pengendali. |
| `seedId`, `randomSeed`, `weightId` | Identitas dan angka urutan, serta sumber bobot atau penanda tidak berlaku. |
| `timestamp`, `saved` | Waktu ISO UTC mulai sesi manusia atau pencatatan hasil bot. Untuk manusia, `saved` mencatat waktu simpan server dalam milidetik Unix. |
| `appVersion`, `engineVersion`, `deviceType`, `inputMethod`, `experience`, `frequency` | Versi dan karakteristik peserta bila relevan. Untuk bot, perangkat logis ditandai `worker`. Catat spesifikasi komputer peneliti di log pelaksanaan. |
| `score`, `lineClear`, `tetrominoCount`, `survivalTime`, `endStatus` | Poin, baris kumulatif, keping terkunci, durasi logis dalam detik, dan `game_over`, `tetromino_limit` atau `time_limit`. |
| `features`, `board`, `actions`, `locks` | Fitur setelah keping terakhir terkunci, papan akhir, pasangan waktu ms dan perintah, serta rekaman tiap penguncian. Papan jejak berupa 20 bilangan basis 36 dipisahkan titik. |
| `focus`, `technicalInterruption`, `attempt`, `breakExtraMs`, `validity` | Peristiwa fokus atau lag, gangguan, nomor upaya, waktu tambahan setelah jeda minimum dan status pemeriksaan. |
| `slowest` | Waktu perencanaan terlama untuk satu tindakan penempatan bot dalam milidetik fisik. Ini diagnostik perangkat. |

Status `valid` dihitung dalam analisis utama bila fase dan kelengkapan sesuai. `review` menunggu keputusan, `excluded` dikeluarkan, dan `demo` dikhususkan untuk emulator. Satu sesi adalah satu observasi. Analisis antarbot memakai pasangan berdasarkan ID seed, nilai seed dan konfigurasi. Statistik menggunakan simpangan baku sampel dan kuantil interpolasi linier pada indeks (n−1)p. Analisis manusia merangkum satu nilai per peserta lengkap. Pembagian persentase akhir memakai sesi, sedangkan perbandingan rerata manusia memakai jumlah peserta lengkap.
