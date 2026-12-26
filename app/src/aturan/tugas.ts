import type { Kemunculan, Langkah, Matkul, Projek, Tugas } from '../data/db';
import { HARI, keDate, keTanggal, selisihHari, tambahHari, tanggalPendek, type Jam, type Tanggal } from './waktu';

/** Satu baris di Hari ini: tugas biasa atau langkah projek. */
export type Item = {
  id: string;
  jenis: 'tugas' | 'langkah';
  /** Baris di tabel tugas. Untuk tugas mingguan, satu tugas bisa punya beberapa item. */
  tugasId: string;
  /** Tanggal asli minggu itu, hanya untuk tugas mingguan. */
  kemunculan: Tanggal | null;
  matkulId: string | null;
  /** Hanya untuk langkah projek. */
  projekId: string | null;
  nama: string;
  asal: string;
  tanggal: Tanggal | null;
  jam: Jam | null;
  selesaiPada: number | null;
  sudahDitanya: boolean;
};

/** Tugas dibuka di Ubah tugas, langkah projek di Detail projeknya. */
export const alamatTugas = (i: Pick<Item, 'jenis' | 'tugasId' | 'kemunculan' | 'projekId'>) => (i.jenis === 'tugas' ? `#/hari-ini/tugas/${i.tugasId}${i.kemunculan ? `/${i.kemunculan}` : ''}` : `#/projek/${i.projekId}`);

export const KELOMPOK = ['telat', 'hariIni', 'tujuhHari', 'nanti', 'tanpa'] as const;
export type Kelompok = (typeof KELOMPOK)[number];

/** Jam yang kosong dianggap 23.59. */
const batas = (i: Pick<Item, 'tanggal' | 'jam'>) => (i.tanggal ? keDate(i.tanggal, i.jam ?? '23.59').getTime() : Infinity);

const urut = (a: Item, b: Item) => {
  const [x, y] = [batas(a), batas(b)];
  if (x !== y) return x < y ? -1 : 1;
  return Number(!a.jam) - Number(!b.jam) || a.nama.localeCompare(b.nama, 'id');
};

export function kelompokDari(i: Pick<Item, 'tanggal' | 'jam'>, sekarang: Date): Kelompok {
  if (!i.tanggal) return 'tanpa';
  if (batas(i) < sekarang.getTime()) return 'telat';
  const hari = selisihHari(keTanggal(sekarang), i.tanggal);
  return hari === 0 ? 'hariIni' : hari <= 7 ? 'tujuhHari' : 'nanti';
}

/** Tugas yang telat lebih dari 7 hari ditanyakan sekali: kerjakan, ganti deadline, atau hapus. */
export const perluDitanya = (i: Item, sekarang: Date) =>
  i.jenis === 'tugas' && !i.sudahDitanya && !!i.tanggal && selisihHari(i.tanggal, keTanggal(sekarang)) > 7;

export type SisaWaktu = { utama: string; kedua: string };

export function sisaWaktu(i: Item, sekarang: Date): SisaWaktu {
  if (!i.tanggal) return { utama: '', kedua: '' };
  const hari = selisihHari(keTanggal(sekarang), i.tanggal);
  const menit = Math.floor(Math.abs(batas(i) - sekarang.getTime()) / 6e4);
  const pendek = menit >= 60 ? `${Math.floor(menit / 60)} jam` : `${Math.max(1, menit)} menit`;
  const hariTanggal = tanggalPendek(keDate(i.tanggal));

  if (batas(i) < sekarang.getTime()) return { utama: `Telat ${hari < 0 ? `${-hari} hari` : pendek}`, kedua: hariTanggal };
  if (hari === 0) return i.jam ? { utama: `${pendek} lagi`, kedua: i.jam } : { utama: 'Hari ini', kedua: '' };
  const kedua = !i.jam ? hariTanggal : hari <= 7 ? `${HARI[keDate(i.tanggal).getDay()].slice(0, 3)}, ${i.jam}` : `${hariTanggal}, ${i.jam}`;
  return { utama: hari === 1 ? 'Besok' : `${hari} hari lagi`, kedua };
}

/**
 * Dari tiap projek hanya langkah berikutnya milik sendiri yang tampil,
 * ditambah langkah sendiri yang jatuh tempo hari ini, telat, atau baru selesai hari ini.
 */
export function langkahTampil(langkah: Langkah[], sekarang: Date): Langkah[] {
  const hariIni = keTanggal(sekarang);
  const berikutnya = new Map<string, Langkah>();
  const milikku = langkah.filter(l => !l.anggota).sort((a, b) => a.urutan - b.urutan);
  for (const l of milikku) if (!l.selesaiPada && !berikutnya.has(l.projekId)) berikutnya.set(l.projekId, l);
  return milikku.filter(l => l.selesaiPada || berikutnya.get(l.projekId) === l || (l.tanggal && l.tanggal <= hariIni));
}

/** Id-nya tetap, jadi dua perangkat yang mencentang minggu yang sama mengubah baris yang sama. */
export const idKemunculan = (tugasId: string, tanggal: Tanggal) => `${tugasId}_${tanggal}`;

