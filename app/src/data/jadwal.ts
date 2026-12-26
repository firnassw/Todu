import type { Table } from 'dexie';
import { singkatNama, type BarisJadwal } from '../aturan/bacaJadwal';
import { HARI } from '../aturan/waktu';
import { tambah, ubah, type Baris, type DbTodu, type Jadwal, type Matkul } from './db';

/** Baris yang semua bagiannya sudah terisi. */
export type BarisLengkap = BarisJadwal & { hari: number; mulai: string; selesai: string; pretest?: boolean };
export const lengkap = (b: BarisJadwal): b is BarisLengkap => !!b.nama && b.hari !== null && !!b.mulai && !!b.selesai && b.mulai < b.selesai;

export type JenisPerubahan = 'hari' | 'jam' | 'ruang' | 'baru' | 'hilang';
export type Perubahan = { nama: string; jenis: JenisPerubahan; teks: string; hari: number[] };
/** Isi database yang akan berubah, dihitung dulu supaya bisa ditunjukkan sebelum disimpan. */
export type Rencana = {
  perubahan: Perubahan[];
  tetap: number;
  matkulBaru: { nama: string; pretest: boolean; jadwal: BarisLengkap[] }[];
  jadwalBaru: (BarisLengkap & { matkulId: string })[];
  jadwalUbah: { id: string; isi: Pick<Jadwal, 'hari' | 'mulai' | 'selesai' | 'ruang'> }[];
  jadwalHapus: string[];
  matkulHapus: string[];
};

const kunci = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]/gu, '');
const jam = (j: { mulai: string; selesai: string }) => `${j.mulai}-${j.selesai}`;

/** Membandingkan tabel baru dengan jadwal yang tersimpan. Singkatan, pre-test, dan pengingat matkul lama tidak diubah. */
export function susunRencana(lama: { matkul: Matkul[]; jadwal: Jadwal[] }, baru: BarisLengkap[]): Rencana {
  const r: Rencana = { perubahan: [], tetap: 0, matkulBaru: [], jadwalBaru: [], jadwalUbah: [], jadwalHapus: [], matkulHapus: [] };
  const kelompok = new Map<string, BarisLengkap[]>();
  for (const b of baru) kelompok.set(kunci(b.nama), [...(kelompok.get(kunci(b.nama)) ?? []), b]);

  const sisa = new Map(lama.matkul.map(m => [m.id, m]));
  const cocok = new Map<string, Matkul>();
  const pasangkan = (cari: (m: Matkul, baris: BarisLengkap[], k: string) => boolean) => {
    for (const [k, baris] of kelompok) if (!cocok.has(k)) for (const m of sisa.values()) if (cari(m, baris, k)) { cocok.set(k, m); sisa.delete(m.id); break; }
  };
  pasangkan((m, _, k) => kunci(m.nama) === k);
  pasangkan((m, _, k) => kunci(m.singkatan) === k);
  // Nama yang sudah diganti pengguna tetap dikenali dari hari, jam, dan ruangnya.
  // Kalau kelasnya cocok dengan beberapa matkul sekaligus, itu hasil baca yang salah, bukan nama yang diganti.
  const sekelas = (m: Matkul, baris: BarisLengkap[]) => baris.some(b => lama.jadwal.some(j => j.matkulId === m.id && j.hari === b.hari && jam(j) === jam(b) && kunci(j.ruang) === kunci(b.ruang)));
  pasangkan((m, baris) => sekelas(m, baris) && [...kelompok.values()].filter(b => sekelas(m, b)).length === 1);

  for (const [k, baris] of kelompok) {
    const m = cocok.get(k);
    if (!m) {
      r.matkulBaru.push({ nama: baris[0].nama, pretest: baris.some(b => b.pretest), jadwal: baris });
      r.perubahan.push({ nama: baris[0].nama, jenis: 'baru', teks: `Matkul baru, ${baris.map(b => `${HARI[b.hari]} ${jam(b)}`).join(' dan ')}`, hari: baris.map(b => b.hari) });
      continue;
    }
    const punya = lama.jadwal.filter(j => j.matkulId === m.id), belum = [...baris], pasangan: [Jadwal, BarisLengkap][] = [];
    for (const sama of [(j: Jadwal, b: BarisLengkap) => j.hari === b.hari && j.mulai === b.mulai, (j: Jadwal, b: BarisLengkap) => j.hari === b.hari, () => true])
      for (const j of punya) {
        const n = pasangan.some(p => p[0] === j) ? -1 : belum.findIndex(b => sama(j, b));
        if (n >= 0) pasangan.push([j, ...belum.splice(n, 1)] as [Jadwal, BarisLengkap]);
      }

    const teks: string[] = [], hari = new Set<number>();
    let jenis: JenisPerubahan | null = null;
    const catat = (j: JenisPerubahan, t: string, ...h: number[]) => { jenis ??= j; teks.push(teks.length ? t[0].toLowerCase() + t.slice(1) : t); h.forEach(x => hari.add(x)); };
    for (const [j, b] of pasangan) {
      const awal = teks.length;
      if (j.hari !== b.hari) catat('hari', `Pindah dari ${HARI[j.hari]} ke ${HARI[b.hari]}`, j.hari, b.hari);
      if (jam(j) !== jam(b)) catat('jam', `Jam jadi ${jam(b)}`, b.hari);
      if (b.ruang && kunci(j.ruang) !== kunci(b.ruang)) catat('ruang', `Ruang jadi ${b.ruang}`, b.hari);
      if (teks.length > awal) r.jadwalUbah.push({ id: j.id, isi: { hari: b.hari, mulai: b.mulai, selesai: b.selesai, ruang: b.ruang || j.ruang } });
    }
    for (const b of belum) { r.jadwalBaru.push({ ...b, matkulId: m.id }); catat('hari', `Tambahan ${HARI[b.hari]} ${jam(b)}`, b.hari); }
    for (const j of punya) if (!pasangan.some(p => p[0] === j)) { r.jadwalHapus.push(j.id); catat('hari', `${HARI[j.hari]} ${jam(j)} tidak ada lagi`, j.hari); }
    if (jenis) r.perubahan.push({ nama: m.singkatan, jenis, teks: teks.join(', '), hari: [...hari] });
    else r.tetap++;
  }

  for (const m of sisa.values()) {
    const punya = lama.jadwal.filter(j => j.matkulId === m.id);
    r.matkulHapus.push(m.id);
    r.jadwalHapus.push(...punya.map(j => j.id));
    r.perubahan.push({ nama: m.singkatan, jenis: 'hilang', teks: 'Tidak ada di jadwal baru', hari: punya.map(j => j.hari) });
  }
  return r;
}

