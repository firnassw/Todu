import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { kemunculanTerbuka, rapikanLink, susunHariIni, susunItem } from '../src/aturan/tugas';
import { isiContoh } from '../src/data/contoh';
import { bacaSemua, DbTodu, simpanSuasana, tambah, ubah } from '../src/data/db';
import { bisaBatal } from '../src/data/jadwal';
import { simpanSemester } from '../src/data/pengaturan';
import { simpanUbahan, tambahTugas, ubahItem, type IsiTugas } from '../src/data/tugas';

const SENIN = new Date(2027, 0, 4, 6, 40);
const tugas = { nama: 'Laporan', matkulId: null, tanggal: null, jam: null, selesaiPada: null, sudahDitanya: false };

describe('penyimpanan di perangkat', () => {
  it('data tetap ada setelah app ditutup dan dibuka lagi', async () => {
    const db = new DbTodu('buka-lagi');
    const id = await tambah(db.tugas, tugas);
    await simpanSuasana(db, 'malam');
    db.close();
    const lagi = await bacaSemua(new DbTodu('buka-lagi'));
    expect(lagi.tugas.map(t => [t.id, t.nama])).toEqual([[id, 'Laporan']]);
    expect(lagi.suasana).toBe('malam');
  });

  it('data tiap akun terpisah', async () => {
    await tambah(new DbTodu('akun-a').tugas, tugas);
    expect((await bacaSemua(new DbTodu('akun-b'))).tugas).toEqual([]);
  });

  it('hapus bisa dibatalkan', async () => {
    const db = new DbTodu('hapus'), id = await tambah(db.tugas, tugas);
    await ubah(db.tugas, id, { dihapus: Date.now() });
    expect((await bacaSemua(db)).tugas).toEqual([]);
    await ubah(db.tugas, id, { dihapus: null });
    expect((await bacaSemua(db)).tugas).toHaveLength(1);
  });

  it('setiap perubahan ditandai belum terkirim, untuk sinkron nanti', async () => {
    const db = new DbTodu('kirim'), id = await tambah(db.tugas, tugas);
    await db.tugas.update(id, { kirim: 0, diubah: 1 });
    await ubah(db.tugas, id, { selesaiPada: 5 });
    const t = (await db.tugas.get(id))!;
    expect([t.kirim, t.selesaiPada, t.diubah > 1]).toEqual([1, 5, true]);
    await expect(ubah(db.tugas, 'tidak-ada', { nama: 'x' })).rejects.toThrow('tidak ada');
  });
});