export type Terbuka = { tanggal: Tanggal; /** Deadline-nya, kalau minggu itu diganti sendiri. */ jadi: Tanggal; sudahDitanya: boolean };

/** Minggu yang belum selesai dari satu tugas mingguan: semua yang sudah lewat, ditambah satu yang terdekat. */
export function kemunculanTerbuka(t: Tugas, kemunculan: Kemunculan[], sekarang: Date, akhirSemester: Tanggal | null): Terbuka[] {
  const catatan = new Map(kemunculan.filter(k => k.tugasId === t.id).map(k => [k.tanggal, k])), hasil: Terbuka[] = [];
  for (let d = t.tanggal!; !akhirSemester || d <= akhirSemester; d = tambahHari(d, 7)) {
    const k = catatan.get(d);
    if (k?.selesaiPada || k?.dilewati) continue;
    hasil.push({ tanggal: d, jadi: k?.pindah ?? d, sudahDitanya: !!k?.sudahDitanya });
    if (keDate(d, t.jam ?? '23.59') >= sekarang) break;
  }
  return hasil;
}

type DataItem = { tugas: Tugas[]; kemunculan: Kemunculan[]; matkul: Matkul[]; projek: Projek[]; langkah: Langkah[]; akhirSemester: Tanggal | null };

export function susunItem(data: DataItem, sekarang: Date): Item[] {
  const matkul = new Map(data.matkul.map(m => [m.id, m.singkatan]));
  const projek = new Map(data.projek.map(p => [p.id, p.nama]));
  const dari = (t: Tugas, lain: Partial<Item> = {}): Item => ({
    id: t.id, jenis: 'tugas', tugasId: t.id, kemunculan: null, matkulId: t.matkulId, projekId: null, nama: t.nama, asal: `${matkul.get(t.matkulId ?? '') ?? 'Tanpa matkul'}${t.ulangi ? ', tiap minggu' : ''}`,
    tanggal: t.tanggal, jam: t.jam, selesaiPada: t.selesaiPada, sudahDitanya: t.sudahDitanya, ...lain,
  });
  const tugas = new Map(data.tugas.map(t => [t.id, t]));
  return [
    ...data.tugas.flatMap(t => (t.ulangi && t.tanggal
      ? kemunculanTerbuka(t, data.kemunculan, sekarang, data.akhirSemester).map(k => dari(t, { id: idKemunculan(t.id, k.tanggal), kemunculan: k.tanggal, tanggal: k.jadi, sudahDitanya: k.sudahDitanya }))
      : [dari(t)])),
    ...data.kemunculan.filter(k => k.selesaiPada && tugas.has(k.tugasId)).map(k => dari(tugas.get(k.tugasId)!, { id: k.id, kemunculan: k.tanggal, tanggal: k.pindah ?? k.tanggal, selesaiPada: k.selesaiPada })),
    ...langkahTampil(data.langkah.filter(l => projek.has(l.projekId)), sekarang).map((l): Item => ({
      id: l.id, jenis: 'langkah', tugasId: '', kemunculan: null, matkulId: null, projekId: l.projekId, nama: l.nama, asal: projek.get(l.projekId)!,
      tanggal: l.tanggal, jam: null, selesaiPada: l.selesaiPada, sudahDitanya: true,
    })),
  ];
}

/** Alamat lengkap untuk disimpan, '' kalau dikosongkan, atau null kalau bukan link. */
export function rapikanLink(teks: string): string | null {
  const isi = teks.trim();
  if (!isi) return '';
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(isi) && !/^[^/]+:\d/.test(isi) ? isi : `https://${isi}`);
    // Alamat yang menyimpan nama pengguna atau kata sandi ditolak, supaya tidak ikut tersimpan.
    return /^https?:$/.test(u.protocol) && !u.username && !u.password && u.hostname.includes('.') && !/\s/.test(isi) ? u.href : null;
  } catch { return null; }
}

export type IsiHariIni = {
  /** Tugas paling mendesak yang telat atau jatuh hari ini. */
  dulu: Item | null;
  /** Sisanya per kelompok, tanpa tugas yang sudah tampil di "Kerjakan dulu". */
  kelompok: Record<Kelompok, Item[]>;
  selesai: Item[];
  kosong: boolean;
};

export function susunHariIni(items: Item[], sekarang: Date): IsiHariIni {
  const hariIni = keTanggal(sekarang);
  const kelompok: IsiHariIni['kelompok'] = { telat: [], hariIni: [], tujuhHari: [], nanti: [], tanpa: [] };
  for (const i of items.filter(i => !i.selesaiPada).sort(urut)) kelompok[kelompokDari(i, sekarang)].push(i);

  const dulu = kelompok.telat.find(i => !perluDitanya(i, sekarang)) ?? kelompok.hariIni[0] ?? null;
  for (const k of ['telat', 'hariIni'] as const) kelompok[k] = kelompok[k].filter(i => i !== dulu);

  const selesai = items
    .filter(i => i.selesaiPada && keTanggal(new Date(i.selesaiPada)) === hariIni)
    .sort((a, b) => b.selesaiPada! - a.selesaiPada!);
  return { dulu, kelompok, selesai, kosong: items.length === 0 };
}
