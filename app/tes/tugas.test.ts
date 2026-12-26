import { describe, expect, it } from 'vitest';
import { bacaTugas, cariMatkul } from '../src/aturan/bacaTugas';
import { idPertemuan, kelasBerikutnya, type DataJadwal } from '../src/aturan/kelas';
import type { Jadwal, Matkul } from '../src/data/db';

const SENIN = new Date(2027, 0, 4, 6, 40);
/** Nama lengkap dari web kampus, dengan singkatan yang dibuat otomatis. */
const MATKUL: [singkatan: string, nama: string, hari: number, mulai: string][] = [
  ['DMJK', 'Desain & Manajemen Jaringan Komputer', 1, '07.30'], ['Prak DMJK', 'Praktikum Desain & Manajemen Jaringan Komputer', 1, '15.30'],
  ['PST', 'Perencanaan Strategis TI', 2, '07.30'], ['SIMB', 'Sistem Informasi Manajemen Bencana', 2, '10.00'], ['EPT', 'Etika Profesi TI', 2, '12.30'],
  ['RKPL', 'Rekayasa Kebutuhan Perangkat Lunak', 3, '07.30'], ['SPK', 'Sistem Pendukung Keputusan', 3, '12.30'], ['Prak RKPL', 'Praktikum Rekayasa Kebutuhan Perangkat Lunak', 3, '15.30'],
  ['KAI', 'Keamanan Aset Informasi', 4, '07.30'], ['IMK', 'Interaksi Manusia & Komputer', 5, '13.00'], ['MSPD', 'Metode Survey dan Pengolahan Data', 5, '15.30'], ['KS', 'Kapita Selekta', 6, '11.30'],
];
const matkul = MATKUL.map(([singkatan, nama]) => ({ id: singkatan, singkatan, nama })) as Matkul[];
const jadwal = MATKUL.map(([matkulId, , hari, mulai]) => ({ id: `j-${matkulId}`, matkulId, hari, mulai, selesai: '18.00', ruang: '' })) as Jadwal[];
const data = (lain: object = {}) => ({ matkul, jadwal, pertemuan: [], kesibukan: [], ...lain }) as unknown as DataJadwal;
const baca = (teks: string, sekarang = SENIN, d = data(), pilih?: string | null) => { const h = bacaTugas(teks, d, sekarang, pilih); return [h.nama, h.matkulId, h.tanggal, h.jam, ...(h.ulangi ? ['tiap minggu'] : [])]; };
/** Hanya tanggal dan jam, untuk "Tugas <teks>". */
const kapan = (teks: string, sekarang = SENIN) => { const [nama, , tanggal, jam] = baca(`Tugas ${teks}`, sekarang); expect(nama, teks).toBe('Tugas'); return `${tanggal} ${jam ?? '-'}`; };

describe('matkul dari nama tugas', () => {
  const cari = (teks: string, m = matkul) => cariMatkul(teks, m);

  it('singkatan, nama lengkap, dan sebagian namanya', () => {
    expect(['Laporan DMJK', 'resume imk bab 4', 'kuis ks', 'Laporan sistem pendukung keputusan', 'modul jaringan komputer', 'Kuis keamanan aset'].map(t => cari(t))).toEqual(['DMJK', 'IMK', 'KS', 'SPK', 'DMJK', 'KAI']);
  });

  it('sebutan sehari-hari dikenali walaupun singkatannya lain', () => {
    expect(['Laporan jarkom', 'esai etprof', 'makalah PSTI', 'review jurnal kapsel'].map(t => cari(t))).toEqual(['DMJK', 'EPT', 'PST', 'KS']);
  });

  it('praktikum dibedakan dari kuliahnya', () => {
    expect(['laporan prak jarkom', 'laporan praktikum jarkom', 'Laporan jarkom praktikum 3', 'prak rkpl', 'rkpl'].map(t => cari(t))).toEqual(['Prak DMJK', 'Prak DMJK', 'Prak DMJK', 'Prak RKPL', 'RKPL']);
    expect(cari('laporan jarkom', matkul.filter(m => m.id !== 'DMJK'))).toBe('Prak DMJK');
  });

  it('kata biasa dan yang cocok dengan beberapa matkul tidak ditebak', () => {
    expect(['Cari tempat magang', 'Laporan praktikum', 'Beli map', 'tugas komputer', 'sistem', ''].map(t => cari(t))).toEqual([null, null, null, null, null, null]);
    const kembar = [{ id: 'a', nama: 'Basis Data I', singkatan: 'BD1' }, { id: 'b', nama: 'Basis Data II', singkatan: 'BD2' }] as Matkul[];
    expect([cari('laporan basis data', kembar), cari('laporan basis data ii', kembar), cari('laporan basdat', kembar)]).toEqual([null, 'b', null]);
  });
});

