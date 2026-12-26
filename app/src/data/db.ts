import Dexie, { type Table } from 'dexie';
import type { Kesibukan } from '../aturan/kelas';
import { NOTIFIKASI_AWAL, type AturNotifikasi, type Uji } from '../aturan/pengingat';
import type { Jam, Suasana, Tanggal } from '../aturan/waktu';

/**
 * Ada di semua tabel, disiapkan untuk sinkron:
 * - diubah: waktu perubahan terakhir. Kalau dua perangkat mengubah item yang sama, yang terbaru dipakai.
 * - dihapus: baris tidak langsung dibuang, supaya bisa dibatalkan dan perangkat lain ikut tahu.
 * - kirim: 1 berarti belum terkirim ke server.
 */
export type Baris = { id: string; diubah: number; dihapus: number | null; kirim: 0 | 1 };

/** ingatkan: pengingat absen, dalam menit setelah kelas mulai. */
export type Matkul = Baris & { nama: string; singkatan: string; pretest: boolean; ingatkan: number };
/** hari: 0 Minggu sampai 6 Sabtu, sama dengan Date.getDay(). */
export type Jadwal = Baris & { matkulId: string; hari: number; mulai: Jam; selesai: Jam; ruang: string };
/** Perubahan satu kelas di satu tanggal saja. null berarti sama seperti biasanya. */
export type Pertemuan = Baris & { mulai: Jam | null; selesai: Jam | null; ruang: string | null; libur: boolean };
/** Kesibukan pilihan pengguna, untuk satu hari tiap minggu atau satu tanggal. */
export type AturanKesibukan = Baris & { nilai: Kesibukan };
/** mulai: tanggal langkah pertamanya saat dibuat. anggota: teman sekelompok, tanpa diri sendiri. */
export type Projek = Baris & { nama: string; deadline: Tanggal; mulai?: Tanggal | null; anggota?: string[] };
/** ukuran: poin yang dibutuhkan, 1 kecil sampai 3 besar. anggota null berarti milik sendiri. */
export type Langkah = Baris & { projekId: string; urutan: number; tahap: string; nama: string; ukuran: 1 | 2 | 3; tanggal: Tanggal | null; anggota: string | null; selesaiPada: number | null };
/** Yang boleh kosong belum ada di tugas dari versi awal app. Tugas mingguan (ulangi) diulang tiap 7 hari mulai dari tanggalnya. */
export type Tugas = Baris & { nama: string; matkulId: string | null; tanggal: Tanggal | null; jam: Jam | null; selesaiPada: number | null; sudahDitanya: boolean; ulangi?: boolean; catatan?: string; link?: string };
/** Keadaan satu minggu dari tugas mingguan. Hanya ada kalau minggu itu diselesaikan, dilewati, atau diganti deadline-nya. */
export type Kemunculan = Baris & { tugasId: string; tanggal: Tanggal; selesaiPada: number | null; dilewati: boolean; pindah: Tanggal | null; sudahDitanya: boolean };
/** Hari tanpa kelas. Libur satu tanggal, minggu ujian satu rentang. */
export type HariLibur = Baris & { jenis: 'libur' | 'ujian'; nama: string; dari: Tanggal; sampai: Tanggal };
/** Satu baris untuk tiap bagian: "utama" berisi suasana, lalu "semester", "spada", "panduan", "notifikasi", "uji" (uji notifikasi), dan "ai". kunciAi: 4 karakter terakhir API key, key-nya sendiri hanya ada di server. */
export type Pengaturan = Baris & Partial<AturNotifikasi> & { suasana?: Suasana; mulai?: Tanggal; akhir?: Tanggal; spada?: string; langkah?: number; selesai?: boolean; uji?: Uji; kunciAi?: string };

/** Catatan sinkron di perangkat ini, tidak ikut dikirim. */
export type CatatanSinkron = { id: 'utama'; sampai: string | null; jenis: string };

/** Jenis data yang ikut sinkron. */
export const TABEL = ['matkul', 'jadwal', 'pertemuan', 'kesibukan', 'projek', 'langkah', 'tugas', 'kemunculan', 'libur', 'pengaturan'] as const;

export class DbTodu extends Dexie {
  matkul!: Table<Matkul, string>;
  jadwal!: Table<Jadwal, string>;
  pertemuan!: Table<Pertemuan, string>;
  kesibukan!: Table<AturanKesibukan, string>;
  projek!: Table<Projek, string>;
  langkah!: Table<Langkah, string>;
  tugas!: Table<Tugas, string>;
  kemunculan!: Table<Kemunculan, string>;
  libur!: Table<HariLibur, string>;
  pengaturan!: Table<Pengaturan, string>;
  sinkron!: Table<CatatanSinkron, string>;

