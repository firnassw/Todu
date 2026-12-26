# Design system Todu

Suasana dan susunannya mengikuti referensi: pemandangan pagi, kaca buram, judul besar, putih untuk aksi. Kecerahan langit, kaca, dan teks putihnya disamakan dengan referensi. Semua asetnya dibuat sendiri untuk Todu.
Brief dan PRD tetap jadi acuan fitur. Berkas ini hanya mengatur tampilan.

## Berkas

| Berkas | Isi |
| --- | --- |
| `todu-desain.figcraft` | Halaman **Todu: design system**, **Todu: layar HP**, **Todu: uji lebar**, **Todu: malam**, dan **Todu: layar laptop**. Halaman Referensi hanya untuk pembanding |
| `layar/` | Gambar pratinjau tiap layar |
| `tema.css` | Variabel warna, jarak, sudut, dan blur, hasil ekspor FigCraft |
| `aset-todu/latar-hp.jpg` | Pemandangan HP, 553 x 932, sudah termasuk lebihan 80 di kiri, kanan, dan bawah |
| `aset-todu/latar-laptop.jpg` | Pemandangan laptop, 16:10 |
| `aset-todu/latar-*-malam.jpg` | Pemandangan malam untuk HP, laptop, dan widget |
| `layar-malam/` | Gambar contoh layar malam |
| `layar-laptop/` | Gambar layar laptop |
| `aset-todu/ikon/` | 36 ikon SVG dua lapis, warnanya mengikuti `color` di CSS |
| `aset-todu/ikon-menu-aktif/` | 3 ikon menu berwarna untuk halaman yang sedang dibuka |
| `aset-todu/ikon-mungil/` | 5 ikon 14 untuk tanda |
| `aset-todu/batu3d/` | 4 karakter kesibukan gaya mainan vinil dan batu jalan, WebP berlapis: pagi, malam, dan versi kecil |
| `aset-todu/batu/` | 3 ukuran langkah, SVG. Versi datar 4 karakternya masih disimpan di sini |
| `logo/` | Ikon app, tanda satu warna, berkas ikon Android, dan sumbernya |
| `aset-todu/sumber/` | Skrip Blender dan langit untuk merender ulang pemandangan |
| `aset-referensi/` | Milik pembuat referensi. Jangan dipakai di Todu |

Ubah nilai di FigCraft dulu (koleksi **Todu** dan **Todu: isi**), lalu ekspor ulang `tema.css`.

## Prinsip

1. **Langsung terlihat.** Satu hal yang paling mendesak selalu paling besar di layar.
2. **Ringan seperti pagi.** Langit pastel, kaca tipis, teks putih. Yang penting dibuat besar supaya tetap terlihat.
3. **Satu batu, satu langkah.** Projek adalah jalan batu. Tumpukan batu menunjukkan ukuran langkah.
4. **Warna untuk arti.** Oranye untuk telat, kuning untuk hari ini, hijau untuk selesai, merah muda untuk pre-test. Sisanya netral. Status selalu punya teks, tidak hanya warna.

## Batu

| Batu | Arti |
| --- | --- |
| Tidur, biru | Kesibukan Libur |
| Senyum, hijau | Kesibukan Longgar |
| Datar, kuning | Kesibukan Sedang |
| Cemas, oranye | Kesibukan Padat |
| 1, 2, 3 tumpuk | Langkah kecil, sedang, besar (1, 2, 3 poin) |

## Ikon dan detail kecil

- **Dua lapis:** garis 1,7 dengan isi lembut di dalamnya. Panah, tambah, tutup, dan centang hanya garis, lebih tebal (2,1 sampai 2,4).
- **Bentuk dari dunia Todu:** Pengaturan berupa bunga, Foto berisi gunung, Pecah berupa satu batu menjadi tiga, Susun memakai batu sebagai butir.
- **Alas ikon:** ikon di baris kartu duduk di batu vinil 3D berwarna 38 x 33. Ikonnya sendiri tetap garis. Biru untuk matkul dan pecah, hijau untuk ulang dan selesai, kuning untuk ubah dan tambahan, oranye untuk tanggal, jam, dan hapus. Ruang memakai biru dan lonceng memakai hijau.
- **Centang** berupa cekungan kosong yang terisi batu hijau 3D, sama seperti jalur batu projek. Di kartu terang bibir cekungannya hijau abu, di kaca putih, supaya selalu terlihat kosong.
- **Tanda** selalu punya ikon mungil: jam untuk telat, matahari untuk hari ini, centang untuk selesai, pensil untuk pre-test, tanda seru untuk salah.
- **Menu:** halaman yang sedang dibuka memakai ikon berwarna, sisanya putih.
- **Sakelar** tersenyum saat nyala dan tidur saat mati.
- **Kalender** memberi titik kuning di tanggal yang punya deadline.
- Wajah hanya dipakai untuk kesibukan, langkah yang sedang dikerjakan, matahari menu, dan sakelar. Jangan ditambah di tempat lain supaya tidak ramai.

## Logo dan ikon app

Arahnya **Jendela batu**: lapisan kertas hijau ke kuning membingkai matahari terbit di balik gunung. Berkasnya di `logo/`.

| Bentuk | Dipakai untuk |
| --- | --- |
| Ikon besar, `ikon-todu-1024.png` | Di atas 40 piksel: layar utama HP, layar Masuk, toko app |
| Ikon kecil, `ikon-todu-kecil-512.png` | 40 piksel ke bawah. Bingkainya satu lapis, supaya gunungnya tetap terbaca |
| Tanda satu warna, `todu-satu-warna.svg` dan versi putihnya | Notifikasi, ikon bertema Android, cetakan satu warna |