export async function simpanRencana(db: DbTodu, r: Rencana, singkatanLama: string[]) {
  const dipakai = new Set(singkatanLama), dihapus = Date.now();
  for (const { nama, pretest, jadwal } of r.matkulBaru) {
    let singkatan = singkatNama(nama);
    for (let n = 2; dipakai.has(singkatan); n++) singkatan = `${singkatNama(nama)} ${n}`;
    dipakai.add(singkatan);
    const matkulId = await tambah(db.matkul, { nama, singkatan, pretest, ingatkan: 0 });
    for (const { hari, mulai, selesai, ruang } of jadwal) await tambah(db.jadwal, { matkulId, hari, mulai, selesai, ruang });
  }
  for (const { matkulId, hari, mulai, selesai, ruang } of r.jadwalBaru) await tambah(db.jadwal, { matkulId, hari, mulai, selesai, ruang });
  for (const { id, isi } of r.jadwalUbah) await ubah(db.jadwal, id, isi);
  for (const id of r.jadwalHapus) await ubah(db.jadwal, id, { dihapus });
  for (const id of r.matkulHapus) await ubah(db.matkul, id, { dihapus });
}

/**
 * Menjalankan perubahan sekaligus, lalu mengembalikan cara membatalkannya.
 * Yang dibatalkan hanya baris yang disentuh perubahan ini, jadi kiriman dari perangkat lain tidak ikut mundur.
 */
export async function bisaBatal(db: DbTodu, tabel: Table<any, string>[], kerja: () => Promise<unknown>) {
  const baca = async () => Promise.all(tabel.map(async t => new Map(((await t.toArray()) as Baris[]).map(b => [b.id, b]))));
  const [sebelum, sesudah] = await db.transaction('rw', tabel, async () => { const awal = await baca(); await kerja(); return [awal, await baca()]; });
  return () => db.transaction('rw', tabel, async () => {
    for (const [n, t] of tabel.entries()) for (const [id, b] of sesudah[n]) {
      const awal = sebelum[n].get(id);
      if (awal?.diubah === b.diubah) continue;
      const { id: _, diubah: __, kirim: ___, ...isi } = awal ?? { ...b, dihapus: Date.now() };
      await ubah(t, id, isi);
    }
  });
}
