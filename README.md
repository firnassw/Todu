<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/sampul-malam.webp">
    <img src="docs/sampul-pagi.webp" alt="Todu. Tugas, projek, dan kuliah. Langsung terlihat apa yang harus dikerjakan hari ini.">
  </picture>
</h1>

<p align="center">
  <a href="https://github.com/firnassw/Todu/releases/latest"><img src="https://img.shields.io/github/v/release/firnassw/Todu?label=rilis&color=3E7663" alt="Rilis terbaru"></a>
  <img src="https://img.shields.io/badge/Android-10%20ke%20atas-3E7663" alt="Android 10 ke atas">
  <img src="https://img.shields.io/badge/web-tetap%20jalan%20tanpa%20internet-3E7663" alt="Versi web tetap jalan tanpa internet">
</p>

<p align="center">
  <a href="https://github.com/firnassw/Todu/releases/latest"><b>Unduh untuk Android</b></a>
  &nbsp;·&nbsp;
  <a href="https://todu-iota.vercel.app"><b>Buka di browser</b></a>
  &nbsp;·&nbsp;
  <a href="app/README.md">Catatan teknis</a>
</p>

Todu adalah app untuk mahasiswa yang tugas, projek, dan jadwal kuliahnya tercecer di banyak tempat. Begitu dibuka, satu hal yang paling mendesak tampil paling besar. Namanya gabungan dari "to-do" dan "due".

## Tiga layar utama

<table>
  <tr>
    <td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/hari-ini-malam.webp"><img src="docs/hari-ini-pagi.webp" alt="Layar Hari ini: satu tugas yang paling mendesak, kelas hari itu, dan daftar tugas"></picture></td>
    <td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/projek-malam.webp"><img src="docs/projek-pagi.webp" alt="Layar projek: langkah per tahap, siapa yang mengerjakan, dan mana yang telat"></picture></td>
    <td width="33%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/kuliah-malam.webp"><img src="docs/kuliah-pagi.webp" alt="Layar Kuliah: jadwal hari itu dan kepadatan tiap hari dalam seminggu"></picture></td>
  </tr>
  <tr>
    <td valign="top"><b>Hari ini</b><br>Yang harus dikerjakan dulu, kelas hari itu, lalu sisanya urut dari yang paling mendesak.</td>
    <td valign="top"><b>Projek</b><br>Langkah projek dibagi ke hari yang masih longgar, paling lambat sehari sebelum deadline.</td>
    <td valign="top"><b>Kuliah</b><br>Jadwalnya cukup ditempel dari web kampus. Raut batunya menunjukkan seberapa padat harimu.</td>
  </tr>
</table>

## Tulis seperti biasa, sisanya terbaca

Matkul, tanggal, dan jam dikenali dari kalimatnya, tanpa AI dan tanpa internet. Contoh kalau hari ini Senin, 4 Januari:

| Yang kamu tulis | Yang tersimpan |
| --- | --- |
| laporan jarkom minggu depan | Jarkom, Senin 11 Januari pukul 07.30, saat kelasnya mulai |
| kuis psti besok 23.59 | PSTI, besok pukul 23.59 |
| laporan prak jarkom tiap senin | Prak Jarkom, berulang tiap Senin sampai akhir semester |
| baca bab 3.15 spk lusa | SPK, Rabu pukul 13.00. Angka 3.15 tidak dianggap jam |

## Tambah tugas tanpa membuka app

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/widget-malam.webp">
  <img src="docs/widget-pagi.webp" alt="Widget layar utama berisi tiga tugas terdekat, dan kotak tulis kaca yang muncul saat tombol tambah ditekan">
</picture>

Widget menampilkan tiga tugas terdekat dan bisa langsung dicentang. Tombol tambahnya membuka kotak tulis di atas layar utama, lalu menutup sendiri setelah tugasnya disimpan.

## Yang lain