- Sudut ikon 22,5% dari lebarnya. Di layar utama HP, sudutnya mengikuti HP.
- Tanda satu warna mengikuti warna teks di sekitarnya. Paling kecil 16 piksel.
- Di layar Masuk, ikonnya 52, di atas judul. Di dalam app, logo tidak ditampilkan lagi.
- Jangan mengubah warna lapisannya, memiringkannya, atau menaruh teks di dalamnya.
- Komponennya di FigCraft: **Ikon app** dan **Tanda Todu**.

### Ikon Android

Isi `logo/android/res/` disalin ke `android/app/src/main/res/` di proyek Capacitor, menimpa ikon bawaannya.

- **Ikon utama** dibagi dua lapis (latar dan bingkai), jadi aman dipotong bulat, tetes, atau kotak. Bingkainya di dalam batas aman 66dp.
- **Ikon bertema** (Android 13 ke atas) memakai tanda satu warna.
- **Ikon notifikasi:** `ic_stat_todu`, dipasang di `Tampilan.kt`. Batu berwarna di sampingnya memakai `notif_*.png`, sama dengan baris jenisnya di Pengaturan, Notifikasi.
- **Toko app:** `play-store-512.png`. Hasil potongannya bisa dilihat di `logo/papan-android.png`.
- Belum dicoba di HP Android sungguhan.
## Huruf
Inter. Potongan 28pt untuk judul dan angka, 18pt untuk isi.

| Gaya | Tebal | Ukuran / baris | Dipakai untuk |
| --- | --- | --- | --- |
| Judul raksasa | Regular | 68 / 66 | Tugas paling mendesak, nama pendek, dua baris |
| Judul besar | Regular | 54 / 54 | Tugas paling mendesak, nama sedang, dua baris |
| Judul sedang | Regular | 38 / 40 | Tugas paling mendesak, nama panjang, paling banyak tiga baris |
| Judul kecil | Medium | 24 / 28 | Judul lembar, jam kelas |
| Judul kartu | Medium | 20 / 24 | Judul kartu dan layar |
| Angka besar, sedang | Regular, Medium | 64, 28 | Jam, persen |
| Tugas | Medium | 17 / 22 | Nama tugas, langkah, matkul |
| Isi, Isi tebal | Regular, Medium | 15 / 21 | Isi, tombol, sisa waktu |
| Keterangan | Regular | 14 / 19 | Matkul, tanggal, ruang |
| Label | SemiBold | 13 / 16 | Tanda dan menu. Ukuran paling kecil |

## Bahan kartu

Tiga bahan dipakai bergantian supaya tiap bagian punya rasa sendiri. Satu layar memakai satu bahan untuk kartunya.

| Bahan | Isi | Dipakai di |
| --- | --- | --- |
| **Kaca bening** | `todu/kaca/kartu`, teks putih, tombol utama putih | Hari ini, Projek, Pengaturan, Masuk |
| **Kaca susu** | `todu/kaca/susu`, teks gelap, tombol utama gelap | Kuliah, Kesibukan, dan layar pesan: sedang menyusun, gagal, berhasil, panduan izin |
| **Putih** | `todu/permukaan/putih`, teks gelap | Detail projek, semua formulir, lembar, dan kartu tugas telat yang butuh keputusan |

- Semua kaca, termasuk gelembung dan tombol kecil, memakai gaya **Todu/Kaca kartu**: blur 24, garis terang di tepi atas, dan cahaya lembut di dalam. Tanpa tepi itu, kaca di atas langit hampir tidak terlihat.
- Tanda berwarna, ikon di atas batu, dan centang selesai selalu bergaris gelap, juga di kaca bening.
- Yang terpilih tetap putih solid.
## Suasana malam

Tempatnya sama persis dengan pagi: gunung, padang, dan jalan batu yang sama. Yang berganti hanya cahaya, langit, dan kunang-kunang. Contohnya di halaman **Todu: malam** dan folder `layar-malam/`.

- **Latar:** `latar-hp-malam.jpg`, `latar-laptop-malam.jpg`, dan `latar-widget-malam.jpg`. Di FigCraft pakai komponen **Latar HP malam**.
- **Warna:** pasang mode **Malam** di koleksi **Todu**. Kaca jadi kebiruan, putihnya sedikit diredupkan supaya tidak silau, dan tombol tambah jadi biru terang. Warna status, batu, dan ikon tidak berubah.
- **Bulan sabit** ada di kanan, sejajar tulisan kecil di atas judul. Area itu jangan diisi teks.
- **Isi mengikuti waktu:** kelas yang sudah lewat hilang dari Hari ini, dan sisa waktunya dihitung ulang.
- **Pilihan Suasana** ada di Pengaturan: Pagi, Malam, atau Otomatis. Bawaannya Otomatis, yaitu malam dari pukul 18.00 sampai 05.00. Widget ikut pilihan yang sama, dan pilihannya tersinkron antara HP dan laptop. Ini keputusan 25 Desember 2026, tertulis di PRD dan brief.
## Kontras terukur

Kecerahannya sengaja disamakan dengan referensi, jadi sebagian besar teks putih berada di bawah batas WCAG (4,5:1 untuk teks biasa, 3:1 untuk teks besar). Ini keputusan 25 Desember 2026.