  /** Satu database untuk satu akun, jadi data tiap akun tidak pernah bercampur. */
  constructor(akunId: string) {
    super(`todu-${akunId}`);
    this.version(1).stores({ matkul: 'id, kirim', jadwal: 'id, kirim', projek: 'id, kirim', langkah: 'id, kirim', tugas: 'id, kirim', pengaturan: 'id, kirim' });
    this.version(2).stores({ sinkron: 'id' });
    this.version(3).stores({ pertemuan: 'id, kirim', kesibukan: 'id, kirim' });
    this.version(4).stores({ kemunculan: 'id, kirim' });
    this.version(5).stores({ libur: 'id, kirim' });
  }
}

// crypto.randomUUID tidak ada saat app dibuka dari HP lewat alamat http di jaringan rumah.
function idBaru() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

type Isi<T extends Baris> = Omit<T, keyof Baris>;

export const barisBaru = <T extends Baris>(isi: Isi<T>, id = idBaru()) => ({ ...isi, id, diubah: Date.now(), dihapus: null, kirim: 1 }) as unknown as T;

export async function tambah<T extends Baris>(tabel: Table<T, string>, isi: Isi<T>, id?: string) {
  const baris = barisBaru<T>(isi, id);
  await tabel.put(baris);
  return baris.id;
}

/**
 * Semua perubahan lewat sini, supaya selalu ikut tersinkron.
 * Waktunya selalu lebih baru dari versi yang sedang diubah, walaupun jam perangkat ini tertinggal.
 */
export async function ubah<T extends Baris>(tabel: Table<T, string>, id: string, isi: Partial<Isi<T>> & { dihapus?: number | null }) {
  const kena = await tabel.where('id').equals(id).modify(baris => { Object.assign(baris, isi, { diubah: Math.max(Date.now(), baris.diubah + 1), kirim: 1 }); });
  if (!kena) throw new Error(`Baris ${id} tidak ada di ${tabel.name}`);
}

/** Untuk baris yang id-nya sudah tentu: dibuat kalau belum ada. Yang pernah dihapus dimulai dari kosong, supaya isi lamanya tidak ikut hidup lagi. */
export async function taruh<T extends Baris>(tabel: Table<T, string>, id: string, isi: Isi<T>) {
  const lama = await tabel.get(id);
  if (lama && !lama.dihapus) return ubah(tabel, id, isi as Partial<Isi<T>>);
  await tabel.put({ ...barisBaru<T>(isi, id), diubah: Math.max(Date.now(), (lama?.diubah ?? 0) + 1) });
}

export async function bacaSemua(db: DbTodu) {
  const ada = <T extends Baris>(t: Table<T, string>) => t.filter(b => !b.dihapus).toArray();
  // Dibaca paling dulu. Kalau catatan ini sudah ada, data dari server pasti sudah lengkap saat dibaca di bawah.
  const catatan = await db.sinkron.get('utama');
  const [matkul, jadwal, pertemuan, kesibukan, projek, langkah, tugas, kemunculan, libur, pengaturan] = await Promise.all([ada(db.matkul), ada(db.jadwal), ada(db.pertemuan), ada(db.kesibukan), ada(db.projek), ada(db.langkah), ada(db.tugas), ada(db.kemunculan), ada(db.libur), ada(db.pengaturan)]);
  const atur = (id: string) => pengaturan.find(p => p.id === id), semester = atur('semester'), panduan = atur('panduan'), notif = atur('notifikasi');
  return {
    matkul, jadwal, pertemuan, kesibukan, projek, langkah, tugas, kemunculan,
    suasana: atur('utama')?.suasana ?? ('otomatis' as Suasana), spada: atur('spada')?.spada ?? '', kunciAi: atur('ai')?.kunciAi ?? '',
    kalender: { mulai: semester?.mulai ?? null, akhir: semester?.akhir ?? null, libur }, akhirSemester: semester?.akhir ?? null,
    panduan: panduan ? { langkah: panduan.langkah ?? 0, selesai: !!panduan.selesai } : null, uji: atur('uji')?.uji ?? null,
    notifikasi: { pagi: notif?.pagi ?? NOTIFIKASI_AWAL.pagi, malam: notif?.malam ?? NOTIFIKASI_AWAL.malam, mati: notif?.mati ?? [] } as AturNotifikasi, pernahSinkron: !!catatan,
  };
}

export type SemuaData = Awaited<ReturnType<typeof bacaSemua>>;

export const simpanSuasana = (db: DbTodu, suasana: Suasana) => taruh(db.pengaturan, 'utama', { suasana });
