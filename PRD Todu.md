# PRD Todu

Dec 24, 2026 · @wahid

## Ringkasan

Todu adalah app pribadi untuk mahasiswa: tiap dibuka, langsung terlihat apa yang harus dikerjakan hari ini. Bentuknya app Android dengan pengingat dan widget, ditambah versi web untuk laptop. Namanya gabungan dari “to-do” dan “due”.

| Masalah | Jawaban app |
| --- | --- |
| Tugas dan deadline terlewat | Satu daftar yang urut dari paling mendesak, dengan pengingat |
| Projek akhir menumpuk di belakang | AI memecah projek jadi langkah kecil, app memberi tiap langkah deadline |
| Lupa absen online | Pengingat saat kelas mulai, dengan pintasan ke halaman login SPADA |
| Lupa ada pre-test | Diingatkan pukul 19.00 sehari sebelumnya dan 1 jam sebelum kelas |
| Tugas mingguan dicatat berulang | Sekali buat, muncul sendiri sampai akhir semester |

**Ukuran berhasil (usulan), dinilai setelah 4 minggu pemakaian:**

- Tidak ada deadline yang terlewat karena lupa.
- Tidak ada absen SPADA yang terlewat karena lupa.
- App dibuka minimal 5 hari dalam seminggu.
- Semua langkah projek selesai paling lambat sehari sebelum deadline projek.

## Ruang lingkup

Versi 1 berisi 10 fitur dan dibangun dalam tiga tahap. Tahap A sudah bisa dipakai sendiri sebelum B dan C selesai.

| Kode | Fitur | Tahap |
| --- | --- | --- |
| F1 | Tugas dan deadline | A |
| F2 | Tugas mingguan | A |
| F3 | Projek dan progres | A |
| F4 | Jadwal kuliah | A |
| F5 | Sinkron HP dan laptop | A |
| F6 | Pengingat absen | B |
| F7 | Pengingat pre-test | B |
| F8 | Notifikasi harian | B |
| F9 | Widget 4×2 | B |
| F10 | AI pemecah projek | C |

Sebelum tahap C, langkah projek diisi dari template yang bisa diubah.

## Aturan tiap fitur

### F1. Tugas dan deadline

- Isi wajib hanya nama. Deadline, jam, matkul, catatan, dan link opsional. Jam yang kosong dianggap 23.59. Deadline bisa dipilih lewat kalender dan jam, atau ditulis langsung di nama tugas. Pilihan di kalender mengalahkan tanggal yang terbaca dari teks.
- Input cepat membaca tanggal di akhir kalimat: “laporan jarkom jumat” menjadi tugas dengan deadline Jumat. Kalau ada nama matkul, “minggu depan” berarti jam mulai kelas matkul itu di minggu depan. Tanpa matkul, artinya 7 hari lagi.
- Singkatan matkul di nama tugas otomatis menghubungkan tugas ke matkulnya.
- Urutan daftar: telat, hari ini, 7 hari ke depan, nanti, tanpa deadline.
- Tugas yang dihapus bisa dibatalkan.

* Tugas yang telat lebih dari 7 hari ditanyakan sekali: kerjakan, ganti deadline, atau hapus.

### F2. Tugas mingguan

- Dibuat dengan menulis “tiap jumat” atau mencentang “Ulangi tiap minggu”.
- Hanya kemunculan terdekat yang tampil.
- Yang belum selesai tetap tampil sebagai telat, dan yang minggu ini tetap muncul.
- Satu minggu bisa dilewati. Pengulangan berhenti di tanggal akhir semester.

### F3. Projek dan progres

