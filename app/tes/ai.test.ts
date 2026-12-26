import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { HasilAi } from '../supabase/functions/ai/pecah';
import { drafDariAi, kebiasaan, samarkan } from '../src/aturan/ai';
import { tanggalPecahan, type DataProjek } from '../src/aturan/projek';
import { bacaSemua, barisBaru, DbTodu, tambah, type Langkah, type Projek } from '../src/data/db';
import { catatKunci } from '../src/data/pengaturan';
import { pecahLangkah } from '../src/data/projek';

const HARI_INI = '2027-01-04';
const projek = barisBaru<Projek>({ nama: 'Projek akhir RKPL', deadline: '2027-01-21', anggota: ['Dito'] }, 'p');
const langkah = (nama: string, urutan: number, isi: Partial<Langkah> = {}) => barisBaru<Langkah>({ projekId: 'p', urutan, tahap: 'Bangun', nama, ukuran: 2, tanggal: null, anggota: null, selesaiPada: null, ...isi }, nama);
const data = (l: Langkah[]): DataProjek => ({ matkul: [], jadwal: [], pertemuan: [], kesibukan: [], kalender: { mulai: null, akhir: null, libur: [] }, tugas: [], kemunculan: [], akhirSemester: null, projek: [projek], langkah: l });
const kecil = (n: number) => Array.from({ length: n }, () => ({ ukuran: 1 as const, anggota: null }));

describe('nama teman', () => {
  const s = samarkan(['Dito', 'Rani P.']);
  it('diganti sebelum dikirim, dan dikembalikan setelahnya', () => {
    expect(s.tutup('Bareng dito dan Rani P. Ditolak dosen.')).toBe('Bareng Teman 1 dan Teman 2 Ditolak dosen.');
    expect(s.buka('Cek desain bareng Teman 1 dan teman 2')).toBe('Cek desain bareng Dito dan Rani P.');
    expect([s.pelaksana('Teman 2'), s.pelaksana('saya'), s.pelaksana('Orang lain')]).toEqual(['Rani P.', null, null]);
  });

  it('jawaban Gemini jadi draf dengan nama aslinya', () => {
    const h: HasilAi = { dikumpulkan: ['Web'], tahap: [{ nama: 'Bangun', langkah: [{ nama: 'Uji bareng Teman 1', ukuran: 'besar', untuk: [1], oleh: 'Teman 1' }, { nama: 'Buat 5 tabel', ukuran: 'kecil', untuk: [1], oleh: 'saya' }] }] };
    expect(drafDariAi(h, s)).toEqual([{ kunci: 0, tahap: 'Bangun', nama: 'Uji bareng Dito', ukuran: 3, anggota: 'Dito', tanggal: null }, { kunci: 1, tahap: 'Bangun', nama: 'Buat 5 tabel', ukuran: 1, anggota: null, tanggal: null }]);
  });
});

describe('kebiasaan', () => {
  const beres = (n: number, tanggal: string, pada: string, isi: Partial<Langkah> = {}) => langkah(`RAHASIA ${n}`, n, { ukuran: 3, tanggal, selesaiPada: new Date(`${pada}T10:00`).getTime(), ...isi });
  it('baru ditulis kalau datanya cukup, tanpa nama langkahnya', () => {
    const telat = [1, 2, 3].map(n => beres(n, '2027-01-02', '2027-01-04'));
    expect(kebiasaan(telat, [projek])).toBeUndefined();
    const cukup = [...telat, beres(4, '2027-01-04', '2027-01-04')];
    expect(kebiasaan(cukup, [projek])).toBe('Langkah besar sering telat (3 dari 4).');
    expect(kebiasaan(cukup, [{ ...projek, dihapus: 1 }])).toBeUndefined();
    expect(kebiasaan(cukup.map(l => ({ ...l, anggota: 'Dito' })), [projek])).toBeUndefined();
  });
  it('langkah yang sering dihapus ikut disebut', () => {
    expect(kebiasaan([1, 2, 3, 4, 5].map(n => ({ ...langkah(String(n), n), dihapus: n < 3 ? 1 : null })), [projek])).toBe('Langkah sedang sering dihapus (2 dari 5).');
  });
});

describe('pecah lagi', () => {
  it('tanggalnya di antara langkah sebelumnya dan tanggal aslinya', () => {
    const asal = langkah('Buat fitur', 2, { ukuran: 3, tanggal: '2027-01-14' }), t = tanggalPecahan(data([langkah('Login', 1, { tanggal: '2027-01-08' }), asal, langkah('Uji', 3, { tanggal: '2027-01-16' })]), asal, kecil(3), projek.deadline, HARI_INI);
    expect([...t].sort()).toEqual(t);
    expect(t[0] > '2027-01-08' && t[2] === '2027-01-14').toBe(true);
  });

  it('yang sudah telat ditaruh mulai besok, dan tidak melewati deadline', () => {
    const asal = langkah('Buat fitur', 1, { ukuran: 3, tanggal: '2027-01-02' });
    expect(tanggalPecahan(data([asal]), asal, kecil(3), projek.deadline, HARI_INI)[0]).toBe('2027-01-05');
    const mepet = { ...asal, tanggal: '2027-01-04' };
    for (const t of tanggalPecahan(data([mepet]), mepet, kecil(5), '2027-01-06', HARI_INI)) expect(t <= '2027-01-05').toBe(true);
  });

  it('tanggal yang dipilih pengguna tetap dipakai', () => {
    const asal = langkah('Buat fitur', 1, { ukuran: 3, tanggal: '2027-01-14' });
    expect(tanggalPecahan(data([asal]), asal, [...kecil(2), { ukuran: 1, anggota: null, tanggal: '2027-01-12' }], projek.deadline, HARI_INI)[2]).toBe('2027-01-12');
  });

  it('menggantikan langkah asalnya di tempat yang sama, dan bisa dibatalkan', async () => {
    const db = new DbTodu('uji-pecah'), nama = async () => (await bacaSemua(db)).langkah.sort((a, b) => a.urutan - b.urutan).map(l => l.nama);
    const { id: _, ...isi } = projek, p = await tambah(db.projek, isi as never);
    for (const [n, x] of ['Login', 'Buat fitur', 'Uji'].entries()) await tambah(db.langkah, { projekId: p, urutan: n, tahap: 'Bangun', nama: x, ukuran: 3, tanggal: '2027-01-14', anggota: null, selesaiPada: null });
    const semua = (await bacaSemua(db)).langkah, asal = semua.find(l => l.nama === 'Buat fitur')!;
    const batal = await pecahLangkah(db, semua, asal, ['Buat form', 'Simpan ke tabel', 'Tampilkan daftar'].map(x => ({ nama: x, ukuran: 1 as const, anggota: null, tanggal: '2027-01-14' })));
    expect(await nama()).toEqual(['Login', 'Buat form', 'Simpan ke tabel', 'Tampilkan daftar', 'Uji']);
    await batal();
    expect(await nama()).toEqual(['Login', 'Buat fitur', 'Uji']);
  });
});

it('yang tersimpan di perangkat hanya 4 karakter terakhir key', async () => {
  const db = new DbTodu('uji-kunci');
  expect((await bacaSemua(db)).kunciAi).toBe('');
  await catatKunci(db, '7Qx4');
  expect((await bacaSemua(db)).kunciAi).toBe('7Qx4');
  await catatKunci(db, '');
  expect((await bacaSemua(db)).kunciAi).toBe('');
});
