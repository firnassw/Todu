import { idKemunculan, type Item, type Terbuka } from '../aturan/tugas';
import { keDate, type Jam, type Tanggal } from '../aturan/waktu';
import { tambah, ubah, type DbTodu, type Kemunculan, type Tugas } from './db';

export type IsiTugas = { nama: string; matkulId: string | null; tanggal: Tanggal | null; jam: Jam | null; ulangi: boolean; catatan: string; link: string };

export const tambahTugas = (db: DbTodu, isi: IsiTugas, sudahDitanya = false, id?: string) => tambah(db.tugas, { ...isi, selesaiPada: null, sudahDitanya }, id);

type Perubahan = Partial<Pick<Kemunculan, 'selesaiPada' | 'sudahDitanya' | 'pindah' | 'dilewati'>>;

/** Mengubah satu baris di Hari ini. Untuk tugas mingguan, hanya minggu itu yang berubah: "dilewati" berarti dihapus, "pindah" berarti ganti deadline. */
export async function ubahItem(db: DbTodu, i: Pick<Item, 'id' | 'jenis' | 'tugasId' | 'kemunculan'>, isi: Perubahan) {
  if (i.jenis === 'langkah') return ubah(db.langkah, i.id, { selesaiPada: isi.selesaiPada });
  if (!i.kemunculan) {
    const { pindah, dilewati, ...lain } = isi;
    return ubah(db.tugas, i.tugasId, { ...lain, ...(pindah !== undefined && { tanggal: pindah }), ...(dilewati !== undefined && { dihapus: dilewati ? Date.now() : null }) });
  }
  const id = idKemunculan(i.tugasId, i.kemunculan);
  if (await db.kemunculan.get(id)) return ubah(db.kemunculan, id, { ...isi, dihapus: null });
  await tambah(db.kemunculan, { tugasId: i.tugasId, tanggal: i.kemunculan, selesaiPada: null, dilewati: false, pindah: null, sudahDitanya: false, ...isi }, id);
}

/**
 * Menyimpan isian Ubah tugas. dibuka: minggu yang sedang diubah, untuk tugas mingguan.
 * Kalau harinya diganti atau tidak diulang lagi, minggu lama yang telat jadi tugas biasa supaya tidak hilang.
 */
export async function simpanUbahan(db: DbTodu, lama: Tugas, isi: IsiTugas, terbuka: Terbuka[], dibuka: Terbuka | undefined, sekarang: Date) {
  const geser = !!lama.ulangi && (!isi.ulangi || isi.tanggal !== dibuka?.jadi);
  if (geser) for (const k of terbuka) {
    if (k === dibuka || keDate(k.jadi, lama.jam ?? '23.59') >= sekarang) continue;
    await tambahTugas(db, { nama: lama.nama, matkulId: lama.matkulId, tanggal: k.jadi, jam: lama.jam, ulangi: false, catatan: lama.catatan ?? '', link: lama.link ?? '' }, k.sudahDitanya);
  }
  const tanggal = lama.ulangi && !geser ? lama.tanggal : isi.tanggal;
  let { selesaiPada } = lama;
  if (!lama.ulangi && isi.ulangi && selesaiPada && tanggal) {
    // Yang sudah selesai hanya minggu pertamanya, minggu berikutnya tetap muncul.
    await tambah(db.kemunculan, { tugasId: lama.id, tanggal, selesaiPada, dilewati: false, pindah: null, sudahDitanya: false }, idKemunculan(lama.id, tanggal));
    selesaiPada = null;
  }
  await ubah(db.tugas, lama.id, { ...isi, tanggal, selesaiPada, sudahDitanya: tanggal === lama.tanggal && lama.sudahDitanya });
}
