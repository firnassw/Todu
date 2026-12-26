import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { kepingTugas } from '../src/aturan/bacaTugas';
import type { DataProjek } from '../src/aturan/projek';
import { keDate, type Suasana } from '../src/aturan/waktu';
import { susunWidget, WIDGET_KELUAR, type Lini } from '../src/aturan/widget';
import { terapkanAksi } from '../src/data/aksi';
import { DbTodu, tambah, type Langkah, type Matkul, type Projek, type Tugas } from '../src/data/db';

const baris = { diubah: 1, dihapus: null, kirim: 0 as const };
const tugas = (nama: string, tanggal: string | null, jam: string | null = null, lain: Partial<Tugas> = {}): Tugas => ({ ...baris, id: nama, nama, matkulId: null, tanggal, jam, selesaiPada: null, sudahDitanya: false, ...lain });
const PROJEK: Projek = { ...baris, id: 'p', nama: 'Aplikasi kasir', deadline: '2027-01-20' };
const langkah = (nama: string, tanggal: string, lain: Partial<Langkah> = {}): Langkah => ({ ...baris, id: nama, projekId: 'p', urutan: 0, tahap: 'A', nama, ukuran: 1, tanggal, anggota: null, selesaiPada: null, ...lain });
const data = (isi: Partial<DataProjek & { suasana: Suasana }> = {}) => ({ matkul: [], jadwal: [], pertemuan: [], kesibukan: [], tugas: [], kemunculan: [], projek: [], langkah: [], akhirSemester: null, suasana: 'otomatis' as Suasana, ...isi });
/** Senin 4 Januari 2027, 06.40. */
const PAGI = keDate('2027-01-04', '06.40');
const pada = <T,>(l: Lini<T>, tanggal: string, jam: string) => l.findLast(([sejak]) => sejak <= keDate(tanggal, jam).getTime())![1];

describe('isi widget', () => {
  it('urutannya sama dengan Hari ini, hanya sampai 7 hari ke depan', () => {
    const w = susunWidget(data({ tugas: [tugas('Nanti', '2027-01-20'), tugas('Tanpa', null), tugas('Laporan AHP', '2027-01-06', '12.30'), tugas('Kuis', '2027-01-04', '23.59'), tugas('Resume bab 4', '2027-01-02'), tugas('Beres', '2027-01-04', null, { selesaiPada: 1 })], projek: [PROJEK], langkah: [langkah('Gambar alur', '2027-01-04')] }), PAGI);
    expect(w.tugas.map(t => [t.nama, t.sisa[0][1].teks, t.sisa[0][1].jenis])).toEqual([['Resume bab 4', 'Telat 2 hari', 'telat'], ['Kuis', '17 jam lagi', 'hari-ini'], ['Gambar alur', 'Hari ini', 'hari-ini'], ['Laporan AHP', '2 hari lagi', 'nanti']]);
    expect(w.tugas[2].tujuan).toEqual({ tugasId: '', kemunculan: null, langkahId: 'Gambar alur' });
  });

  it('sisa waktunya terus berganti tanpa membuka app', () => {
    const { sisa } = susunWidget(data({ tugas: [tugas('Laporan', '2027-01-05', '12.30')] }), PAGI).tugas[0], teks = (t: string, j: string) => pada(sisa, t, j).teks;
    expect([teks('2027-01-04', '06.40'), teks('2027-01-04', '23.00'), teks('2027-01-05', '00.01'), teks('2027-01-05', '09.31'), teks('2027-01-05', '12.21'), teks('2027-01-05', '12.31'), teks('2027-01-05', '15.31'), teks('2027-01-06', '08.00')])
      .toEqual(['Besok', 'Besok', '12 jam lagi', '2 jam lagi', '9 menit lagi', 'Telat 1 menit', 'Telat 3 jam', 'Telat 1 hari']);
    expect(pada(sisa, '2027-01-05', '12.31').jenis).toBe('telat');
    // Urut, tanpa isi yang sama berturut-turut.
    expect(sisa.every(([t, v], n) => !n || (t > sisa[n - 1][0] && v.teks !== sisa[n - 1][1].teks))).toBe(true);
  });

  it('latarnya ikut Suasana, dan tanggalnya ikut berganti', () => {
    const w = susunWidget(data(), PAGI);
    expect([pada(w.malam, '2027-01-04', '17.59'), pada(w.malam, '2027-01-04', '18.00'), pada(w.malam, '2027-01-05', '04.59'), pada(w.malam, '2027-01-05', '05.00')]).toEqual([false, true, true, false]);
    expect(susunWidget(data({ suasana: 'malam' }), PAGI).malam).toEqual([[0, true]]);
    expect([pada(w.hari, '2027-01-04', '07.00'), pada(w.hari, '2027-01-05', '00.00')]).toEqual(['Sen, 4 Jan', 'Sel, 5 Jan']);
  });

  it('membawa jadwal untuk membaca tulisan, dan kosong kalau belum masuk', () => {
    const matkul = [{ ...baris, id: 'jk', nama: 'Jaringan Komputer', singkatan: 'Jarkom' } as Matkul], { jadwal } = susunWidget(data({ matkul }), PAGI);
    const baca = (teks: string) => kepingTugas(teks, JSON.parse(JSON.stringify(jadwal)), PAGI);
    expect([baca('laporan jarkom besok 23.59'), baca('beli map hari ini jam 5 sore'), baca('kuis 20 januari'), baca('jarkom tiap senin'), baca('beli map')])
      .toEqual([['Jarkom', 'Besok, 23.59'], ['Hari ini, 17.00'], ['Rab 20 Jan'], ['Jarkom', 'Sen 11 Jan', 'Tiap minggu'], []]);
    expect(WIDGET_KELUAR.jadwal).toBeNull();
  });

  it('ukurannya tetap kecil walaupun tugasnya banyak', () => {
    const w = susunWidget(data({ tugas: Array.from({ length: 40 }, (_, n) => tugas(`Tugas ${n}`, '2027-01-05', '12.30')) }), PAGI);
    expect(w.tugas).toHaveLength(8);
    expect(JSON.stringify(w).length).toBeLessThan(60_000);
  });
});