| Tempat | Kontras |
| --- | --- |
| Judul besar dan kepala layar, di langit | 1,5:1 |
| Teks putih di langit malam | 4 sampai 12:1, terendah 2,7:1 dekat cakrawala |
| Kartu kaca di atas langit | 1,5 sampai 1,7:1 |
| Kartu dan tombol kaca di atas padang | 2,3 sampai 2,7:1 |
| Menu bawah | 2,5 sampai 5,2:1 |
| Teks di kartu kaca bening | 5 sampai 6:1, terendah 3,6:1 di atas jalan batu |
| Teks di kartu kaca susu | 9,9:1 ke atas |
| Daftar di kartu putih, kartu hari, input cepat, tanda berwarna | 8,1:1 ke atas |
| Tombol putih, pesan, lembar konfirmasi | 9,6:1 ke atas |

Supaya informasi penting tetap aman:
- Telat, hari ini, dan pre-test selalu memakai tanda berwarna dengan teks gelap.
- Aksi utama selalu tombol putih. Tombol kaca dipakai di atas padang, bukan di langit.
- Kalau nanti perlu mode mudah dibaca, langitnya bisa dirender ulang dengan pilihan `putih` atau `tinta` di `sumber/langit.py`.
## Ukuran

- Tepi layar 18. Jarak 4, 8, 12, 16, 20, 28.
- Sudut: kecil 12, kartu 24, lembar 32, pil.
- Area sentuh paling kecil 44, tombol 52.
- Kaca: hijau gelap 40% dengan blur 24 untuk kartu bening, putih 66% untuk kartu susu, biru muda 25% untuk tombol, blur 40 untuk dok dan bagian bawah layar.

## Lebar dan tinggi HP

Dirancang di 393 x 852, diuji di 360 x 800 dan 412 x 915. Contohnya ada di halaman **Todu: uji lebar**. Semua layar dan komponen sudah punya aturan regang, jadi lebar framenya bisa langsung ditarik.

- **Tepi selalu 18.** Kartu dan tombol lebar mengikuti sisanya. Yang menempel di kanan tetap di kanan.
- **Tiga gelembung** mengecil bersama: (lebar layar - 54) / 3, jadi 102 di layar 360 dan 119 di layar 412. Jaraknya tetap 9.
- **Enam hari** berjarak 6, lebarnya dibagi rata.
- **Yang menempel di bawah:** menu, tombol utama, Pesan, lembar, dan papan ketik.
- **Lembar** setinggi isinya. Kalau teksnya bertambah baris, lembarnya ikut naik.
- **Layar pendek:** daftar bergulir di balik menu, tombol, atau Pesan. Ukuran judulnya tidak dikecilkan.
- **Baris yang tidak muat:** nama tugas dan langkah boleh dua baris. Di baris status projek, sisa harinya yang dihilangkan.
- **Batu penanda** di Panduan dan Buat projek bergeser ke kiri kalau menyentuh tombol Lewati.
- **Widget** yang lebarnya di bawah 340 memakai judul 32, bukan 38.
- Huruf HP yang diperbesar belum diuji.

### Bingkai Android

Kamera bulat di tengah, jam di kiri, ikon status di kanan, dan garis geser 108 x 4 di bawah. Isi layar mulai dari 58. Sudut bingkai 40 hanya untuk gambar, bukan bagian dari app.
## Komponen

- **Aksi dan isian:** Tombol, Tombol ikon, Centang, Sakelar, Pilihan, Pemilih, Tanda, Isian, Input cepat.
- **Tugas dan projek:** Baris tugas, Baris langkah, Kartu projek.
- **Kuliah dan navigasi:** Kartu kelas, Kartu hari, Kepala layar, Pesan, Lembar konfirmasi, Penanda panduan.
- **Layar:** Chip hari, Tombol selesai, Pil kelompok, Gelembung kelas, Tombol kartu, Menu bawah.
- **Formulir:** Gelembung pilihan, Baris isian, Kalender, Tombol simpan.
- **Projek:** Gelembung projek, Batu jalur, Baris aksi, Tombol tambah langkah.
- **Buat projek:** Gelembung jawaban, Baris draf, Tombol kedua.
- **Jadwal kuliah:** Pilih hari, Baris kelas, Tombol kesibukan, Pilihan kesibukan, Pemilih lebar.
- **Pengaturan:** Gelembung pengaturan, Baris notifikasi, Kolom tempel, Contoh notifikasi, Pilihan suasana.
- **Masuk dan panduan:** Batu langkah, Kolom masuk.
- **Widget dan notifikasi:** Widget, Pil widget, Kartu notifikasi.
- **Tempel jadwal:** Kotak tempel, Tombol tempel jadwal.
- **Layar kecil:** Pil pilihan, Roda jam.
- **Laptop:** Menu atas, Input cepat laptop, Latar laptop, Latar laptop malam.
- **Logo:** Ikon app, Tanda Todu.
- **Alas:** Latar HP, Bilah status.

Teks, keadaan, ikon, dan batu diganti dari panel properti. Ikon dan teks otomatis menjadi gelap di dalam permukaan putih lewat mode **Todu: isi**.

## Gerak

