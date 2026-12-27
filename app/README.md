# Catatan teknis Todu

Untuk yang membaca atau mengubah kodenya. Gambaran umumnya ada di [halaman depan repo](../README.md). Fitur mengikuti [`PRD Todu.md`](../PRD%20Todu.md), tampilan mengikuti [`desain/GAYA-TODU.md`](../desain/GAYA-TODU.md).

| Perintah | Gunanya |
| --- | --- |
| `npm run dev` | Menjalankan app di http://localhost:5183 |
| `npm run dev -- --host` | Sama, tetapi bisa dibuka dari HP di Wi-Fi yang sama |
| `npm test` | Tes aturan tanggal, kelompok tugas, jadwal, dan penyimpanan |
| `npm run build` | Memeriksa tipe, lalu membuat versi siap pasang di `dist/` |
| `skrip/android.ps1` | Membangun APK. Dengan `-Pasang`, langsung dipasang ke HP yang tersambung USB |

## Isi `src`

| Folder | Isi |
| --- | --- |
| `aturan/` | Hitungan tanpa tampilan: deadline, sisa waktu, kelompok, kesibukan, pembaca jadwal dan tugas, serta pembagi langkah projek |
| `data/` | Penyimpanan di perangkat (Dexie), akun, jam, isi contoh |
| `bagian/` | Komponen yang dipakai bersama |
| `layar/` | Masuk, Hari ini, Tambah dan Ubah tugas, Projek, Detail projek, Buat projek, Kuliah, Tempel jadwal, Ubah matkul, Panduan, Pengaturan |
| `latar.ts` | Dijalankan app Android di latar belakang, tanpa tampilan |
| `gaya/` | `tema.css` disalin dari `desain/tema.css`. Kalau desainnya diekspor ulang, salin lagi |

## Login dan sinkron

App selalu membaca dari perangkat. `data/sinkron.ts` menarik perubahan dari Supabase, lalu mengirim yang belum terkirim: saat app dibuka, internet kembali, ada perubahan, dan tiap 30 detik selama app terlihat. Kalau satu item diubah di dua perangkat, perubahan terakhir yang dipakai.

Semua perubahan data harus lewat `tambah()` dan `ubah()` di `data/db.ts`, karena keduanya menandai baris yang belum terkirim.

**Menyiapkan project Supabase:**

1. Buat project baru di supabase.com, paket Free, wilayah Singapore.
2. Buka SQL Editor, tempel isi `supabase/baris.sql`, lalu Run.
3. Buka Authentication, Sign In / Providers, lalu matikan "Allow new users to sign up".
4. Buka Authentication, Users, Add user. Isi email dan kata sandi untuk Todu, lalu centang "Auto Confirm User".
5. Tekan Connect di atas halaman, lalu salin Project URL dan publishable key ke `.env`.

Secret key dan kata sandi database tidak dipakai app, dan tidak boleh ditaruh di folder ini.

## Jadwal kuliah

- `aturan/bacaJadwal.ts` membaca tabel dari web kampus tanpa AI: kolomnya boleh terpisah, digabung, atau tanpa judul. Kalau web kampus berganti bentuk, tambahkan contohnya di `tes/jadwal.test.ts` dulu, baru ubah pembacanya.
- `data/jadwal.ts` membandingkan tabel baru dengan jadwal lama. Singkatan, pre-test, dan pengingat matkul lama tidak ikut berubah.
- Perubahan satu minggu saja disimpan di tabel `pertemuan`, terpisah dari jadwal tetapnya.

## Tugas

- `aturan/bacaTugas.ts` membaca matkul, tanggal, dan jam dari tulisan seperti "laporan jarkom minggu depan". Hanya bagian akhir kalimat yang dibaca. Kalau ada tulisan yang salah terbaca, tambahkan dulu ke `tes/tugas.test.ts`.
- Matkul dikenali dari singkatan, nama lengkap, sebagian nama, dan gabungan awal dua katanya. Jadi "jarkom" tetap dikenali walaupun singkatannya DMJK. Kalau cocok dengan beberapa matkul, tidak ditebak.
- Tugas mingguan hanya satu baris di tabel `tugas`. Tiap minggunya dihitung di `kemunculanTerbuka()`, dan tabel `kemunculan` hanya mencatat minggu yang selesai, dilewati, atau diganti deadline-nya.
- Pengulangan berhenti di tanggal semester berakhir, yang diisi lewat Panduan awal atau Pengaturan.

