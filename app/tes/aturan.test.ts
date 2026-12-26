import { describe, expect, it } from 'vitest';
import { awalMinggu, idPertemuan, kelasHariIni, kelasTanggal, kesibukanTanggal, lama, type DataJadwal } from '../src/aturan/kelas';
import { kelompokDari, langkahTampil, perluDitanya, sisaWaktu, susunHariIni, type Item } from '../src/aturan/tugas';
import { apakahMalam, keTanggal, selisihHari, tambahHari, tanggalPanjang } from '../src/aturan/waktu';
import type { Jadwal, Langkah, Matkul } from '../src/data/db';

const SENIN = new Date(2027, 0, 4, 6, 40);
const item = (nama: string, tanggal: string | null, jam: string | null = null, lain: Partial<Item> = {}): Item =>
  ({ id: nama, jenis: 'tugas', tugasId: nama, kemunculan: null, matkulId: null, projekId: null, nama, asal: '', tanggal, jam, selesaiPada: null, sudahDitanya: false, ...lain });

describe('waktu', () => {
  it('melewati akhir bulan, akhir tahun, dan 29 Februari', () => {
    expect(tambahHari('2026-12-31', 1)).toBe('2027-01-01');
    expect(tambahHari('2028-02-28', 1)).toBe('2028-02-29');
    expect(selisihHari('2026-12-26', '2027-01-04')).toBe(9);
    expect(keTanggal(new Date(2027, 0, 4, 23, 59))).toBe('2027-01-04');
    expect(tanggalPanjang(SENIN)).toBe('Senin, 4 Januari');
  });

  it('suasana otomatis: malam dari 18.00 sampai 05.00', () => {
    const pukul = (j: number, m = 0) => apakahMalam('otomatis', new Date(2027, 0, 4, j, m));
    expect([pukul(17, 59), pukul(18), pukul(0), pukul(4, 59), pukul(5)]).toEqual([false, true, true, true, false]);
    expect(apakahMalam('pagi', new Date(2027, 0, 4, 22))).toBe(false);
    expect(apakahMalam('malam', SENIN)).toBe(true);
  });
});

describe('kelompok dan sisa waktu', () => {
  it.each([
    ['2027-01-02', null, 'telat', 'Telat 2 hari', 'Sab 2 Jan'],
    ['2027-01-04', '06.10', 'telat', 'Telat 30 menit', 'Sen 4 Jan'],
    ['2027-01-04', '23.59', 'hariIni', '17 jam lagi', '23.59'],
    ['2027-01-04', '07.10', 'hariIni', '30 menit lagi', '07.10'],
    ['2027-01-04', null, 'hariIni', 'Hari ini', ''],
    ['2027-01-05', '07.30', 'tujuhHari', 'Besok', 'Sel, 07.30'],
    ['2027-01-06', '12.30', 'tujuhHari', '2 hari lagi', 'Rab, 12.30'],
    ['2027-01-11', '15.30', 'tujuhHari', '7 hari lagi', 'Sen, 15.30'],
    ['2027-01-12', null, 'nanti', '8 hari lagi', 'Sel 12 Jan'],
    ['2027-01-19', '12.30', 'nanti', '15 hari lagi', 'Sel 19 Jan, 12.30'],
    [null, null, 'tanpa', '', ''],
  ])('%s %s masuk %s', (tanggal, jam, kelompok, utama, kedua) => {
    const i = item('x', tanggal, jam);
    expect(kelompokDari(i, SENIN)).toBe(kelompok);
    expect(sisaWaktu(i, SENIN)).toEqual({ utama, kedua });
  });

  it('jam kosong dianggap 23.59, lalu telat setelah tengah malam', () => {
    const i = item('x', '2027-01-04');
    expect(kelompokDari(i, new Date(2027, 0, 4, 23, 59))).toBe('hariIni');
    expect(kelompokDari(i, new Date(2027, 0, 5, 0, 0))).toBe('telat');
    expect(sisaWaktu(i, new Date(2027, 0, 5, 0, 0)).utama).toBe('Telat 1 hari');
  });

  it('hanya telat lebih dari 7 hari yang ditanyakan, dan hanya sekali', () => {
    expect(perluDitanya(item('x', '2026-12-28'), SENIN)).toBe(false);
    expect(perluDitanya(item('x', '2026-12-27'), SENIN)).toBe(true);
    expect(perluDitanya(item('x', '2026-12-27', null, { sudahDitanya: true }), SENIN)).toBe(false);
    expect(perluDitanya(item('x', '2026-12-27', null, { jenis: 'langkah' }), SENIN)).toBe(false);
  });
});

describe('susunan Hari ini', () => {
  const nama = (d: Item[]) => d.map(i => i.nama);

  it('yang paling mendesak jadi Kerjakan dulu dan tidak diulang di daftar', () => {
    const isi = susunHariIni([item('Kuis', '2027-01-04', '23.59'), item('Alur', '2027-01-04'), item('Resume', '2027-01-02'), item('Rangkum', '2027-01-05', null, { selesaiPada: SENIN.getTime() })], SENIN);
    expect(isi.dulu?.nama).toBe('Resume');
    expect(isi.kelompok.telat).toEqual([]);
    expect(nama(isi.kelompok.hariIni)).toEqual(['Kuis', 'Alur']);
    expect(nama(isi.selesai)).toEqual(['Rangkum']);
  });

  it('yang perlu ditanya menunggu jawaban di kelompok Telat, bukan jadi judul', () => {
    const lama = item('Review jurnal', '2026-12-26'), resume = item('Resume', '2027-01-02');
    const isi = susunHariIni([lama, resume], SENIN);
    expect(isi.dulu).toBe(resume);
    expect(isi.kelompok.telat).toEqual([lama]);
    expect(susunHariIni([{ ...lama, sudahDitanya: true }, resume], SENIN).dulu?.nama).toBe('Review jurnal');
  });

  it('tugas minggu depan tidak jadi Kerjakan dulu, dan yang selesai kemarin tidak tampil', () => {
    const isi = susunHariIni([item('Laporan', '2027-01-06'), item('Lama', null, null, { selesaiPada: SENIN.getTime() - 864e5 })], SENIN);
    expect(isi.dulu).toBeNull();
    expect(isi.selesai).toEqual([]);
    expect(isi.kosong).toBe(false);
  });
});