- Tekan 120 ms. Centang 250 ms, lalu barisnya menutup 200 ms.
- Pindah layar 350 ms: isi lama memudar, isi baru muncul.
- Kartu muncul bergantian, jeda 60 ms, paling banyak 5.
- Karakter batu yang besar benar-benar 3D, jadi bisa menoleh. Saat diam ia menyerong 13 derajat: di laptop ke arah daftar, di HP ke arah judul.
- Menoleh paling jauh sekitar 46 derajat, supaya mukanya selalu terlihat. Di laptop ia mengikuti kursor, di HP ia melirik ke tempat yang disentuh, lalu kembali sendiri.
- Kalau tidak ada yang dilihat, ia menoleh sendiri tiap 6,5 sampai 13 detik. Setelah layar didiamkan 45 detik, ia diam sampai disentuh lagi.
- Di layar Masuk ia memperhatikan isian email, dan berpaling selama kata sandi diketik.
- Batu berkedip dan bernapas sekali-sekali, tidak bersamaan. Batu yang tidur (libur) tidak berkedip dan tidak menoleh. Batu kecil selalu tampak depan.
- Tugas selesai: batunya melompat kecil dan tersenyum 1,5 detik, lalu kembali ke raut semula. Kalau batunya ditekan, geraknya sama.
- Raut batu berganti: terkejut kecil. Kalau jadi cemas, menggeleng.
- Karakter besar tidak ikut memudar saat pindah layar, tetapi berjalan ke tempatnya di layar baru.
- Kalau pengguna mematikan animasi, semua cukup memudar 150 ms.

## Aturan susunan

Supaya layar tidak terlihat menumpuk:
- Satu layar punya satu hal terbesar dan satu daftar. Daftar lain dibuka lewat pil, bukan ditumpuk ke bawah.
- Jangan menjejerkan lebih dari satu kartu persegi. Pakai bentuk lain: gelembung, pil, lingkaran.
- Semua gelembung berukuran 113 dan duduk di tiga kolom yang sama: x 18, 140, dan 262, dengan jarak 9. Tidak ada yang lebih besar, lebih tinggi, atau lebih rendah. Yang terpilih hanya berubah menjadi putih.
- Isi gelembung selalu tiga baris di tengah. Kalau belum berisi, satu ikon di tengah.
- Sisakan bagian pemandangan yang terbuka, terutama gunung dan jalan batunya.
- Bahan kartu mengikuti tabel Bahan kartu. Jangan mencampur dua bahan kartu besar di satu layar.

## Layar: Hari ini (HP)

Urutan dari atas: hari dan kesibukan, Kerjakan dulu, gelembung kelas, pil kelompok, daftar tugas, menu.

- **Batu di pojok kiri** menunjukkan kesibukan hari itu.
- **Kerjakan dulu** memakai Judul raksasa, lalu turun ke Judul besar atau sedang kalau namanya lebih panjang.
- Lingkaran putih besar menandai tugas itu selesai. Setelah ditekan, muncul Pesan dengan Batalkan.
- Tugas yang sudah tampil di Kerjakan dulu tidak diulang di daftar. Pil Telat baru muncul kalau ada tugas telat lain.
- **Gelembung kelas** memuat jam mulai, matkul, dan ruang yang disingkat supaya muat satu baris. Jam selesai dan nama ruang lengkap terlihat setelah gelembungnya ditekan. Dua kelas memakai kolom kiri dan kanan, tiga kelas mengisi semua kolom. Tanda Pre-test menempel tepat di tengah atas.
- Kelas yang sudah lewat memakai tanda Selesai. Kalau semua kelas sudah lewat, gelembungnya hilang.
- **Pil kelompok:** Telat, Hari ini, 7 hari, Nanti, Tanpa deadline, dengan jumlah tugas yang belum selesai. Pil yang kosong tidak ditampilkan, kecuali Hari ini.
- Tugas yang selesai hari ini ada di baris paling bawah daftar Hari ini.
- **Tombol tambah** membuka input cepat di atas papan ketik.

- **Tugas telat lebih dari 7 hari** punya tiga aksi: Kerjakan, Ganti deadline, dan ikon hapus. Tanpa internet ditandai chip Offline di atas.
- Menekan hari dan kesibukan di kiri atas membuka Kuliah.

Layar yang sudah dibuat: empat isi pil, menulis tugas, ganti deadline, tugas telat dihapus, telat lebih dari 7 hari, semua selesai, tanpa internet, pengguna baru.

## Layar: Tambah dan ubah tugas (HP)

Dibuka dari "Isi lengkap" di input cepat, atau dari nama tugas di daftar. Layar ini tidak memakai menu bawah.

- **Nama tugas** adalah judulnya dan langsung bisa diketik di tempat. Ukurannya turun kalau namanya panjang, sama seperti Kerjakan dulu.
- **Deadline** dipilih lewat tiga gelembung berisi hari, tanggal, dan jam. Namanya (Besok, Kelas berikutnya, Pilih tanggal) selalu di bawah gelembung.
  - Gelembung ketiga berisi tanggal yang dipilih dari kalender. Menekannya membuka kalender.
  - "Kelas berikutnya" butuh matkul. Kalau matkulnya belum ada, gelembungnya berisi ikon matkul, dan menekannya membuka pilihan matkul.
  - Kalau tanggal yang terbaca sama dengan kelas berikutnya, gelembung tengah yang terpilih.
- **Matkul** menyebut kalau isinya diambil dari nama tugas.
- **Tambahan** tertutup saat menambah, dan terbuka kalau salah satu isinya sudah terisi.
- **Tugas mingguan** punya baris Tugas terdekat dengan tombol Lewati.
- **Hapus** ada di pojok kanan atas, hanya saat mengubah. Setelah dihapus, muncul Pesan dengan Batalkan.
- **Lewati** memindahkan tugas terdekat ke minggu berikutnya, dengan Pesan dan Batalkan.
- Simpan tanpa nama menampilkan tanda "Nama tugas wajib diisi" di bawah judul.