describe('centang di widget', () => {
  it('langkah projek dan tugas mingguan tertandai, dan aman dijalankan dua kali', async () => {
    const db = new DbTodu('widget');
    await db.projek.add(PROJEK);
    const l = await tambah(db.langkah, { ...langkah('Gambar alur', '2027-01-04') }), t = await tambah(db.tugas, { ...tugas('Laporan prak', '2027-01-05', '15.30', { ulangi: true }) });
    const aksi = [{ tugasId: '', kemunculan: null, langkahId: l, waktu: 100 }, { tugasId: t, kemunculan: '2027-01-05', waktu: 101 }, { tugasId: '', kemunculan: null, langkahId: 'tidak-ada', waktu: 102 }];
    expect((await terapkanAksi(db, aksi)).map(h => h.nama)).toEqual(['Gambar alur', 'Laporan prak']);
    expect([(await db.langkah.get(l))!.selesaiPada, (await db.kemunculan.get(`${t}_2027-01-05`))!.selesaiPada, (await db.tugas.get(t))!.selesaiPada]).toEqual([100, 101, null]);
    expect(await terapkanAksi(db, aksi)).toEqual([]);
  });
});

describe('tugas yang ditulis di widget', () => {
  it('dibaca menurut saat ditulis, tidak pernah tersimpan dua kali, dan yang diurungkan tidak kembali', async () => {
    const db = new DbTodu('widget-tulis'), jk = await tambah(db.matkul, { nama: 'Jaringan Komputer', singkatan: 'Jarkom' } as Matkul);
    const aksi = [{ tulis: { id: 'a', teks: 'laporan jarkom besok 23.59' }, waktu: keDate('2027-01-04', '23.50').getTime() }, { tulis: { id: 'b', teks: 'beli map' }, waktu: keDate('2027-01-04', '23.51').getTime() }];
    const hasil = await terapkanAksi(db, aksi);
    expect(hasil.map(h => [h.nama, h.baru])).toEqual([['laporan jarkom', true], ['beli map', true]]);
    expect(await db.tugas.get('a')).toMatchObject({ nama: 'laporan jarkom', matkulId: jk, tanggal: '2027-01-05', jam: '23.59', ulangi: false, selesaiPada: null, dihapus: null, kirim: 1 });
    expect(await db.tugas.get('b')).toMatchObject({ nama: 'beli map', matkulId: null, tanggal: null, jam: null });
    await hasil[1].batal();
    expect(await terapkanAksi(db, aksi)).toEqual([]);
    expect([await db.tugas.count(), (await db.tugas.get('b'))!.dihapus]).toEqual([2, expect.any(Number)]);
  });
});