- Projek punya nama, deadline, tahap, dan langkah. Tiap langkah berukuran kecil (bobot 1), sedang (2), atau besar (3).
- App menaruh langkah sesuai kapasitas tiap hari, dari besok sampai H-1 deadline. H-1 adalah tanggal selesai terakhir, jadi hari deadline kosong sebagai cadangan.
- Hari kerja projek Senin sampai Sabtu. Tanggal yang ditandai libur dilewati.
- Progres adalah jumlah bobot langkah selesai dibagi total bobot, termasuk langkah anggota lain.
- Kalau ada langkah telat, muncul tanda ketinggalan dan tombol “Bagi ulang” yang menghitung ulang tanggal sisa langkah.
- Kalau kebutuhan projek melebihi sisa kapasitas, app mengatakannya sebelum projek disimpan.
- Untuk projek kelompok, tiap langkah bisa diberi nama anggota. Hanya langkah milik sendiri yang masuk Hari ini, notifikasi, dan widget. Langkah tanpa nama dianggap milik sendiri. Dari tiap projek, yang tampil di Hari ini hanya langkah berikutnya, ditambah langkah yang jatuh tempo hari ini atau telat.

**Kapasitas harian** membuat jadwal projek mengikuti kesibukan. Satu poin kapasitas menampung satu poin bobot langkah.

| Kesibukan | Jam kuliah hari itu | Kapasitas |
| --- | --- | --- |
| Longgar | Sampai 2 jam | 3 poin |
| Sedang | Lebih dari 2 sampai 4 jam | 2 poin |
| Padat | Lebih dari 4 jam | 1 poin |
| Libur | Minggu, tanggal libur, dan minggu ujian | 0 |

- App menebak kesibukan dari jadwal kuliah. Pengguna bisa mengubahnya sendiri per hari, misalnya karena organisasi atau kerja, atau untuk satu tanggal saja.
- Pilihan pengguna selalu mengalahkan tebakan app.
- Kapasitas berkurang 1 poin kalau besoknya ada pre-test, dan 1 poin kalau ada tugas lain yang deadline-nya hari itu.
- Kapasitas dipakai bersama oleh semua projek, jadi langkah dari beberapa projek tidak menumpuk di hari yang sama. Hanya langkah milik sendiri yang memakai kapasitas. Langkah anggota lain tetap diberi tanggal sesuai urutannya.
- Langkah yang tidak muat dalam sehari dibagi ke beberapa hari.
- Perhitungan ini dilakukan app. Jadwal kuliah tidak dikirim ke Gemini.

### F4. Jadwal kuliah

- Tiap matkul berisi nama, singkatan, hari, jam, ruang, dan tanda pre-test.
- Semester punya tanggal mulai dan akhir. Tanggal libur dan minggu ujian mematikan semua pengingat kelas. Minggu ujian juga menghentikan langkah projek, kecuali projek yang deadline-nya jatuh di minggu itu.
- Kelas hari ini tampil di atas daftar tugas.

**Cara mengisi jadwal**:

1. Tempel tabel jadwal dari web kampus, di laptop atau HP. App membaca matkul, hari, jam, dan ruang tanpa AI. Kolom lain diabaikan.
2. Kalau ada baris yang tidak terbaca, tombol “Baca dengan AI” mengirim teks atau screenshot jadwal ke Gemini. AI hanya berjalan kalau tombolnya ditekan. Cadangan ini dibuat di tahap C.
3. Edit manual hanya untuk membetulkan. Baris yang tidak terbaca tetap muncul di daftar, dan cukup dilengkapi bagian yang kosong. Tidak ada form isi jadwal dari nol.

Hasil dari cara 1 dan 2 selalu tampil sebagai daftar yang dicek dulu sebelum disimpan.

**Perubahan jadwal:** kelas yang pindah bisa diubah “Hanya minggu ini” atau “Seterusnya”, dan kelas kosong bisa diliburkan minggu itu saja. Keduanya dilakukan dari layar Kuliah. Perubahan lewat layar Ubah matkul selalu berlaku seterusnya. Jadwal yang bentrok diberi tanda, tapi tetap bisa disimpan.

**Jadwal direvisi kampus:** tabel cukup ditempel ulang. App menunjukkan apa yang berubah sebelum disimpan, dan tanda pre-test tetap ada.

### F5. Sinkron HP dan laptop