Layar yang sudah dibuat: tambah, pilih tanggal, nama kosong, dari WhatsApp (tidak dipakai lagi), ubah mingguan, dan Hari ini setelah tugas dihapus.

## Layar: Projek (HP)

- Satu gelembung untuk satu projek, urut dari yang paling mendesak. Lingkaran luarnya menunjukkan progres: oranye kalau ketinggalan, hijau kalau sesuai jadwal atau selesai.
- Menekan gelembung mengganti judul, status, deadline, dan langkah berikutnya. Lebih dari tiga projek: gelembungnya digeser ke samping.
- "Buat projek" ada di kanan atas. Tombol tambah di menu tetap untuk tugas.

## Layar: Detail projek (HP)

- **Jalur batu:** satu batu untuk satu langkah, jaraknya rata dari tepi ke tepi. Hijau selesai, putih berwajah sedang dikerjakan, oranye telat, bening belum. Kalau langkahnya lebih dari 10, batunya dibagi jadi dua baris.
- Di bawahnya, progres dibandingkan dengan waktu yang sudah berjalan, dihitung dari tanggal langkah pertama sampai deadline.
- **Tahap** memakai pil yang sama dengan Hari ini, dan hanya langkah dari satu tahap yang tampil.
- Tumpukan batu di kanan baris menunjukkan ukuran langkah.
- Menekan langkah membuka lembar pilihan: Pecah lagi, Ubah, Hapus. Pecah lagi untuk langkah sedang dan besar. Hasilnya 3 sampai 5 langkah kecil, jadi jumlah poinnya boleh naik.
- **Tambah dan Ubah langkah** memakai lembar yang sama: nama, ukuran, tanggal, dan siapa yang mengerjakan. Tanggalnya dihitung Todu dan bisa diganti.
- **Hapus langkah, Hapus projek, dan Tandai selesai** langsung berlaku, dengan Pesan dan Batalkan. Progres dan jalur batunya dihitung ulang.
- **Ubah projek** berisi nama, deadline, dan anggota. Mengganti deadline menghitung ulang tanggal langkahnya.
- Tombol bawah: Tambah langkah. Kalau ketinggalan, berubah jadi "Bagi ulang tanggal" dengan tombol tambah di sampingnya.
- Pesan dengan Batalkan menggantikan tombol bawah untuk sementara, tidak menumpuk di atas kartu.

Layar yang sudah dibuat: tiga pilihan projek, belum ada projek, detail (dua tahap), pilihan langkah, pecah langkah, menu projek, ketinggalan, setelah dibagi ulang, tambah dan ubah langkah, tanggal langkah, langkah ditambah dan dihapus, ubah projek, deadline projek, projek ditandai selesai, dan projek dihapus.

## Layar: Buat projek dan cek draf (HP)

- **Nama projek** adalah judulnya, sama seperti nama tugas. Tombol bawah redup sampai nama dan deadline terisi.
- **Soal** dipilih lewat tiga gelembung: PDF, Foto, Cerita. PDF dan Foto membuka peringatan data pribadi dulu, sebelum memilih file. Di laptop peringatannya selalu tampil di kartu, dan filenya bisa diseret. Boleh lebih dari satu, misalnya PDF ditambah cerita. "Pakai template" membuka lembar berisi teman sekelompok dan empat template.
- **Pertanyaan AI:** satu pertanyaan satu layar. Batu di atas menunjukkan nomor pertanyaan, dan Lewati selalu ada di kanan atas. Pertanyaan yang jawabannya sudah ada di soal tidak ditampilkan.
- Gelembung jawaban yang dipilih berubah putih dengan batu centang di kanan atas. Pertanyaan 3 boleh lebih dari satu jawaban.
- **Sedang menyusun:** satu batu besar berwajah di depan gunung, dan tiga tahap proses di kartu putih.
- **Gagal, API key kosong, jatah habis:** susunannya sama dengan sedang menyusun. Kartunya menyebut masalah dan jalan keluarnya, dan template selalu ditawarkan.
- **Cek draf:** kapasitas di atas, langkah per tahap di bawah. Bilahnya hijau kalau cukup. Kalau kurang, bagian yang tidak tertampung berwarna oranye.
- Contoh alur ini terjadi Kamis, 31 Desember 2026, sehari sebelum langkah pertama Projek akhir RKPL.

Layar yang sudah dibuat: masih kosong, terisi, peringatan sebelum unggah, ceritakan singkat, tiga pertanyaan, sedang menyusun, AI gagal, API key kosong, jatah AI habis, cek draf, dan kapasitas kurang.

## Layar: Kuliah (HP)

Urutan dari atas: minggu, nama hari, kesibukan, batu besar, enam hari, daftar kelas, menu.

