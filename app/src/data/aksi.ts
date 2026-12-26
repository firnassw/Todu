import { idKemunculan } from '../aturan/tugas';
import type { DbTodu } from './db';
import { hp, type AksiHp } from './hp';
import { ubahItem } from './tugas';

export type Diterapkan = { nama: string; batal: () => Promise<unknown> };

/** Menandai selesai tugas dan langkah yang ditekan di notifikasi atau widget. Yang sudah selesai atau dihapus dilewati, jadi aman dijalankan dua kali. */
export async function terapkanAksi(db: DbTodu, aksi: AksiHp[]): Promise<Diterapkan[]> {
  const hasil: Diterapkan[] = [];
  for (const a of aksi) {
    if (a.langkahId) {
      const langkah = await db.langkah.get(a.langkahId), item = { id: a.langkahId, jenis: 'langkah' as const, tugasId: '', kemunculan: null };
      if (!langkah || langkah.dihapus || langkah.selesaiPada) continue;
      await ubahItem(db, item, { selesaiPada: a.waktu });
      hasil.push({ nama: langkah.nama, batal: () => ubahItem(db, item, { selesaiPada: null }) });
      continue;
    }
    const tugas = await db.tugas.get(a.tugasId), minggu = a.kemunculan ? await db.kemunculan.get(idKemunculan(a.tugasId, a.kemunculan)) : null;
    if (!tugas || tugas.dihapus || (a.kemunculan ? minggu && !minggu.dihapus && (minggu.selesaiPada || minggu.dilewati) : tugas.selesaiPada)) continue;
    const item = { id: a.tugasId, jenis: 'tugas' as const, tugasId: a.tugasId, kemunculan: a.kemunculan };
    await ubahItem(db, item, { selesaiPada: a.waktu });
    hasil.push({ nama: tugas.nama, batal: () => ubahItem(db, item, { selesaiPada: null }) });
  }
  return hasil;
}

/** Mengambil tombol yang ditekan sejak terakhir dicek. Catatannya di HP baru dihapus setelah semuanya tersimpan. */
export async function ambilAksi(db: DbTodu): Promise<Diterapkan[]> {
  const { aksi } = await hp.catatan();
  if (!aksi.length) return [];
  const hasil = await terapkanAksi(db, aksi);
  await hp.aksiBeres({ sampai: Math.max(...aksi.map(a => a.waktu)) });
  return hasil;
}
