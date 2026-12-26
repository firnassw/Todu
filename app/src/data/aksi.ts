import { bacaTugas } from '../aturan/bacaTugas';
import { idKemunculan } from '../aturan/tugas';
import { bacaSemua, ubah, type DbTodu } from './db';
import { hp, type AksiHp } from './hp';
import { tambahTugas, ubahItem } from './tugas';

/** baru: tugas yang ditulis dari widget. Yang lain ditandai selesai. */
export type Diterapkan = { nama: string; baru?: true; batal: () => Promise<unknown> };

/** Menerapkan yang ditekan di notifikasi dan yang ditekan atau ditulis di widget. Yang sudah pernah diterapkan dilewati, jadi aman dijalankan dua kali. */
export async function terapkanAksi(db: DbTodu, aksi: AksiHp[]): Promise<Diterapkan[]> {
  const hasil: Diterapkan[] = [];
  for (const a of aksi) {
    if ('tulis' in a) {
      const { id, teks } = a.tulis;
      if (await db.tugas.get(id)) continue;
      // "Besok" dihitung dari saat ditulis, bukan dari saat diterapkan.
      const b = bacaTugas(teks, await bacaSemua(db), new Date(a.waktu));
      await tambahTugas(db, { ...b, catatan: '', link: '' }, false, id);
      hasil.push({ nama: b.nama, baru: true, batal: () => ubah(db.tugas, id, { dihapus: Date.now() }) });
      continue;
    }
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