- **Satu hari jadi fokus.** Enam batu hari di tengah menunjukkan kesibukan seminggu, dan menekannya mengganti nama hari, batu besar, dan daftar kelas.
- Hari yang dibuka berwarna putih. Hari ini bergaris kuning kalau yang dibuka hari lain.
- **Kesibukan** ditebak dari jam kuliah hari itu: sampai 2 jam Longgar, sampai 4 jam Sedang, lebih dari itu Padat. Tombol putih berpensil dan batu besarnya membuka lembar kesibukan.
- **Lembar kesibukan** menampilkan tebakan app, empat pilihan dengan jatah poinnya, dan masa berlaku: setiap hari itu atau satu tanggal saja.
- **Menekan kelas** membuka pilihan: Ubah jam atau ruang, Liburkan minggu ini, Ubah matkul. Pindah hari hanya lewat Ubah matkul, jadi lembar ubah jam tidak punya baris Hari.
- **Kelas yang diliburkan** tetap ada di daftar dengan tulisan redup dan tanda Diliburkan. Jam kuliah hari itu dihitung ulang, jadi kesibukannya bisa ikut turun.
- **Bentrok:** batu tanda seru di atas harinya, dan tanda Bentrok di kedua kelas. Lembar ubah jam memberi tahu sebelum disimpan, tetapi tidak melarang.
- Setiap perubahan memunculkan Pesan dengan Batalkan.
- **Tanggal minggu** di kiri atas membuka daftar minggu. Minggu ujian diberi keterangan.

Layar yang sudah dibuat: Senin sampai Sabtu, ubah kesibukan, kesibukan diubah, pilihan kelas (Jarkom dan MSPD), kelas diliburkan, ubah jam atau ruang, dan kelas bentrok. Tombol Tempel jadwal ada di kanan atas. Kalau jadwalnya belum ada, layar Kuliah hanya berisi ajakan menempel jadwal.

## Layar: Ubah matkul (HP)

Dibuka dari pilihan kelas di Kuliah. Susunannya sama dengan Ubah tugas, tanpa menu bawah.

- **Nama lengkap** adalah judulnya. Singkatan ada di kanan atas, dan itu yang dipakai di jadwal.
- Tulisan "Ubah matkul untuk seterusnya" di atas judul mengingatkan bahwa perubahannya tidak hanya untuk satu minggu.
- **Hari** dipilih lewat enam batu hari yang sama dengan Kuliah, tanpa tanggal. Raut batunya langsung menunjukkan kesibukan setelah kelasnya pindah.
- **Pre-test** berupa sakelar, tanpa topik atau materi.
- **Pengingat absen** bawaannya saat kelas mulai, jadi ikut berubah kalau jamnya diubah.
- **Jam** dipilih lewat roda jam, **ruang** dan **singkatan** diketik. Ruang yang sudah dipakai kelas lain bisa langsung ditekan.
- Setelah Simpan, layar kembali ke hari kelas itu di Kuliah, dengan Pesan dan Batalkan.

Layar yang sudah dibuat: Jarkom, pre-test nyala, MSPD, pindah hari ke Sabtu, dan Kuliah setelah pre-test ditambah dan setelah pindah hari. Nama lengkap MSPD belum ada di brief, jadi judulnya masih singkatan.

## Layar: Pengaturan (HP)

Dibuka dari ikon Pengaturan di Hari ini. Semua layarnya memakai tombol kembali di kiri atas, tanpa menu bawah.

- **Halaman utama:** enam gelembung seragam (Notifikasi, Semester, Kesibukan, Alamat SPADA, API key Gemini, Cadangan data). Isinya ikon berwarna dan keadaan saat ini. Suasana, Panduan awal, dan Keluar ada di kartu kaca di bawahnya.
- **Suasana:** tiga lingkaran bergambar pemandangan. Pilihannya langsung berlaku begitu ditekan, jadi layar di belakang lembar ikut berubah. Selesai hanya menutup lembar.
- **Notifikasi:** tujuh jenis dibagi ke tiga pil: Harian, Kuliah, Deadline. Contoh notifikasinya tampil di atas, mengikuti pil yang dibuka. Hanya Pagi dan Malam yang punya jam.
- **Semester:** gelembung Mulai, Minggu ini, dan Berakhir. Mulai dan Berakhir membuka kalender. Di bawahnya daftar libur dan minggu ujian, urut tanggal. Libur memilih satu tanggal, minggu ujian memilih rentang.
- **Kesibukan:** enam hari untuk aturan tiap minggu. Perubahan untuk satu tanggal dilakukan dari Kuliah.
- **API key:** tiga langkah bernomor dan kotak tempel. Simpan sekaligus mengetes key. Kalau ditolak, tandanya muncul tepat di bawah kotak. Setelah tersimpan hanya 4 karakter terakhir yang tampil.
- **Hapus key** langsung berlaku, dengan Pesan dan Batalkan, sama seperti hapus tugas.
- Isian pendek dan konfirmasi (SPADA, cadangan, keluar) memakai lembar, bukan layar baru.
- Tanggal semester, minggu ujian, alamat SPADA, dan potongan key adalah contoh, bukan data asli.

Layar yang sudah dibuat: halaman utama, suasana (pagi dan malam), alamat SPADA, cadangan, cadangan tersimpan, keluar, Semester, tiga pil Notifikasi, Kesibukan, ubah Senin, dan API key (kosong, ditempel, salah, berhasil, tersimpan, dihapus).

## Layar: Masuk (HP)

- Ikon Todu di atas judul besar, lalu satu batu besar dan dua isian. Tidak ada tautan daftar, karena akun dibuat dari dashboard.
- Tombol Masuk redup sampai email dan kata sandi terisi. Kalau salah, batunya cemas dan pesannya muncul di bawah isian. Emailnya tetap terisi.

## Layar: Panduan awal (HP)

