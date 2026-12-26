import { bagiLangkah, type DataProjek, type Ukuran } from '../aturan/projek';
import type { Tanggal } from '../aturan/waktu';
import { tambah, ubah, type DbTodu, type Langkah, type Projek } from './db';
import { bisaBatal } from './jadwal';

export type IsiLangkah = { tahap: string; nama: string; ukuran: Ukuran; anggota: string | null; tanggal: Tanggal };
export type IsiProjek = { nama: string; deadline: Tanggal; anggota: string[] };

const batalkan = (db: DbTodu, kerja: () => Promise<unknown>) => bisaBatal(db, [db.projek, db.langkah], kerja);
const urutan = (langkah: Langkah[]) => [...langkah].sort((a, b) => a.urutan - b.urutan);

export async function simpanProjek(db: DbTodu, isi: IsiProjek, langkah: IsiLangkah[]) {
  let id = '';
  const batal = await batalkan(db, async () => {
    id = await tambah(db.projek, { ...isi, mulai: langkah.map(l => l.tanggal).sort()[0] ?? null });
    for (const [n, l] of langkah.entries()) await tambah(db.langkah, { ...l, projekId: id, urutan: n, selesaiPada: null });
  });
  return { id, batal };
}

/** Memberi tanggal baru untuk semua langkah yang belum selesai. kurang: poin yang tidak muat sampai deadline. */
async function hitungUlang(db: DbTodu, data: DataProjek, projekId: string, deadline: Tanggal, langkah: Langkah[], hariIni: Tanggal) {
  const sisa = urutan(langkah.filter(l => l.projekId === projekId && !l.selesaiPada));
  const { tanggal, butuh, tersedia } = bagiLangkah(data, sisa.map(({ ukuran, anggota }) => ({ ukuran, anggota })), deadline, hariIni, projekId);
  for (const [n, l] of sisa.entries()) if (l.tanggal !== tanggal[n]) await ubah(db.langkah, l.id, { tanggal: tanggal[n] });
  return { jumlah: sisa.filter((l, n) => l.tanggal !== tanggal[n]).length, kurang: Math.max(0, butuh - tersedia) };
}

export async function bagiUlang(db: DbTodu, data: DataProjek, projek: Projek, hariIni: Tanggal) {
  let hasil = { jumlah: 0, kurang: 0 };
  const batal = await batalkan(db, async () => { hasil = await hitungUlang(db, data, projek.id, projek.deadline, data.langkah, hariIni); });
  return { ...hasil, batal };
}

/** Anggota baru untuk satu langkah. Nama yang hanya diganti tulisannya tetap memegang langkahnya, yang dikeluarkan langkahnya jadi milik sendiri. */
function pindahAnggota(lama: string[], baru: string[]) {
  const hilang = lama.filter(a => !baru.includes(a)), muncul = baru.filter(a => !lama.includes(a));
  return (a: string | null) => (!a || baru.includes(a) ? a : hilang.length === 1 && muncul.length === 1 && lama.length === baru.length ? muncul[0] : null);
}

export async function ubahProjek(db: DbTodu, data: DataProjek, projek: Projek, isi: IsiProjek, hariIni: Tanggal) {
  const pindah = pindahAnggota(projek.anggota ?? [], isi.anggota);
  const langkah = data.langkah.map(l => (l.projekId === projek.id ? { ...l, anggota: pindah(l.anggota) } : l));
  const bebanBerubah = langkah.some((l, n) => !l.selesaiPada && !l.anggota !== !data.langkah[n].anggota);
  let kurang = 0;
  const batal = await batalkan(db, async () => {
    await ubah(db.projek, projek.id, isi);
    for (const [n, l] of langkah.entries()) if (l.anggota !== data.langkah[n].anggota) await ubah(db.langkah, l.id, { anggota: l.anggota });
    if (isi.deadline !== projek.deadline || bebanBerubah) ({ kurang } = await hitungUlang(db, data, projek.id, isi.deadline, langkah, hariIni));
  });
  return { kurang, batal };
}

/** Langkah baru ditaruh paling akhir di tahapnya. */
export function tambahLangkah(db: DbTodu, projekId: string, semua: Langkah[], isi: IsiLangkah) {
  const langkah = urutan(semua.filter(l => l.projekId === projekId)), n = langkah.findLastIndex(l => l.tahap === isi.tahap);
  const sebelum = (n < 0 ? langkah.at(-1) : langkah[n])?.urutan ?? -1, sesudah = langkah.find(l => l.urutan > sebelum)?.urutan;
  return batalkan(db, () => tambah(db.langkah, { ...isi, projekId, urutan: sesudah === undefined ? sebelum + 1 : (sebelum + sesudah) / 2, selesaiPada: null }));
}

export const ubahLangkah = (db: DbTodu, id: string, isi: Partial<IsiLangkah & { selesaiPada: number | null }>) => batalkan(db, () => ubah(db.langkah, id, isi));
export const hapusLangkah = (db: DbTodu, id: string) => batalkan(db, () => ubah(db.langkah, id, { dihapus: Date.now() }));

/** Langkah asalnya diganti pecahannya, di tempat dan tahap yang sama. */
export function pecahLangkah(db: DbTodu, semua: Langkah[], asal: Langkah, baru: Omit<IsiLangkah, 'tahap'>[]) {
  const sesudah = urutan(semua.filter(l => l.projekId === asal.projekId)).find(l => l.urutan > asal.urutan)?.urutan ?? asal.urutan + 1;
  return batalkan(db, async () => {
    await ubah(db.langkah, asal.id, { dihapus: Date.now() });
    for (const [n, l] of baru.entries()) await tambah(db.langkah, { ...l, tahap: asal.tahap, projekId: asal.projekId, urutan: asal.urutan + ((sesudah - asal.urutan) * n) / baru.length, selesaiPada: null });
  });
}

export const tandaiSelesai = (db: DbTodu, langkah: Langkah[], selesaiPada: number) => batalkan(db, async () => {
  for (const l of langkah) if (!l.selesaiPada) await ubah(db.langkah, l.id, { selesaiPada });
});

export const hapusProjek = (db: DbTodu, projekId: string, langkah: Langkah[]) => batalkan(db, async () => {
  const dihapus = Date.now();
  await ubah(db.projek, projekId, { dihapus });
  for (const l of langkah) if (l.projekId === projekId) await ubah(db.langkah, l.id, { dihapus });
});
