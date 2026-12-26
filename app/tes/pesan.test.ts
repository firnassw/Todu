import { describe, expect, it } from 'vitest';
import { bacaPesan } from '../src/aturan/bacaPesan';
import type { DataJadwal } from '../src/aturan/kelas';
import type { Jadwal, Matkul } from '../src/data/db';

/** Senin 4 Januari 2027, 06.40. */
const SENIN = new Date(2027, 0, 4, 6, 40);
const MATKUL: [singkatan: string, nama: string, hari: number, mulai: string][] = [
  ['DMJK', 'Desain & Manajemen Jaringan Komputer', 1, '07.30'], ['Prak DMJK', 'Praktikum Desain & Manajemen Jaringan Komputer', 1, '15.30'], ['PST', 'Perencanaan Strategis TI', 2, '07.30'], ['EPT', 'Etika Profesi TI', 2, '12.30'],
  ['RKPL', 'Rekayasa Kebutuhan Perangkat Lunak', 3, '07.30'], ['SPK', 'Sistem Pendukung Keputusan', 3, '12.30'], ['KAI', 'Keamanan Aset Informasi', 4, '07.30'], ['IMK', 'Interaksi Manusia & Komputer', 5, '13.00'], ['KS', 'Kapita Selekta', 6, '11.30'],
];
const data = {
  matkul: MATKUL.map(([singkatan, nama]) => ({ id: singkatan, singkatan, nama })) as Matkul[], pertemuan: [], kesibukan: [],
  jadwal: MATKUL.map(([matkulId, , hari, mulai]) => ({ id: `j-${matkulId}`, matkulId, hari, mulai, selesai: '18.00', ruang: '' })) as Jadwal[],
} as unknown as DataJadwal;
const baca = (pesan: string, sekarang = SENIN) => bacaPesan(pesan, data, sekarang);
const ringkas = (pesan: string, sekarang = SENIN) => { const h = baca(pesan, sekarang); return [h.nama, h.matkulId, h.tanggal, h.jam]; };