- **Satu langkah satu layar.** Tujuh batu kecil di atas menunjukkan posisi: hijau sudah lewat, berwajah sedang dibuka, bening belum.
- Kembali di kiri, Lewati di kanan. Langkah 1 tidak punya Lewati, karena tanggal semester wajib diisi.
- Langkah yang perlu menyalin sesuatu (SPADA, API key) memakai tiga petunjuk bernomor dan kotak tempel. Hasil tesnya muncul di bawah kotak.
- **Langkah 7** meminta izin notifikasi dan alarm, lalu mengirim notifikasi percobaan.
- **Daftar panduan** di Pengaturan menampilkan ketujuh langkah dan membuka langkah yang dipilih.
- Di HP, setelah masuk langsung ke langkah 7. Langkah 1 sampai 6 dibuka lewat Pengaturan, sesuai brief.

Layar yang sudah dibuat: Masuk (kosong, terisi, salah), daftar panduan, dan ketujuh langkah beserta keadaannya. Melewati langkah 2 juga melewati langkah 3, karena belum ada jadwal yang bisa dicek.

## Layar: Tempel jadwal (HP)

- **Menempel:** tiga petunjuk bernomor dan satu kotak besar. Setelah ditempel, kotaknya menunjukkan jumlah baris.
- **Hasil:** jumlah matkul yang terbaca jadi judulnya. Kelas dibagi per hari lewat pil, dan pre-test tinggal dicentang.
- **Baris yang tidak terbaca** muncul di pil paling depan, "Belum lengkap", bersama teks aslinya. Cukup isi bagian yang kosong. Simpan jadwal redup sampai barisnya lengkap.
- **Baca dengan AI** ada di baris yang belum lengkap, dan di samping "Baca jadwal" kalau teksnya tidak terbaca sebagai tabel. Selama kotaknya kosong, tombol itu bertuliskan "Dari screenshot". Gambar juga bisa ditempel langsung ke kotaknya. Screenshot-nya boleh sampai 5 sekaligus, dan yang tumpang tindih tidak jadi ganda. Sebelum dikirim, selalu ada peringatan data pribadi dan pilihan mengirim teks atau screenshot.
- **AI gagal, API key kosong, jatah habis:** selalu menawarkan mengisi sendiri. Matkul yang sudah terbaca tidak hilang.
- **Tempel ulang:** kalau jadwal lama sudah ada, yang tampil hanya matkul yang berubah, dan jadwal lama baru diganti setelah disimpan.

Layar yang sudah dibuat: menempel (kosong dan terisi), satu baris tidak terbaca, lengkapi baris, hasil, kirim ke AI, AI membaca, tiga keadaan gagal, tempel ulang (kosong, terisi, yang berubah), dan Kuliah tanpa jadwal.

## Lembar kecil (HP)

Semua pilihan singkat muncul sebagai lembar di atas layar asalnya. Menekan area gelap menutupnya tanpa menyimpan.

- **Pilih matkul:** semua matkul tampil sekaligus dalam tiga kolom. Menekan satu langsung memakainya, tanpa tombol simpan. "Tanpa matkul" selalu ada di bawah.
- **Catatan** diketik di atas papan ketik, **link** ditempel. Setelah terisi, tombolnya menampilkan batu centang.
- **Pilih jam** memakai roda jam dan menit, dengan pil untuk jam yang paling sering dipakai: kelas mulai atau 23.59. Menit bergeser per 5.
- **Jam kelas** punya Mulai dan Selesai di satu lembar, dan lamanya langsung terlihat. Lembar yang sama dipakai di Ubah matkul dan Lengkapi baris.
- **Detail kelas** dibuka dari gelembung di Hari ini: jam lengkap, nama ruang lengkap, dan tugas matkul itu. Kalau tugasnya belum ada, barisnya menjadi Tambah tugas.
- **Tambahan** di tugas baru membuka pengulangan, catatan, dan link.

## Widget 4x2

Arahnya "Kerjakan dulu", sama seperti bagian atas layar Hari ini. Versi sebelumnya (foto sempit di kiri, daftar putih di kanan) ditolak.

- **Tugas paling mendesak** jadi judul besar dengan sisa waktu dan tombol centang besar. Dua tugas berikutnya ada di pil putih, lalu tombol tambah.
- Urutannya sama dengan Hari ini: telat, hari ini, lalu 7 hari ke depan.
- **Nama panjang** memakai Judul kecil dua baris, dan sisa waktunya pindah ke samping "Kerjakan dulu". Di pil, nama panjang dipotong dengan titik-titik.
- **Setelah dicentang**, tombolnya hijau dan judulnya redup beberapa detik. Menekannya lagi membatalkan. Setelah itu tugas berikutnya naik menjadi judul.
- **Kosong:** batu tersenyum, "Tidak ada deadline 7 hari ke depan", dan tombol Tambah tugas.
- Menekan batu di pil mencentang tugasnya, menekan bagian lain membuka app.
- Tombol centang, batu di pil, dan karakternya memakai aset 3D yang sama dengan di app.
- Satu tugas saja: pilnya diganti tombol Tambah tugas. Belum masuk akun: "Masuk dulu untuk melihat tugasmu" dan tombol Buka Todu.
- Tugas yang deadline-nya bukan hari ini memakai tanda putih berikon kalender.
- Pemandangannya gambar tetap dari `aset-todu/latar-widget.jpg`, tanpa kaca buram, karena widget Android tidak bisa memburamkan latar.

## Notifikasi