describe('langkah projek', () => {
  const langkah = (nama: string, urutan: number, tanggal: string, lain: Partial<Langkah> = {}) => ({ id: nama, projekId: 'p', urutan, nama, tanggal, anggota: null, selesaiPada: null, ...lain }) as Langkah;
  const tampil = (d: Langkah[]) => langkahTampil(d, SENIN).map(l => l.nama);

  it('hanya langkah berikutnya milik sendiri', () => {
    expect(tampil([langkah('login', 2, '2027-01-02', { anggota: 'Dito' }), langkah('tabel', 3, '2027-01-08'), langkah('fitur', 4, '2027-01-14')])).toEqual(['tabel']);
  });

  it('ditambah yang jatuh tempo hari ini atau telat', () => {
    expect(tampil([langkah('a', 1, '2027-01-08'), langkah('b', 2, '2027-01-04'), langkah('c', 3, '2027-01-03'), langkah('d', 4, '2027-01-09')])).toEqual(['a', 'b', 'c']);
  });
});

describe('kelas', () => {
  const j = (hari: number, mulai: string, selesai: string, ruang = 'Gd.B-201') => ({ id: `${hari}${mulai}`, matkulId: 'm', hari, mulai, selesai, ruang }) as Jadwal;
  const jadwal = [j(1, '15.30', '17.30', 'Laboratorium Komputer'), j(1, '07.30', '09.15'), j(2, '07.30', '10.00'), j(2, '10.00', '11.45'), j(2, '12.30', '14.15'), j(4, '07.30', '09.15'), j(5, '08.00', '10.00'), j(6, '08.00', '12.00')];
  const matkul = [{ id: 'm', singkatan: 'Jarkom', pretest: true }] as Matkul[];
  const data = (lain: object = {}) => ({ matkul, jadwal, pertemuan: [], kesibukan: [], ...lain }) as unknown as DataJadwal;
  const SEMINGGU = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'];

  it('kesibukan mengikuti jam kuliah', () => {
    expect(SEMINGGU.map(t => kesibukanTanggal(data(), t))).toEqual(['sedang', 'padat', 'longgar', 'longgar', 'longgar', 'sedang', 'libur']);
    expect(kesibukanTanggal(data({ jadwal: [] }), SEMINGGU[0])).toBe('libur');
  });

  it('urut jam, yang lewat ditandai, dan hilang kalau semua sudah lewat', () => {
    const siang = kelasHariIni(data(), '2027-01-04', new Date(2027, 0, 4, 12));
    expect(siang.map(k => [k.mulai, k.ruang, k.lewat])).toEqual([['07.30', 'Gd.B-201', true], ['15.30', 'Lab Komputer', false]]);
    expect(kelasHariIni(data(), '2027-01-04', new Date(2027, 0, 4, 17, 30))).toEqual([]);
  });

  it('pilihan untuk satu tanggal menang atas pilihan mingguan, lalu atas tebakan app', () => {
    const kesibukan = [{ id: 'hari-1', nilai: 'padat' }, { id: '2027-01-11', nilai: 'longgar' }];
    expect(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-05'].map(t => kesibukanTanggal(data({ kesibukan }), t))).toEqual(['padat', 'longgar', 'padat', 'padat']);
  });

  it('perubahan satu minggu tidak ikut ke minggu lain, dan kelas yang diliburkan tidak dihitung', () => {
    const ubah = { id: idPertemuan('115.30', '2027-01-04'), mulai: '13.00', selesai: '15.00', ruang: null, libur: false }, libur = { id: idPertemuan('107.30', '2027-01-04'), mulai: null, selesai: null, ruang: null, libur: true };
    const d = data({ pertemuan: [ubah, libur] });
    expect(kelasTanggal(d, '2027-01-04').map(k => [k.mulai, k.selesai, k.ruang, k.libur])).toEqual([['07.30', '09.15', 'Gd.B-201', true], ['13.00', '15.00', 'Laboratorium Komputer', false]]);
    expect(kelasTanggal(d, '2027-01-11').map(k => k.mulai)).toEqual(['07.30', '15.30']);
    expect(kesibukanTanggal(d, '2027-01-04')).toBe('longgar');
    expect(kelasHariIni(d, '2027-01-04', SENIN).map(k => k.mulai)).toEqual(['13.00']);
  });

  it('kelas yang bertabrakan saling ditandai, yang hanya bersambung tidak', () => {
    const d = data({ jadwal: [j(5, '13.00', '14.45'), j(5, '14.00', '15.45'), j(5, '15.45', '17.00')] });
    expect(kelasTanggal(d, '2027-01-08').map(k => k.bentrok.length)).toEqual([1, 1, 0]);
  });

  it('hari Minggu membuka minggu berikutnya', () => {
    expect(['2027-01-04', '2027-01-09', '2027-01-10'].map(awalMinggu)).toEqual(['2027-01-04', '2027-01-04', '2027-01-11']);
    expect([225, 120, 45].map(lama)).toEqual(['3 jam 45 menit', '2 jam', '45 menit']);
  });
});