describe('pesan grup jadi draf tugas', () => {
  it('contoh di desain', () => {
    expect(baca('Guys, laporan AHP SPK dikumpul Rabu 12.30 ya')).toEqual({ nama: 'Laporan AHP', matkulId: 'SPK', tanggal: '2027-01-06', jam: '12.30', ulangi: false, link: '', catatan: '', isi: 'Guys, laporan AHP SPK dikumpul Rabu 12.30 ya' });
  });

  it.each<[string, (string | null)[]]>([
    ['Besok kumpul laporan jarkom ya gaes', ['Laporan jarkom', 'DMJK', '2027-01-05', null]],
    ['Jangan lupa resume IMK bab 4 deadline jumat jam 23.59!!', ['Resume bab 4', 'IMK', '2027-01-08', '23.59']],
    ['Ada tugas KAI dikumpul hari kamis', ['Tugas KAI', 'KAI', '2027-01-07', '07.30']],
    ['Izin info teman-teman, kuis etprof diundur jadi tanggal 12 Januari pukul 12.30 WIB', ['Kuis etprof', 'EPT', '2027-01-12', '12.30']],
    ['Info dari Bu Rina: tugas etprof essay 500 kata, kumpul di spada paling lambat Senin depan jam 23.59', ['Tugas etprof essay 500 kata', 'EPT', '2027-01-11', '23.59']],
    ['Selamat siang, untuk tugas RKPL dikumpulkan maksimal hari Jumat ya. Formatnya PDF, nama file NIM_Nama.', ['Tugas RKPL', 'RKPL', '2027-01-08', null]],
    ['Pengumpulan laporan akhir praktikum: Sabtu 23.59 di gform', ['Laporan akhir praktikum', null, '2027-01-09', '23.59']],
    ['Deadline proposal diperpanjang sampai Minggu 10 Jan', ['Proposal', null, '2027-01-10', null]],
    ['Tugas SPK\nMembuat kuesioner minimal 15 pertanyaan\nDikumpulkan tanggal 9 Januari 2027', ['Membuat kuesioner minimal 15 pertanyaan', 'SPK', '2027-01-09', null]],
    ['Nanti malem jam 8 zoom kelompok RKPL ya', ['Zoom kelompok RKPL', 'RKPL', '2027-01-04', '20.00']],
    ['Assalamualaikum wr wb. Mengingatkan makalah PSTI paling lambat Jumat, 8 Januari 2027 pukul 12:00 🙏🙏', ['Makalah PSTI', 'PST', '2027-01-08', '12.00']],
    ['*Tugas SPK:* laporan AHP kelompok (Rabu, 6/1/2027, pkl. 12.30)', ['Laporan AHP kelompok', 'SPK', '2027-01-06', '12.30']],
    ['Reminder: isi kuesioner dosen malam ini', ['Isi kuesioner dosen', null, '2027-01-04', null]],
  ])('%s', (pesan, hasil) => { expect(ringkas(pesan)).toEqual(hasil); });

  it('beberapa baris: nama, deadline, dan link diambil dari barisnya masing-masing', () => {
    const pesan = 'Halo semuanya 👋\nTugas SPK minggu ini:\n- Buat laporan AHP minimal 5 halaman\nDeadline: Rabu 6 Januari 12.30\nKumpul di https://spada.upnyk.ac.id/mod/assign/view.php?id=123.\nMakasih';
    const h = baca(pesan);
    expect(h).toMatchObject({ nama: 'Buat laporan AHP minimal 5 halaman', matkulId: 'SPK', tanggal: '2027-01-06', jam: '12.30', link: 'https://spada.upnyk.ac.id/mod/assign/view.php?id=123' });
    expect(h.catatan).toBe(pesan);
  });

  it('beberapa pesan sekaligus: nama pengirim dan jam kirimnya dibuang', () => {
    const h = baca('[4/1 06.10] Budi Santoso: guys tugas RKPL\n[4/1 06.11] Budi Santoso: bikin use case diagram, dikumpul lusa jam 7.30');
    expect(h).toMatchObject({ nama: 'Bikin use case diagram', matkulId: 'RKPL', tanggal: '2027-01-06', jam: '07.30' });
    expect(h.isi).toBe('guys tugas RKPL\nbikin use case diagram, dikumpul lusa jam 7.30');
  });

  it('"besok" dihitung dari kapan pesannya dikirim', () => {
    expect(ringkas('[3/1/27, 20.15] Ani: besok kumpul review jurnal')).toEqual(['Review jurnal', null, '2027-01-04', null]);
    // Bahasa HP Inggris: bulan ditulis lebih dulu.
    expect(ringkas('[1/3, 8:15 PM] Ani: besok kumpul review jurnal')).toEqual(['Review jurnal', null, '2027-01-04', null]);
  });

  it('tanpa tanggal: deadline kosong, diisi sendiri', () => {
    expect(ringkas('guys jangan lupa revisi proposal')).toEqual(['Revisi proposal', null, null, null]);
    expect(baca('Materi buat ujian: bit.ly/materi-spk')).toMatchObject({ tanggal: null, link: 'https://bit.ly/materi-spk' });
  });

  it('tugas mingguan', () => {
    expect(baca('Laporan prak jarkom dikumpul tiap senin jam 15.30')).toMatchObject({ nama: 'Laporan prak jarkom', matkulId: 'Prak DMJK', tanggal: '2027-01-11', jam: '15.30', ulangi: true });
  });

  it('pesan yang aneh tidak membuatnya gagal', () => {
    for (const p of ['', '   ', '👍', 'ya', 'https://spada.upnyk.ac.id/x', '[4/1 06.10] Budi: ', 'a'.repeat(5000), '12.30', '((((']) expect(() => baca(p), p.slice(0, 20)).not.toThrow();
    expect(baca('https://spada.upnyk.ac.id/x')).toMatchObject({ nama: '', link: 'https://spada.upnyk.ac.id/x', tanggal: null });
    expect(baca(`Tugas SPK ${'sangat '.repeat(40)}panjang`).nama.length).toBeLessThanOrEqual(70);
  });
});
