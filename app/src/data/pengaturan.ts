import { idKesibukan, type Kesibukan } from '../aturan/kelas';
import type { JenisNotifikasi } from '../aturan/pengingat';
import type { Jam, Tanggal } from '../aturan/waktu';
import { TABEL, tambah, taruh, ubah, type DbTodu, type HariLibur } from './db';
import { diHp, hp } from './hp';
import { bisaBatal } from './jadwal';

// Tiap bagian punya baris sendiri, supaya mengganti suasana di HP tidak menimpa semester yang diubah di laptop.

export const simpanSemester = (db: DbTodu, isi: { mulai?: Tanggal; akhir?: Tanggal }) => bisaBatal(db, [db.pengaturan], () => taruh(db.pengaturan, 'semester', isi));
export const simpanSpada = (db: DbTodu, spada: string) => bisaBatal(db, [db.pengaturan], () => taruh(db.pengaturan, 'spada', { spada }));

/** akhir: 4 karakter terakhir key yang tersimpan di server, atau kosong kalau sudah dihapus. */
export const catatKunci = (db: DbTodu, akhir: string) => taruh(db.pengaturan, 'ai', { kunciAi: akhir });

export const simpanJamNotifikasi = (db: DbTodu, isi: { pagi?: Jam; malam?: Jam }) => bisaBatal(db, [db.pengaturan], () => taruh(db.pengaturan, 'notifikasi', isi));

/** Yang disimpan jenis yang mati, jadi jenis baru di versi berikutnya langsung nyala. */
export const nyalakanNotifikasi = (db: DbTodu, jenis: JenisNotifikasi, nyala: boolean) => db.transaction('rw', db.pengaturan, async () => {
  const lama = await db.pengaturan.get('notifikasi'), mati = ((!lama?.dihapus && lama?.mati) || []).filter(j => j !== jenis);
  await taruh(db.pengaturan, 'notifikasi', { mati: nyala ? mati : [...mati, jenis] });
});

/** langkah: langkah panduan terakhir yang sudah dilewati. */
export const catatPanduan = (db: DbTodu, isi: { langkah?: number; selesai?: boolean }) => taruh(db.pengaturan, 'panduan', isi);

export type IsiLibur = Pick<HariLibur, 'jenis' | 'nama' | 'dari' | 'sampai'>;
export const simpanLibur = (db: DbTodu, isi: IsiLibur, id?: string) => bisaBatal(db, [db.libur], () => (id ? ubah(db.libur, id, isi) : tambah(db.libur, isi)));
export const hapusLibur = (db: DbTodu, id: string) => bisaBatal(db, [db.libur], () => ubah(db.libur, id, { dihapus: Date.now() }));

/** Kesibukan untuk satu hari tiap minggu. nilai null berarti kembali ikut tebakan app. */
export const simpanKesibukanHari = (db: DbTodu, hari: number, nilai: Kesibukan | null) => bisaBatal(db, [db.kesibukan], async () => {
  const id = idKesibukan(hari);
  if (nilai) await taruh(db.kesibukan, id, { nilai });
  else if (await db.kesibukan.get(id)) await ubah(db.kesibukan, id, { dihapus: Date.now() });
});

/** Semua data yang belum dihapus, sebagai satu berkas JSON. */
export async function isiCadangan(db: DbTodu, dibuat: Date) {
  const data: Record<string, unknown[]> = {};
  for (const t of TABEL) data[t] = (await db.table(t).toArray()).filter(b => !b.dihapus).map(({ kirim: _, dihapus: __, ...b }) => b);
  return JSON.stringify({ app: 'Todu', versi: 1, dibuat: dibuat.toISOString(), data }, null, 2);
}

/** Di HP, berkasnya ditaruh di folder Unduhan lewat Android, karena tampilan web di dalam app tidak bisa mengunduh. */
export async function unduh(nama: string, isi: string) {
  if (diHp) return hp.simpanBerkas({ nama, isi });
  const url = URL.createObjectURL(new Blob([isi], { type: 'application/json' })), a = document.createElement('a');
  a.href = url;
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export type HasilCoba = 'bisa' | 'gagal' | 'offline';

/** Mencoba membuka alamatnya. Isinya tidak dibaca, cukup tahu servernya menjawab. */
export async function cobaAlamat(url: string): Promise<HasilCoba> {
  if (!navigator.onLine) return 'offline';
  try {
    await fetch(url, { mode: 'no-cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) });
    return 'bisa';
  } catch { return navigator.onLine ? 'gagal' : 'offline'; }
}