- Data disimpan di perangkat dulu, lalu dikirim saat ada internet.
- Kalau satu item diubah di dua perangkat, perubahan terakhir yang dipakai.
- Data bisa diunduh sebagai cadangan.

**Login:** email dan kata sandi, cukup sekali di tiap perangkat. Pendaftaran ditutup dulu, jadi akun baru hanya bisa dibuat dari dashboard Supabase. Data tiap akun terpisah. Tanpa internet, app tetap terbuka dengan data yang sudah ada di perangkat. Kata sandi SPADA tidak disimpan.

### F6. Pengingat absen

- Satu notifikasi saat kelas mulai. Absen SPADA biasanya ditutup 30 menit setelahnya.
- Mengetuk notifikasi membuka halaman login SPADA. Alamatnya diisi sekali di Pengaturan.
- App hanya mengingatkan. Status absen tidak dicatat.

### F7. Pengingat pre-test

- Matkul bertanda pre-test diingatkan dua kali: di notifikasi 19.00 sehari sebelumnya dan 1 jam sebelum kelas.
- Hanya pengingat. Tidak ada tugas belajar, topik, atau materi.
- Tanda pre-test tampil di kelas hari ini dan di jadwal seminggu.
- Kelas Senin tetap diingatkan Minggu malam.

### F8. Notifikasi harian

- Jam pagi dan malam bisa diubah.
- Kalau tidak ada isinya, notifikasi tidak dikirim.
- Hari Minggu tidak memuat langkah projek.

* Pengingat 3 jam dan 10 menit sebelum deadline berlaku untuk tugas dan deadline projek, bukan untuk tiap langkah projek.
* Pengingat 3 jam yang jatuh antara 22.00 dan 06.00 tidak dikirim, karena sudah diwakili notifikasi 19.00. Pengingat 10 menit selalu dikirim.
* Tombol “Selesai” hanya muncul kalau notifikasinya berisi satu tugas. Kalau lebih, notifikasi membuka daftarnya.

### F9. Widget 4×2

- Menampilkan tiga tugas terdekat dengan sisa harinya, kotak centang, dan tombol tambah.
- Tombol tambah membuka kotak tulis kecil di atas layar utama. App-nya tidak ikut terbuka, kecuali “Isi lengkap” ditekan.
- Kalau kosong, tertulis “Tidak ada deadline 7 hari ke depan”.
- Latarnya mengikuti pilihan suasana di Pengaturan.

### F10. AI pemecah projek

- Masukan: nama projek dan deadline (keduanya wajib), serta soal dalam bentuk PDF, foto, atau cerita singkat.
- AI boleh bertanya maksimal 3 hal, lalu menyusun tahap, langkah, dan ukurannya. Tanggal dihitung app, bukan AI.
- Langkah harus konkret, misalnya “Buat halaman login”, bukan “Kerjakan aplikasi”.
- Hasilnya selalu draf yang dicek dulu sebelum disimpan.
- “Pecah lagi” membagi satu langkah menjadi 3 sampai 5 bagian.
- Saat projek disusun ulang, langkah yang sudah selesai tidak berubah.
- Kalau AI gagal, template biasa tetap bisa dipakai.

**Pertanyaan AI.** Hanya diajukan kalau jawabannya belum ada di soal, dan semuanya boleh dilewati:

1. Sudah sampai mana? Langkah yang sudah beres tidak dimasukkan.
2. Sendiri atau berkelompok, dan bagianmu apa? Ini menentukan langkah yang masuk Hari ini.
3. Apa saja yang harus dikumpulkan? Misalnya laporan, aplikasi, slide, atau video.

**Konteks yang dikirim ke Gemini** setiap kali memecah projek:

| Konteks | Isi |
| --- | --- |
| Instruksi tetap | Cara menyusun dan aturan langkah di bawah |
| Projek | Nama, soal, dan jawaban atas pertanyaan AI |
| Kapasitas | Total poin yang tersedia sampai deadline, tanpa jadwal kuliah |
| Kebiasaan | Ringkasan jenis langkah yang sering telat atau dihapus, kalau sudah ada |