## Projek

- `aturan/projek.ts` menghitung kapasitas tiap hari dan memberi tanggal untuk tiap langkah, dari besok sampai sehari sebelum deadline. Hanya langkah milik sendiri yang memakai kapasitas, dan kapasitasnya dipakai bersama oleh semua projek.
- Yang disimpan hanya tanggal selesai tiap langkah. Poin yang terpakai per hari dihitung mundur dari tanggal itu, jadi langkah besar boleh memakai beberapa hari.
- `aturan/template.ts` berisi langkah awal untuk aplikasi, makalah, survei, dan umum. Dipakai kalau AI gagal atau tidak dipilih.
- `bagian/JalanBatu.tsx` menaruh langkah di batu pada gambar latar laptop. Kalau gambarnya diganti, letak batunya di berkas itu perlu disesuaikan.
- Tanggal libur tidak dipakai untuk langkah projek. Minggu ujian juga dilewati, kecuali untuk projek yang deadline-nya jatuh di minggu itu.
- Libur yang ditambah belakangan tidak menggeser langkah yang sudah bertanggal. Pengguna diberi tahu, lalu bisa menekan "Bagi ulang tanggal" di menu projek.

## Panduan awal dan Pengaturan

- Panduan ada di `#/panduan/1` sampai `#/panduan/7`. Di laptop, akun yang masih kosong langsung dibawa ke sana, dan panduan yang belum selesai dilanjutkan. Di HP, panduan dibuka dari tombol "Mulai panduan" di Hari ini.
- Langkah 6 mengisi API key Gemini, dan langkah 7 (izin notifikasi) hanya ada di HP. Daftarnya di `LANGKAH_PANDUAN`, `layar/Panduan.tsx`.
- Tabel `pengaturan` berisi baris `utama` (suasana), `semester`, `spada`, dan `panduan`. Dipisah supaya perubahan di dua perangkat tidak saling menimpa.
- Libur dan minggu ujian ada di tabel `libur`. Alasan sebuah tanggal tidak ada kelas dihitung di `hariTutup()` di `aturan/kelas.ts`.
- Alamat SPADA hanya dicek bisa dibuka atau tidak. Kata sandinya tidak pernah diminta.

## Gerak

- Waktu dan aturannya ada di bagian Gerak di `desain/GAYA-TODU.md`, kodenya di `gaya/gerak.css` dan `bagian/gerak.ts`.
- Pindah layar memakai View Transitions. Browser yang belum mendukung langsung berganti tanpa gerak.
- Batu berkedip dan bernapas lewat satu pewaktu acak, bukan animasi yang berputar terus, supaya baterai HP tidak terpakai saat layar diam. Jangan menambah animasi `infinite`.
- Di app Android, semua efek buram dihitung ulang tiap ada yang bergerak, jadi jumlah kaca paling menentukan kelancaran. Kaca yang berjajar digabung jadi satu lapisan di `bagian/kaca.ts`. Di Xiaomi 11T, layar Kuliah naik dari 46 jadi 99 bingkai per detik. Deretan kaca baru tinggal ditambahkan ke daftar `DERETAN` di situ.
- Tugas yang dicentang langsung tersimpan. Barisnya hanya ditahan sebentar di layar sampai geraknya selesai.

## Batu 3D