- Yang diatur Todu hanya ikon, judul, teks, dan tombol. Bentuk dan warna kartunya mengikuti HP, jadi kartu gelap di desain ini hanya gambaran.
- Tanda satu warna Todu ada di depan nama app, sama seperti ikon kecil notifikasi di Android.
- Judul berisi hal terpenting dan jamnya. Teks kedua hanya kalau perlu.
- Warna ikon sama dengan baris jenisnya di Pengaturan, Notifikasi.
- Tombol Selesai hanya muncul kalau isinya satu tugas.
- Delapan contohnya mengikuti tabel di brief, masing-masing di layar kunci dengan jam dan tanggalnya.

## Layar laptop

Dirancang di 1440 x 900, di halaman **Todu: layar laptop**. Semua layar laptop di brief sudah ada, masing-masing pagi dan malam.

- **Tepi 80.** Langit kiri untuk judul, gunung di kanan dibiarkan terbuka, jalan batu di tengah tidak ditutup, dan daftarnya di padang sebelah kanan.
- **Menu atas** menggantikan menu bawah: logo di kiri, tiga halaman di tengah, hari dan Pengaturan di kanan.
- **Judul laptop** 112 / 108, satu baris. Nama yang lebih dari 14 huruf memakai **Judul laptop sedang** 88 / 88, dan pertanyaan memakai **Judul laptop kecil** 76 / 80. Tombol selesai ada di ujung judulnya, ukuran 84.
- **Gelembung kelas** 132. Bentuk dan isinya sama dengan HP.
- **Input cepat** selalu terlihat di kiri bawah, jadi tidak perlu membuka papan ketik dulu.
- **Projek:** gelembung 140 di kiri. Kartu kanannya memuat jalur batu projek yang dipilih, langkah berikutnya, dan tombol Buka projek. Buat projek baru ada di kiri bawah, di tempat yang sama dengan input cepat.
- **Kuliah:** batu kesibukan 226 duduk di samping jalan. Enam hari di kiri berukuran 66 x 114, dan daftar kelasnya di kanan dengan nama ruang lengkap. Pilih minggu dan Tempel jadwal ada di kiri bawah.
- **Detail projek:** langkahnya ada di jalan batu. Batu yang selesai jadi hijau bercentang dari yang terdekat, karakter batu berdiri di langkah yang sedang dikerjakan, dan sisanya tetap batu biasa menuju gunung. Gelembung di kiri menunjukkan progres, waktu berjalan, dan sisa hari.
- **Tambah dan Ubah tugas:** semua isian langsung terlihat, tanpa bagian Tambahan yang harus dibuka. Simpan dan Batal ada di kiri bawah, Hapus di samping tulisan Ubah tugas.
- **Buat projek:** file soal bisa diseret ke kotak bergaris putus di kanan. Peringatan data pribadi langsung tertulis di bawahnya, jadi tidak perlu lembar terpisah seperti di HP.
- **Pertanyaan AI:** urutan dan Lewati ada di samping tulisan Pertanyaan. Pilihan pertanyaan 1 berdiri di jalan batu, dari dekat sampai jauh. Pertanyaan 2 dan 3 memakai gelembung di kiri.
- **Cek draf:** gelembung pertama membandingkan poin yang dibutuhkan dengan yang tersedia. Karakter di awal jalan tersenyum kalau cukup, dan cemas dengan jalan keluarnya kalau kurang.
- **Tempel jadwal:** tabel yang ditempel langsung tampil berkolom, jadi salah salin ketahuan sebelum dibaca. Hasilnya memakai enam hari yang sama dengan Kuliah, dengan jumlah kelas di bawah tiap batu.
- **Baris yang belum lengkap** diisi langsung di kartu kanan, tanpa lembar. Harinya bertanda seru, dan teks aslinya ada di bawah isian.
- **Ubah matkul:** karakter di jalan batu menunjukkan kesibukan hari itu setelah diubah.
- **Panduan awal:** karakter berjalan di jalan batu. Tiap langkah selesai, batunya jadi hijau dan karakternya maju satu batu, makin kecil ke arah gunung. Hanya ada logo dan Lewati di atas, tanpa menu. Langkahnya dihitung dari 6, karena langkah 7 khusus HP.
- **Pengaturan:** pilihan Suasana langsung terlihat di kartu kanan, tidak lewat lembar. Tidak ada halaman yang terpilih di menu atas.
- **Masuk:** isian dan tombol Masuk ada di satu kartu kaca. Karakternya cemas kalau email atau kata sandinya salah.
- **Keadaan khusus** ada di dua kolom kanan halaman yang sama. Yang kosong, gagal, atau sedang bekerja memakai karakter besar di samping jalan dan satu kartu pesan di kanan.
- **Projek ketinggalan:** batu langkah yang telat jadi oranye, dan karakter cemas berdiri di atasnya.
- **Tempel ulang:** hari yang berubah berwarna putih, supaya kelihatan sebelum disimpan.
- **Nama di bawah gelembung** memakai bayangan halus supaya terbaca di atas bunga.
- **Karakter dengan keterangan** selalu berdiri di batu yang sama, di sekitar x 630 dan y 830. Satu layar paling banyak satu, kecuali pilihan pertanyaan 1.
- Teks putih tanpa alas jangan ditaruh di padang bunga kanan bawah, karena sulit dibaca.
- Bahan kartu mengikuti tabel Bahan kartu, dan suasana malam memakai mode yang sama.
## Belum ada

Semua layar di brief sudah ada, untuk HP dan laptop. Yang belum diuji: huruf yang diperbesar, lebar laptop selain 1440, dan lembar kecil versi laptop (pilih matkul, pilih jam, catatan, link).