**Aturan langkah:**

- AI mendaftar dulu semua yang dikumpulkan dan dinilai, lalu menyusun langkah mundur dari hasil akhir.
- Tiap langkah diawali kata kerja dan jelas kapan selesainya.
- Ukuran kecil sampai 1 jam, sedang 1 sampai 2 jam, besar 2 sampai 3 jam. Lebih dari itu dipecah lagi.
- Langkah pertama ringan. Uji coba, revisi, dan pengumpulan punya langkah sendiri.
- AI tidak menulis tanggal dan tidak menambah syarat yang tidak ada di soal.
- App memeriksa hasilnya. Kalau ada bagian soal yang belum tercakup atau langkah yang terlalu besar, Gemini diminta memperbaiki sekali sebelum draf ditampilkan.

Instruksi disimpan di server, jadi bisa diperbaiki tanpa memasang ulang app. Instruksi final ditentukan setelah diuji dengan 3 soal asli.

**API key Gemini:** tiap pengguna mengisi key miliknya sendiri di Pengaturan, sekali saja.

- Key disimpan terenkripsi di server dan hanya dipakai untuk permintaan pemiliknya. App hanya menampilkan 4 karakter terakhir.
- App mengetes key saat disimpan dan menyediakan tombol hapus.
- Kalau key kosong, salah, atau jatahnya habis, app memberi tahu dan memakai template. Fitur lain tetap jalan.

## Jadwal notifikasi

Ada tujuh jenis notifikasi. Semuanya dijadwalkan di HP, jadi tetap muncul tanpa internet.

| Waktu | Isi | Tombol |
| --- | --- | --- |
| 06.30 | Deadline hari ini dan satu langkah projek | Buka |
| 19.00 | Deadline besok yang belum selesai, dan pre-test besok | Selesai, Ingatkan 1 jam lagi |
| H-3 projek, 06.30 | Projek yang deadline-nya tinggal 3 hari, digabung ke notifikasi pagi | Buka |
| 1 jam sebelum kelas | Pengingat pre-test, hanya untuk matkul bertanda pre-test | Buka |
| Saat kelas mulai | Kelas, ruang, dan pengingat absen | Buka SPADA |
| 3 jam sebelum deadline | Tugas atau projek yang belum selesai | Selesai, Buka |
| 10 menit sebelum deadline | Peringatan terakhir untuk mengumpulkan, kalau belum selesai | Selesai, Buka link |

Contoh untuk Jarkom, Kamis 13.00:

1. Rabu 19.00: “Besok pre-test Jarkom 13.00.”
2. Kamis 12.00: “Pre-test Jarkom 13.00. Baca ulang sebentar.”
3. Kamis 13.00: “Jarkom mulai, Lab 2. Jangan lupa absen di SPADA.”

## Alur dan layar

Menu utama berisi tiga halaman: Hari ini, Projek, dan Kuliah.

### Pertama kali dipakai

Setelah login, app menampilkan panduan langkah demi langkah. Tiap layar hanya berisi satu hal, petunjuk singkat, dan satu tombol utama.

| Langkah | Petunjuk di layar | Boleh dilewati |
| --- | --- | --- |
| 1. Semester | Isi tanggal mulai dan akhir | Tidak |
| 2. Jadwal kuliah | Cara menyalin tabel dari web kampus, lalu kotak untuk menempel | Ya |
| 3. Cek jadwal | Betulkan yang salah, centang matkul yang ada pre-test | Ya |
| 4. Kesibukan | Tebakan app per hari, ubah kalau tidak cocok | Ya |
| 5. SPADA | Tempel alamat halaman login | Ya |
| 6. API key Gemini | Tombol ke Google AI Studio, cara membuat key, kotak tempel, lalu tes otomatis | Ya |
| 7. Notifikasi, khusus HP | Izin notifikasi dan alarm, lalu kirim notifikasi percobaan | Ya |