- Karakter batu dirender di Blender dengan `desain/aset-todu/sumber/batu3d.py`, gaya mainan vinil. `batu3d.ps1` merender semuanya, mengubahnya jadi WebP, lalu menyalinnya ke `src/aset/batu3d`.
- Tiap raut berlapis: `badan`, `mulut`, `mata`, dan `senang`. Awalan `malam-` untuk karakter besar di malam hari, `kecil-` untuk ukuran di bawah 60 piksel.
- Komponennya `Batu` dan `Karakter` di `bagian/Gambar.tsx`. Pemilihan gambarnya di `gaya/app.css`.
- `Karakter` (yang besar) digambar langsung dengan WebGL di `bagian/batu3d.ts`, jadi bisa menoleh. Modelnya `model.bin` dan `model.json`, cahayanya `cahaya.webp` dan `malam-cahaya.webp`, semuanya keluaran `batu3d.ps1 -Kerja model,cahaya,cahaya-malam`. Tidak memakai pustaka 3D.
- Gambar WebP berlapis tetap dipakai sebagai tampilan pertama, untuk perangkat tanpa WebGL, dan saat memori grafisnya diambil kembali oleh sistem. Batu kecil selalu WebP dan selalu tampak depan.
- Arah pandangnya diatur di `bagian/gerak.ts`. Batunya hanya digambar ulang saat bergerak, dan diam total setelah layar didiamkan 45 detik.
- Ikon kecil (centang, penanda langkah, alas ikon, tumpukan ukuran) dirender dengan `-Kerja mini` dan dipasang lewat `BatuMini` dan `TumpukanBatu`. Semua `mini-*` dipotong sama besar, jadi cekungan, batu hijau, dan centangnya bertumpuk tepat.

## AI pemecah projek

- Instruksi, bentuk jawaban, dan pemeriksanya ada di `supabase/functions/ai/pecah.ts`. Berkas yang sama dipakai Edge Function `ai`, alat uji di laptop, dan server dev.
- **Server:** `supabase/functions/ai` (`index.ts` hanya sambungan ke Supabase, aturannya di `layanan.ts`). Setelah mengubah isinya, fungsinya harus dipasang ulang. Loginnya diperiksa di dalam fungsi, jadi `verify_jwt` dimatikan.
- **Membaca jadwal** (`jadwal.ts`) hanya jalan kalau tombolnya ditekan: "Dari screenshot" di Tempel jadwal, atau "Baca dengan AI" di baris yang belum lengkap. Hasilnya digabung oleh `gabungJadwal` di `src/aturan/bacaJadwal.ts`: yang sudah terbaca tidak pernah diganti, hanya bagian kosongnya yang diisi. Gemini diminta tidak menebak, jadi "Jumat sore" tetap menunggu jamnya diisi.
- **API key** tiap pengguna ada di Supabase Vault, lewat fungsi database `kunci_ai` (`supabase/kunci-ai.sql`) yang hanya bisa dipanggil server. App hanya menyimpan 4 karakter terakhirnya. Key yang dihapus masih bisa dipulihkan 30 detik, lalu hilang dari Vault.
- **Soal** diunggah app langsung ke Gemini satu kali, lewat alamat yang diminta server dan tidak memuat key. Setelah projeknya disimpan atau dibatalkan, soalnya dihapus. Yang gagal dihapus akan hilang sendiri dalam 48 jam.
- **Yang tidak dikirim:** jadwal kuliah, dan nama teman yang diisi di kolomnya (jadi "Teman 1"). Nama yang ditulis pengguna di dalam cerita atau PDF tetap terkirim, jadi app memperingatkannya.
- **Akun percobaan** di `npm run dev` memakai layanan yang sama lewat `/ai-coba`, dengan key dari `uji-ai/kunci.txt`. Hanya menerima permintaan dari laptop ini.
- Memakai Interactions API Gemini, dengan `store: false`. Di paket gratis, isi yang dikirim boleh dipakai Google untuk memperbaiki produknya.
- **Jatah gratis Gemini 20 permintaan sehari untuk `gemini-3.8-flash`** (dilihat 26 Desember 2026), dan jatahnya dihitung per model. Satu projek memakai 2 sampai 3 permintaan. Model yang penuh atau habis diganti model berikutnya di `MODEL`.
- Hasil Gemini selalu diperiksa: semua yang dikumpulkan harus punya langkah, diawali kata kerja, tidak memuat waktu, dan langkah pertamanya ringan. Kalau ada yang salah, Gemini diminta memperbaiki sekali.
- **Menguji dengan soal asli:** taruh PDF, foto, atau .txt di `uji-ai/soal`, tempel API key di `uji-ai/kunci.txt`, lalu `npm run uji-ai`. Hasilnya ada di `uji-ai/hasil`. Satu soal yang berkasnya banyak ditaruh dalam satu folder. Untuk satu soal saja, tambahkan sebagian namanya: `npm run uji-ai -- spk`. Folder `uji-ai` tidak ikut disimpan di git.