describe('tanggal dari nama tugas', () => {
  it('tanda selesai A3: "Laporan jarkom minggu depan" jatuh di Senin 07.30', () => {
    expect(baca('Laporan jarkom minggu depan')).toEqual(['Laporan jarkom', 'DMJK', '2027-01-11', '07.30']);
    // Ditulis hari apa pun di minggu ini, hasilnya sama.
    for (const h of [5, 6, 7, 8, 9, 10]) expect(baca('Laporan jarkom minggu depan', new Date(2027, 0, h, 20)).slice(2), `${h} Januari`).toEqual(['2027-01-11', '07.30']);
  });

  it('contoh lain di PRD', () => {
    expect(baca('laporan jarkom jumat')).toEqual(['laporan jarkom', 'DMJK', '2027-01-08', null]);
    expect(baca('Beli map minggu depan')).toEqual(['Beli map', null, '2027-01-11', null]);
    expect(baca('Laporan praktikum tiap jumat')).toEqual(['Laporan praktikum', null, '2027-01-08', null, 'tiap minggu']);
  });

  it.each([
    ['hari ini', '2027-01-04 -'], ['nanti malam', '2027-01-04 -'], ['besok', '2027-01-05 -'], ['bsk jam 10', '2027-01-05 10.00'], ['lusa', '2027-01-06 -'],
    ['jumat', '2027-01-08 -'], ["Jum'at", '2027-01-08 -'], ['hari sabtu', '2027-01-09 -'], ['senin', '2027-01-11 -'], ['minggu', '2027-01-10 -'], ['jumat ini', '2027-01-08 -'], ['senin ini', '2027-01-04 -'], ['minggu ini', '2027-01-10 -'],
    ['jumat depan', '2027-01-15 -'], ['jumat minggu depan', '2027-01-15 -'], ['minggu depan hari rabu', '2027-01-13 -'],
    ['3 hari lagi', '2027-01-07 -'], ['dua minggu lagi', '2027-01-18 -'], ['seminggu lagi', '2027-01-11 -'], ['sebulan lagi', '2027-02-04 -'],
    ['12 januari', '2027-01-12 -'], ['12 Jan 2028', '2028-01-12 -'], ['3 jan', '2028-01-03 -'], ['tgl 12', '2027-01-12 -'], ['tanggal 2', '2027-02-02 -'], ['20/1', '2027-01-20 -'], ['20/01/27', '2027-01-20 -'], ['20-1-2027', '2027-01-20 -'],
    ['Senin, 11 Januari 2027', '2027-01-11 -'], ['Sen 11 Jan, 07.30', '2027-01-11 07.30'], ['17 agustus', '2027-08-17 -'],
  ])('%s', (teks, hasil) => { expect(kapan(teks)).toBe(hasil); });

  it.each([
    ['jumat jam 10', '2027-01-08 10.00'], ['jumat 12.30', '2027-01-08 12.30'], ['Rabu 12:30 WIB', '2027-01-06 12.30'], ['jam 7 malam jumat', '2027-01-08 19.00'], ['besok malam jam 8', '2027-01-05 20.00'],
    ['besok jam 1 siang', '2027-01-05 13.00'], ['besok jam 12 siang', '2027-01-05 12.00'], ['jumat jam 12 malam', '2027-01-08 23.59'], ['besok jam 24.00', '2027-01-05 23.59'], ['besok pukul 09.15 pagi', '2027-01-05 09.15'],
    ['jam 10', '2027-01-04 10.00'], ['jam 5', '2027-01-05 05.00'], ['jumat jam 10.00-12.00', '2027-01-08 10.00'],
  ])('jam: %s', (teks, hasil) => { expect(kapan(teks)).toBe(hasil); });

  it.each([
    ['12:00', '2027-01-04 12.00'], ['12.00', '2027-01-04 12.00'], ['9:30', '2027-01-04 09.30'], ['23.59', '2027-01-04 23.59'], ['24:00', '2027-01-04 23.59'], ['7:30 malam', '2027-01-04 19.30'], ['13:00-14:30', '2027-01-04 13.00'],
    ['06:40', '2027-01-05 06.40'], ['05:00', '2027-01-05 05.00'], ['besok 12:00', '2027-01-05 12.00'], ['12:00 besok', '2027-01-05 12.00'], ['12.30 jumat', '2027-01-08 12.30'], ['jumat 9.15', '2027-01-08 09.15'], ['dikumpul 12:00', '2027-01-04 12.00'],
  ])('jam tanpa kata "jam": %s', (teks, hasil) => { expect(kapan(teks)).toBe(hasil); });

  it('jam yang sudah lewat hari ini berarti besok', () => {
    expect(baca('tes notif 12:00', new Date(2026, 11, 26, 11, 34))).toEqual(['tes notif', null, '2026-12-26', '12.00']);
    expect(baca('tes notif 12:00', new Date(2026, 11, 26, 12, 1))).toEqual(['tes notif', null, '2026-12-27', '12.00']);
  });

  it('nomor, versi, dan skala tidak dikira jam', () => {
    for (const t of ['Baca bab 12.30', 'Kerjakan soal 3.15 dan 4.20', 'Kerjakan soal no. 10.15', 'Hafalan ayat 2:55', 'Denah skala 1:50', 'Install Python 3.12', 'Install Ubuntu 22.04', 'Update Laravel 11.31', 'Baca modul 2, 10.15', 'Nilai 12:75'])
      expect(baca(t), t).toEqual([t, null, null, null]);
    expect(baca('Kerjakan soal 3.15 besok')).toEqual(['Kerjakan soal 3.15', null, '2027-01-05', null]);
    expect(baca('Baca bab 12.30 jumat')).toEqual(['Baca bab 12.30', null, '2027-01-08', null]);
    // Kalau memang jam, tinggal ditulis "jam".
    expect(baca('Kumpul soal jam 10.15')).toEqual(['Kumpul soal', null, '2027-01-04', '10.15']);
  });

  it('kata penghubung dan tanda baca ikut dibuang', () => {
    for (const t of ['dikumpul jumat', 'deadline jumat', 'dikumpulkan paling lambat hari jumat', 'untuk jumat.', ', jumat', '(jumat)', '- jumat!', 'dikumpul sampai jumat']) expect(kapan(t), t).toBe('2027-01-08 -');
  });

  it('jamnya mengikuti kelas kalau deadline jatuh di hari kelasnya', () => {
    expect(baca('Laporan AHP SPK rabu')).toEqual(['Laporan AHP SPK', 'SPK', '2027-01-06', '12.30']);
    expect(baca('Laporan AHP SPK rabu jam 10').slice(2)).toEqual(['2027-01-06', '10.00']);
    expect(baca('Laporan SPK besok').slice(2)).toEqual(['2027-01-05', null]);
    // Kelas hari ini yang sudah mulai tidak dipakai, supaya tugasnya tidak langsung telat.
    expect(baca('Laporan jarkom hari ini').slice(2)).toEqual(['2027-01-04', '07.30']);
    expect(baca('Laporan jarkom hari ini', new Date(2027, 0, 4, 9)).slice(2)).toEqual(['2027-01-04', null]);
  });

  it('kelas berikutnya, juga saat kelasnya diliburkan atau dipindah', () => {
    expect(baca('Laporan jarkom kelas berikutnya')).toEqual(['Laporan jarkom', 'DMJK', '2027-01-04', '07.30']);
    expect(baca('Laporan jarkom kelas berikutnya', new Date(2027, 0, 4, 8)).slice(2)).toEqual(['2027-01-11', '07.30']);
    expect(baca('Laporan jarkom sebelum kelas').slice(0, 3)).toEqual(['Laporan jarkom', 'DMJK', '2027-01-04']);
    expect(baca('Beli map kelas berikutnya')).toEqual(['Beli map kelas berikutnya', null, null, null]);
    const p = (isi: object) => data({ pertemuan: [{ id: idPertemuan('j-DMJK', '2027-01-11'), mulai: null, selesai: null, ruang: null, libur: false, ...isi }] });
    expect(baca('Laporan jarkom minggu depan', SENIN, p({ mulai: '09.00', selesai: '10.45' })).slice(2)).toEqual(['2027-01-11', '09.00']);
    expect(baca('Laporan jarkom minggu depan', SENIN, p({ libur: true })).slice(2)).toEqual(['2027-01-11', null]);
    expect(kelasBerikutnya(p({ libur: true }), 'DMJK', new Date(2027, 0, 4, 8))).toEqual({ tanggal: '2027-01-18', jam: '07.30' });
    expect(kelasBerikutnya(data({ jadwal: [] }), 'DMJK', SENIN)).toBeNull();
  });

  it('tugas mingguan', () => {
    expect(baca('Laporan prak jarkom tiap minggu', new Date(2027, 0, 4, 16))).toEqual(['Laporan prak jarkom', 'Prak DMJK', '2027-01-11', '15.30', 'tiap minggu']);
    expect(baca('Bayar kas tiap minggu')).toEqual(['Bayar kas', null, '2027-01-11', null, 'tiap minggu']);
    expect(baca('Bayar kas setiap hari minggu jam 8 malam')).toEqual(['Bayar kas', null, '2027-01-10', '20.00', 'tiap minggu']);
    expect(baca('Resume SIMB jumat tiap minggu')).toEqual(['Resume SIMB', 'SIMB', '2027-01-08', null, 'tiap minggu']);
    expect(baca('Piket tiap hari')).toEqual(['Piket tiap hari', null, null, null]);
  });

  it('yang bukan tanggal dibiarkan jadi nama', () => {
    for (const t of ['Resume bab 4', 'Kerjakan soal 3.15', 'Baca bab 3-4', 'Laporan mingguan', 'Tugas jumlah penduduk', 'Rapat jumat bahas acara', 'Ujian 31 februari', 'Kerjakan nanti', 'Beli 5 jangka', 'Resume sel', 'Tugas tgl 45', 'besok', 'Senin', '12.30', 'Main jam 30'])
      expect(baca(t), t).toEqual([t, null, null, null]);
    expect(baca('Kerjakan soal 3.15 besok')).toEqual(['Kerjakan soal 3.15', null, '2027-01-05', null]);
    expect(baca('Kumpul jumat').slice(0, 3)).toEqual(['Kumpul', null, '2027-01-08']);
    expect(baca('  Beli   map  ')).toEqual(['Beli map', null, null, null]);
  });

  it('matkul yang dipilih pengguna mengalahkan yang tertulis', () => {
    expect(baca('Laporan jarkom minggu depan', SENIN, data(), 'SPK')).toEqual(['Laporan jarkom', 'SPK', '2027-01-13', '12.30']);
    expect(baca('Laporan jarkom minggu depan', SENIN, data(), null)).toEqual(['Laporan jarkom', null, '2027-01-11', null]);
  });

  it('akhir bulan dan akhir tahun', () => {
    expect(kapan('besok', new Date(2026, 11, 31, 9))).toBe('2027-01-01 -');
    expect(kapan('2 januari', new Date(2026, 11, 31, 9))).toBe('2027-01-02 -');
    expect(kapan('sebulan lagi', new Date(2027, 0, 31, 9))).toBe('2027-02-28 -');
    expect(kapan('tgl 31', new Date(2027, 1, 1, 9))).toBe('2027-03-31 -');
    expect(kapan('29 februari', new Date(2027, 11, 1, 9))).toBe('2028-02-29 -');
  });
});