- Tiap langkah langsung dites, jadi salah isi ketahuan saat itu juga.
- Kalau app ditutup, panduan lanjut dari langkah terakhir.
- Langkah yang dilewati tetap bisa dibuka dari Pengaturan.
- Langkah 1 sampai 6 disarankan di laptop. Di HP cukup login, lalu langkah 7. Langkah lainnya tetap bisa dibuka di HP lewat Pengaturan.

### Sehari-hari

1. Pagi: notifikasi memberi tahu deadline dan satu langkah projek.
2. Di kampus: absen setelah diingatkan, tugas baru dicatat lewat input cepat atau widget.
3. Sore atau malam: kerjakan yang teratas di laptop, lalu centang.
4. Pukul 19.00: cek deadline dan pre-test besok.
5. Kalau ketinggalan: tekan “Bagi ulang”.

### Daftar layar

| Layar | Isi utama |
| --- | --- |
| Hari ini | Kelas hari ini, input cepat, daftar tugas |
| Projek | Semua projek, progres, tanda ketinggalan |
| Detail projek | Tahap, langkah, “Bagi ulang”, “Pecah lagi” |
| Buat projek | Unggah soal, pertanyaan AI, cek draf |
| Kuliah | Jadwal seminggu dan tombol “Tempel jadwal” |
| Ubah matkul | Jam, ruang, pre-test, jam pengingat absen |
| Ubah tugas | Deadline, matkul, pengulangan, catatan, link |
| Pengaturan | Jam notifikasi, semester, tanggal libur, kesibukan per hari, alamat SPADA, API key Gemini, suasana, akun, cadangan |
| Masuk | Email dan kata sandi, muncul sekali di tiap perangkat |
| Panduan awal | Tujuh langkah setelah login pertama, bisa dibuka lagi dari Pengaturan |

**Suasana:** latar app punya versi pagi dan malam, dipilih di Pengaturan.

| Pilihan | Yang terjadi |
| --- | --- |
| Pagi | Selalu memakai latar pagi |
| Malam | Selalu memakai latar malam |
| Otomatis (bawaan) | Malam dari pukul 18.00 sampai 05.00, selain itu pagi |

Pilihannya langsung berlaku begitu ditekan, dan tersinkron antara HP dan laptop seperti data lain. Isi dan fungsi app tidak berubah.

## Data dan teknologi

Satu kode web dipakai untuk laptop dan Android. Hanya widget dan proses latar belakang yang ditulis khusus Android.

| Bagian | Pilihan | Tahap |
| --- | --- | --- |
| Bahasa | TypeScript | A |
| Tampilan | React, Vite, CSS biasa | A |
| Data di perangkat | IndexedDB lewat Dexie | A |
| Server, data, dan akun | Supabase: Postgres dan Auth. Data tiap akun terpisah, pendaftaran ditutup dulu | A |
| Hosting versi web | Vercel, di todu-iota.vercel.app. Versi web tetap terbuka tanpa internet | A |
| Tes | Vitest, untuk aturan tanggal, pembaca jadwal, dan sinkron | A |
| App Android | Capacitor | B |
| Notifikasi | Plugin Local Notifications dari Capacitor, dijadwalkan di HP | B |
| Widget | Kotlin dengan Jetpack Glance | B |
| Sinkron latar belakang | Kotlin dengan WorkManager | B |
| AI | Gemini, dipanggil lewat Supabase Edge Function. Memakai key tiap pengguna, disimpan terenkripsi di server | C |
| Pemasangan | Kabel USB dari laptop (ADB) | B |

Data yang disimpan:

| Data | Isi penting |
| --- | --- |
| Semester | Tanggal mulai dan akhir, tanggal libur, kesibukan per hari, kesibukan untuk satu tanggal |
| Matkul | Nama, singkatan, pre-test, jam pengingat absen |
| Jadwal | Matkul, hari, jam mulai dan selesai, ruang |
| Pertemuan | Tanggal, perubahan khusus minggu itu: jam, ruang, atau diliburkan |
| Projek | Nama, tanggal mulai, deadline, matkul |
| Langkah | Projek, tahap, ukuran, deadline, anggota, status |
| Tugas | Nama, deadline, matkul, catatan, link, status |
| Pengulangan | Hari, tanggal berhenti, minggu yang dilewati |

## Urutan kerja

Tiap langkah punya tanda selesai yang bisa dicoba langsung. Langkah berikutnya dimulai setelah tanda itu tercapai.

| Kode | Dikerjakan | Selesai kalau |
| --- | --- | --- |
| A1 | Database, login, sinkron | Data yang diisi di laptop muncul di HP. **Selesai 25 Desember 2026** |
| A2 | Tempel jadwal kuliah | 12 matkul semester ini terbaca dan tersimpan. **Selesai 25 Desember 2026** |
| A3 | Tugas dan tugas mingguan | “Laporan jarkom minggu depan” jatuh di Senin 07.30. **Selesai 25 Desember 2026** |
| A4 | Projek dengan kapasitas harian, langkah dari template | Dua projek berjalan tanpa melebihi kapasitas harian. **Selesai 25 Desember 2026** |
| A5 | Panduan awal, langkah 1 sampai 5 | Akun baru siap dipakai hanya dengan mengikuti layar. **Selesai 25 Desember 2026** |
| B1 | App Android, uji notifikasi dan sinkron latar | Notifikasi muncul tepat waktu selama 3 hari di HP sendiri |
| B2 | Semua pengingat dan panduan langkah 7 | Absen, pre-test, dan deadline jalan dengan jadwal asli |
| B3 | Bagikan dari WhatsApp | **Dihapus 26 Desember 2026.** Tugas jarang datang dari WhatsApp, dan pesan teksnya tidak bisa dibagikan ke app lain |
| B4 | Widget | Centang di widget ikut tercentang di app. **Selesai 26 Desember 2026** |
| C1 | Uji instruksi Gemini dengan 3 soal asli | Langkahnya dinilai masuk akal dan tidak ada bagian soal yang terlewat. **Selesai 26 Desember 2026**, dengan satu soal asli dan dua soal buatan |
| C2 | API key, pemecah projek, “Pecah lagi”, panduan langkah 6 | Dari unggah soal sampai jadwal tersimpan. **Selesai 26 Desember 2026** |
| C3 | Cadangan baca jadwal dengan AI | Screenshot jadwal terbaca. **Selesai 26 Desember 2026** |

B1 didahulukan karena paling berisiko. C1 tidak butuh app, jadi bisa dikerjakan kapan saja.

## Risiko

| Risiko | Penanganan |
| --- | --- |
| Tugas yang ditambah di laptop terlambat sampai ke HP, jadi widget dan notifikasi ikut terlambat | Sinkron berkala di latar belakang dan setiap app dibuka |
| Android menunda atau mematikan notifikasi demi hemat baterai | Minta izin alarm tepat waktu, matikan penghemat baterai untuk app, uji di HP sendiri di awal tahap B |
| Absen dibuka atau ditutup di waktu yang berbeda | Jam pengingat bisa diubah per matkul |
| Langkah buatan AI tidak cocok | Selalu berupa draf, bisa diubah, ada template cadangan |
| Jatah gratis Gemini berkurang atau harganya berubah | Fitur lain tidak bergantung pada AI |
| Soal atau jadwal yang dikirim ke AI memuat data pribadi | Beri peringatan sebelum unggah, hapus nomor telepon dari teks |
| Terlalu banyak notifikasi | Gabungkan yang waktunya sama, sediakan tombol mati per jenis |
| Supabase gratis menghentikan project yang seminggu tidak dipakai, misalnya saat libur semester | App tetap jalan dari data di perangkat, project dinyalakan lagi dari dashboard |

## Belum diputuskan

- [ ] Gaya desain