## Versi web

- `npm run build:web` menghasilkan `web/.vercel/output`, mengikuti bentuk "Build Output" Vercel. Yang diunggah hanya hasil jadinya, tanpa kode sumber. Build-nya berhenti kalau `.env` kosong atau ada kunci rahasia yang ikut.
- `npm run coba:web` membukanya di <http://localhost:5190> dengan aturan server yang sama seperti di Vercel.
- Alamatnya <https://todu-iota.vercel.app>, projek `todu` di Vercel.
- `npm run pasang:web` membangun lalu memasang versi barunya ke alamat itu. Kalau folder `web` pernah terhapus, sambungkan lagi dulu: `npx vercel login`, lalu `npx vercel link --project todu --cwd web`.
- **Tanpa internet:** `src/sw.js` menyimpan semua berkasnya (sekitar 3 MB) sejak pertama dibuka. Halamannya tetap diambil dari internet dulu, jadi versi baru langsung terpakai. Kalau 3 detik tidak dijawab, yang tersimpan yang dibuka. Data pengguna tidak lewat sini, karena sudah ada di perangkat.
- Pengaturan servernya (kode hanya boleh dari alamat sendiri, tidak muncul di pencarian, lama simpan berkas) ada di `vite.web.ts`.
- Semua itu hanya aktif di `--mode web`, jadi app Android tidak berubah.

## App Android

App Android membungkus kode web yang sama dengan Capacitor. Alatnya ada di `C:\Android` (JDK 21, Gradle, Android SDK), dan tidak memakai Android Studio.

| Berkas di `android/app/src/main/java/app/todu` | Isi |
| --- | --- |
| `Pengingat.kt` | Menaruh pengingat di AlarmManager, dan memasangnya lagi setelah HP dinyalakan ulang |
| `Tampilan.kt` | Menampilkan notifikasi beserta tombolnya, dan mencatat jam munculnya |
| `Widget.kt` | Menyimpan isi widget, menangani centangnya, dan menggambar ulang saat teks atau latarnya berganti |
| `GambarWidget.kt` | Menggambar widget-nya |
| `TulisCepat.kt` | Kotak tulis kaca di atas layar utama, dari tombol tambah di widget |
| `BukaTautan.kt` | Membuka SPADA atau link tugas di browser dari notifikasi |
| `KerjaSinkron.kt` | Sinkron latar tiap 30 menit dengan WorkManager, ditambah 15 menit sebelum notifikasi pagi dan malam |
| `PluginTodu.kt` | Yang bisa dipanggil kode web lewat `data/hp.ts` |