describe('tugas mingguan', () => {
  const ISI: IsiTugas = { nama: 'Laporan praktikum', matkulId: null, tanggal: '2027-01-04', jam: '15.30', ulangi: true, catatan: '', link: '' };
  let n = 0;
  const buat = async (isi: Partial<IsiTugas> = {}) => { const db = new DbTodu(`mingguan-${++n}`); return { db, id: await tambahTugas(db, { ...ISI, ...isi }) }; };
  const item = async (db: DbTodu, w: Date) => susunItem(await bacaSemua(db), w);
  /** Tanggal yang belum selesai, dilihat pada satu waktu. */
  const terbuka = async (db: DbTodu, w: Date) => (await item(db, w)).filter(i => !i.selesaiPada).map(i => i.tanggal);
  const pada = (hari: number, jam = 6) => new Date(2027, 0, hari, jam);

  it('hanya yang terdekat yang tampil, dan yang belum selesai tetap jadi telat', async () => {
    const { db } = await buat();
    expect(await terbuka(db, pada(4))).toEqual(['2027-01-04']);
    expect(await terbuka(db, pada(4, 16))).toEqual(['2027-01-04', '2027-01-11']);
    expect(await terbuka(db, pada(19))).toEqual(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']);
  });

  it('selesai, batal selesai, lewati, dan ganti deadline hanya untuk minggu itu', async () => {
    const { db, id } = await buat(), [i] = await item(db, pada(4));
    await ubahItem(db, i, { selesaiPada: pada(4, 9).getTime() });
    expect(await terbuka(db, pada(4, 9))).toEqual(['2027-01-11']);
    const { selesai, kelompok } = susunHariIni(await item(db, pada(4, 9)), pada(4, 9));
    expect([selesai.map(s => s.tanggal), kelompok.tujuhHari.map(s => s.tanggal)]).toEqual([['2027-01-04'], ['2027-01-11']]);
    await ubahItem(db, selesai[0], { selesaiPada: null });
    expect(await terbuka(db, pada(4, 9))).toEqual(['2027-01-04']);

    const batal = await bisaBatal(db, [db.kemunculan], () => ubahItem(db, i, { dilewati: true }));
    expect(await terbuka(db, pada(4, 9))).toEqual(['2027-01-11']);
    await batal();
    expect(await terbuka(db, pada(4, 9))).toEqual(['2027-01-04']);

    await ubahItem(db, i, { pindah: '2027-01-08' });
    expect(await terbuka(db, pada(5))).toEqual(['2027-01-08', '2027-01-11']);
    expect((await bacaSemua(db)).tugas.find(t => t.id === id)!.tanggal).toBe('2027-01-04');
  });

  it('berhenti di akhir semester', async () => {
    const { db } = await buat();
    await simpanSuasana(db, 'pagi');
    await simpanSemester(db, { mulai: '2026-08-31', akhir: '2027-01-15' });
    expect(await terbuka(db, pada(13))).toEqual(['2027-01-04', '2027-01-11']);
    const [a, b] = await item(db, pada(13));
    await ubahItem(db, a, { selesaiPada: 1 });
    await ubahItem(db, b, { selesaiPada: 1 });
    expect(await terbuka(db, pada(13))).toEqual([]);
  });

  async function simpan(db: DbTodu, id: string, w: Date, isi: Partial<IsiTugas>, dibuka?: string) {
    const d = await bacaSemua(db), t = d.tugas.find(t => t.id === id)!, buka = t.ulangi ? kemunculanTerbuka(t, d.kemunculan, w, null) : [];
    await simpanUbahan(db, t, { ...ISI, ulangi: !!t.ulangi, tanggal: buka[0]?.jadi ?? t.tanggal, ...isi }, buka, buka.find(k => k.tanggal === dibuka) ?? buka[0], w);
  }

  it('mengganti nama tidak menggeser minggunya', async () => {
    const { db, id } = await buat();
    await simpan(db, id, pada(13), { nama: 'Laporan modul' });
    expect(await terbuka(db, pada(13))).toEqual(['2027-01-04', '2027-01-11', '2027-01-18']);
  });

  it('ganti hari: minggu berikutnya ikut hari baru, yang telat tidak hilang', async () => {
    const { db, id } = await buat();
    await simpan(db, id, pada(13), { tanggal: '2027-01-20' }, '2027-01-18');
    expect((await terbuka(db, pada(13))).sort()).toEqual(['2027-01-04', '2027-01-11', '2027-01-20']);
    expect((await terbuka(db, pada(21))).sort()).toEqual(['2027-01-04', '2027-01-11', '2027-01-20', '2027-01-27']);
  });

  it('berhenti diulang: tinggal satu tugas, ditambah yang telat', async () => {
    const { db, id } = await buat();
    await simpan(db, id, pada(8), { ulangi: false, tanggal: '2027-01-11' }, '2027-01-11');
    expect((await terbuka(db, pada(30))).sort()).toEqual(['2027-01-04', '2027-01-11']);
    expect((await bacaSemua(db)).tugas.every(t => !t.ulangi)).toBe(true);
  });

  it('tugas yang sudah selesai lalu diulang tetap selesai untuk minggu pertamanya', async () => {
    const { db, id } = await buat({ ulangi: false });
    await ubah(db.tugas, id, { selesaiPada: pada(4, 9).getTime() });
    await simpan(db, id, pada(4, 10), { ulangi: true });
    const semua = await item(db, pada(4, 10));
    expect(semua.map(i => [i.tanggal, !!i.selesaiPada])).toEqual([['2027-01-11', false], ['2027-01-04', true]]);
  });
});

it('link dirapikan, dan yang bukan alamat web ditolak', () => {
  expect(['spada.kampus.ac.id/laporan', ' https://a.id/x?y=1 ', 'http://a.id', 'a.id:8080/x', ''].map(rapikanLink)).toEqual(['https://spada.kampus.ac.id/laporan', 'https://a.id/x?y=1', 'http://a.id/', 'https://a.id:8080/x', '']);
  expect(['javascript:alert(1)', 'data:text/html,x', 'halo', 'dua kata.id', 'file:///c:/x'].map(rapikanLink)).toEqual([null, null, null, null, null]);
});

it('isi contoh menghasilkan Hari ini yang sama dengan desain', async () => {
  const db = new DbTodu('contoh');
  await isiContoh(db, SENIN);
  await isiContoh(db, SENIN);
  const { dulu, kelompok, selesai } = susunHariIni(susunItem(await bacaSemua(db), SENIN), SENIN);
  const nama = (d: { nama: string; asal: string }[]) => d.map(i => `${i.nama}, ${i.asal}`);
  expect(dulu?.nama).toBe('Resume bab 4');
  expect(kelompok.telat).toEqual([]);
  expect(nama(kelompok.hariIni)).toEqual(['Kuis di SPADA, KAI', 'Gambar alur pemesanan, Projek akhir RKPL']);
  expect(nama(kelompok.tujuhHari)).toEqual(['Laporan AHP, SPK', 'Laporan praktikum, Prak Jarkom, tiap minggu']);
  expect(nama(kelompok.nanti)).toEqual(['Esai kode etik, Etprof']);
  expect(nama(kelompok.tanpa)).toEqual(['Cari tempat magang, Tanpa matkul']);
  expect(nama(selesai)).toEqual(['Rangkum bab 2, PSTI']);
});