- Pengingat deadline, kelas, dan pre-test. Tombol "Selesai" dan "Ingatkan 1 jam lagi" bisa ditekan langsung dari notifikasinya.
- Data tersimpan di perangkat dan tersinkron antara HP dan laptop. Semua yang ditulis tanpa internet terkirim begitu tersambung lagi.
- AI membaca soal projek dari PDF, foto, atau cerita singkat, lalu menyusun langkahnya. Hasilnya draf yang kamu cek dulu, dan tanggalnya dihitung app, bukan AI.
- Jadwal kuliah juga bisa dibaca dari screenshot, sampai lima gambar sekaligus.
- Latarnya berganti pagi dan malam mengikuti jam. Buka halaman ini dalam mode gelap untuk melihat versi malamnya.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/laptop-malam.webp">
  <img src="docs/laptop-pagi.webp" alt="Todu di laptop">
</picture>

## Memasang

**Android.** Unduh APK dari [halaman rilis](https://github.com/firnassw/Todu/releases/latest), buka di HP, lalu izinkan pemasangan dari sumber ini kalau diminta.

**Laptop.** Buka [todu-iota.vercel.app](https://todu-iota.vercel.app). Setelah sekali terbuka, app-nya tetap bisa dipakai tanpa internet di browser itu.

Todu butuh akun, dan pendaftaran di server ini ditutup. Untuk mencobanya sendiri, jalankan di laptop dengan akun contoh di bawah. Fitur AI memakai API key Gemini milik masing-masing pengguna.

## Menjalankan di laptop

```bash
git clone https://github.com/firnassw/Todu.git
cd Todu/app
npm install
npm run dev
```

Buka <http://localhost:5183>, lalu masuk dengan `contoh@todu.test` dan kata sandi `batu-pijakan`. Akun ini berisi tugas, projek, dan jadwal karangan, dan tidak membutuhkan server. Sudah dicoba dengan Node.js 26.

Untuk memakai server sendiri, ikuti langkah Supabase di [catatan teknis](app/README.md#login-dan-sinkron).

## Di balik layar

```mermaid
flowchart LR
  subgraph HP[HP Android]
    K[Kotlin<br>widget, alarm, sinkron latar] --- W[App React<br>data di IndexedDB]
  end
  subgraph Laptop
    B[App React yang sama<br>data di IndexedDB]
  end
  W <--> S[(Supabase)]
  B <--> S
  W & B --> E[Edge Function] --> G[Gemini]
```

| Bagian | Dibuat dengan |
| --- | --- |
| Tampilan | React 19, TypeScript, dan CSS tanpa pustaka komponen |
| Data | Dexie di perangkat, Supabase untuk akun dan sinkron |
| Android | Capacitor, dengan widget, alarm, dan kotak tulis dalam Kotlin |
| AI | Gemini lewat Supabase Edge Function. API key disimpan di Supabase Vault |
| Karakter | Dimodelkan di Blender, digambar dengan WebGL tanpa pustaka 3D |
| Tes | 278 tes dengan Vitest |

Beberapa masalah yang menarik untuk dipecahkan:

- **Notifikasi yang telat di Xiaomi.** HyperOS menahan alarm app saat layar mati dan HP tidak dicas. Pengingat pukul 06.30 pernah baru muncul 4 menit 17 detik kemudian. Sekarang semua pengingat memakai jenis alarm yang dipakai jam weker. Dalam percobaan di Xiaomi 11T, alarm lama telat 3 menit 12 detik, sedangkan yang baru muncul tepat waktu.
- **Sinkron saat app tertutup.** Kotlin menjalankan halaman web tanpa tampilan, jadi aturan data dan pengingatnya cukup ditulis sekali untuk HP dan laptop.
- **Efek kaca yang berat.** Kaca yang berjajar digabung menjadi satu lapisan buram. Layar Kuliah di HP yang sama naik dari 46 menjadi 99 bingkai per detik.

## Isi repo

| Folder | Isi |
| --- | --- |
| [`app/`](app) | Kode web, Android, dan server, beserta [catatan teknisnya](app/README.md) |
| [`desain/`](desain) | [Panduan gaya](desain/GAYA-TODU.md), logo, dan sumber gambar 3D |
| [`PRD Todu.md`](PRD%20Todu.md) | Fitur, aturan, dan tahap pengerjaan |

Versi sekarang 0.1.0. Uji ketepatan notifikasi selama tiga hari masih berjalan.