- **Rumusnya hanya satu.** Isi dan jam pengingat dihitung di `aturan/pengingat.ts`. Kotlin hanya menampilkan daftar yang sudah jadi, jadi aturan baru cukup ditulis dan dites di TypeScript.
- Saat app tertutup, Kotlin menjalankan `latar.html` di WebView tanpa tampilan. Alamatnya sama dengan app (`https://localhost`), jadi login dan datanya juga sama.
- Plugin Local Notifications yang disebut di PRD tidak dipakai. Plugin itu hanya bisa menjadwalkan saat app terbuka, tombolnya selalu membuka app, dan tidak mencatat jam muncul.
- **Tombol "Selesai"** dicatat dulu di HP, lalu diterapkan oleh `data/aksi.ts`: langsung kalau app terlihat, atau lewat `latar.html` kalau tertutup, juga tanpa internet. Selama belum diterapkan, pengingat lain tentang tugas itu ditahan.
- **App yang ditutup dibekukan Android** sekitar semenit kemudian. Bacaan database yang terpotong saat itu mengunci tabelnya, dan sinkron latar menunggu selamanya. Karena itu app di HP berhenti menyentuh database selama tersembunyi (`useData` di `App.tsx`, `pakaiSinkron.ts`). Kalau tetap terkunci, `latar.ts` melapor "database terkunci", lalu Kotlin menutup layar yang beku dan mencoba sekali lagi.
- **"Ingatkan 1 jam lagi"** langsung memasang alarm baru di Kotlin. Isinya dihitung ulang oleh `susunPengingat`, jadi tidak muncul kalau tugasnya sudah selesai.
- Jam ikut masuk ke `id` pengingat, karena tiap `id` hanya ditampilkan sekali. Kelas atau deadline yang dipindah punya `id` baru, jadi tetap diingatkan.
- Gambar batu di kartu notifikasi (`res/drawable-nodpi/notif_*.png`) difoto dari komponen `Alas`. Kalau ikon di `bagian/BagianNotifikasi.tsx` diganti, gambarnya perlu difoto ulang.
- **Widget** digambar sendiri jadi satu gambar, karena widget Android tidak bisa memakai huruf Inter. Area tekannya ada di `res/layout/widget.xml` dan letaknya harus sama dengan di `GambarWidget.kt`. Jetpack Glance yang disebut di PRD tidak dipakai, karena batasannya sama dan menambah pustaka.
- Isi widget dihitung `aturan/widget.ts`, lengkap dengan kapan teksnya berganti untuk beberapa hari ke depan. Jadi "17 jam lagi" tetap benar tanpa membuka app dan tanpa internet.
- Centang di widget ditunggu 3,5 detik supaya bisa dibatalkan, lalu lewat jalur yang sama dengan tombol "Selesai" di notifikasi.
- **Tombol tambah di widget** membuka `TulisCepat.kt`, bukan app. Matkul dan tanggalnya dibaca `tulis.html` dengan rumus yang sama dengan app, memakai jadwal yang dititipkan bersama isi widget. Tulisannya dicatat di HP dengan nomor sendiri, lalu disimpan lewat jalur "Selesai" di atas, jadi tidak pernah dobel dan tetap jalan tanpa internet.
- Efek buram kacanya dari Android 12 ke atas dan tidak didukung semua HP. Kalau tidak ada, atau sedang hemat baterai, kacanya jadi hampir pekat.
- `src/debug/.../UjiWidget.kt` menggambar widget ke berkas untuk dibandingkan dengan desain. Tidak ikut di versi rilis.
- Huruf di `res/font` adalah Inter (lisensi SIL OFL 1.1) yang dipotong ke huruf Latin.
- **Pengingat dipasang dengan `setAlarmClock`**, jenis yang dipakai jam weker. HyperOS mengumpulkan alarm jenis lain saat layar mati dan HP tidak dicas, walaupun penghemat baterainya sudah dimatikan. Akibatnya HP bisa menampilkan ikon jam di bar atas. `src/debug/.../UjiAlarm.kt` membandingkan kedua jenisnya lewat kabel.
- **Uji 3 hari** ada di Pengaturan, Notifikasi, Izin HP. Telat sampai 3 menit dihitung tepat waktu. Catatannya disimpan di baris `uji` di tabel `pengaturan`, jadi ikut tersinkron.
- Layar khusus HP bisa dilihat di laptop dengan `?hp=1` di alamat, hanya di `npm run dev`.
- APK-nya ditandatangani dengan kunci debug di `%USERPROFILE%\.android`. Kalau kunci itu hilang, app di HP harus dihapus dulu sebelum versi baru bisa dipasang.

## Mencoba tampilan tanpa server

- Akun percobaan ada di `.env.development`. Yang satu berisi contoh dari brief, yang satu kosong. Akun ini tidak ikut ke hasil build, dan datanya tidak dikirim ke mana pun.
- `?waktu=2027-01-04T19:40` di alamat mengganti jam app, untuk mencoba hari dan suasana lain. Hanya berlaku di `npm run dev`.
