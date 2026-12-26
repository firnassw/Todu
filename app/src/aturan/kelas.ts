import type { AturanKesibukan, HariLibur, Jadwal, Matkul, Pertemuan } from '../data/db';
import { keDate, keTanggal, tambahHari, type Jam, type Tanggal } from './waktu';

export type Kesibukan = 'libur' | 'longgar' | 'sedang' | 'padat';
export const NAMA_KESIBUKAN: Record<Kesibukan, string> = { longgar: 'Longgar', sedang: 'Sedang', padat: 'Padat', libur: 'Libur' };
export const POIN: Record<Kesibukan, number> = { longgar: 3, sedang: 2, padat: 1, libur: 0 };

/** Batas semester, libur, dan minggu ujian. */
export type Kalender = { mulai: Tanggal | null; akhir: Tanggal | null; libur: HariLibur[] };
export type DataJadwal = { matkul: Matkul[]; jadwal: Jadwal[]; pertemuan: Pertemuan[]; kesibukan: AturanKesibukan[]; kalender?: Kalender };
/** Satu kelas di satu tanggal, sudah termasuk perubahan khusus minggu itu. */
export type Kelas = { jadwal: Jadwal; matkul: Matkul; mulai: Jam; selesai: Jam; ruang: string; libur: boolean; bentrok: string[] };

export const menitDari = (j: Jam) => { const [h, m] = j.split('.').map(Number); return h * 60 + m; };
export const jamDari = (menit: number): Jam => `${String(Math.floor(menit / 60)).padStart(2, '0')}.${String(menit % 60).padStart(2, '0')}`;
export const bertabrakan = (a: { mulai: Jam; selesai: Jam }, b: { mulai: Jam; selesai: Jam }) => a.mulai < b.selesai && b.mulai < a.selesai;

/** Perubahan khusus satu tanggal. Id-nya tetap, jadi dua perangkat mengubah baris yang sama. */
export const idPertemuan = (jadwalId: string, tanggal: Tanggal) => `${jadwalId}_${tanggal}`;
export const idKesibukan = (berlaku: number | Tanggal) => (typeof berlaku === 'number' ? `hari-${berlaku}` : berlaku);

export type Tutup = { jenis: 'libur' | 'ujian' | 'semester'; nama: string };

/** Alasan tidak ada kelas di tanggal itu: di luar semester, libur, atau minggu ujian. */
export function hariTutup({ kalender: k }: Pick<DataJadwal, 'kalender'>, t: Tanggal): Tutup | null {
  if (!k) return null;
  if (k.mulai && t < k.mulai) return { jenis: 'semester', nama: 'Semester belum mulai' };
  if (k.akhir && t > k.akhir) return { jenis: 'semester', nama: 'Semester sudah selesai' };
  const kena = k.libur.filter(l => l.dari <= t && t <= l.sampai), l = kena.find(l => l.jenis === 'libur') ?? kena[0];
  return l ? { jenis: l.jenis, nama: l.nama || (l.jenis === 'ujian' ? 'Minggu ujian' : 'Libur') } : null;
}

export function kelasTanggal(data: DataJadwal, tanggal: Tanggal): Kelas[] {
  const hari = keDate(tanggal).getDay(), hariItu = data.jadwal.filter(j => j.hari === hari && data.matkul.some(m => m.id === j.matkulId));
  if (!hariItu.length) return [];
  const khusus = new Map(data.pertemuan.map(p => [p.id, p])), tutup = !!hariTutup(data, tanggal);
  const kelas = hariItu.map((jadwal): Kelas => {
    const p = khusus.get(idPertemuan(jadwal.id, tanggal));
    return { jadwal, matkul: data.matkul.find(m => m.id === jadwal.matkulId)!, mulai: p?.mulai ?? jadwal.mulai, selesai: p?.selesai ?? jadwal.selesai, ruang: p?.ruang ?? jadwal.ruang, libur: tutup || !!p?.libur, bentrok: [] };
  }).sort((a, b) => a.mulai.localeCompare(b.mulai) || a.selesai.localeCompare(b.selesai));
  for (const a of kelas) if (!a.libur) a.bentrok = kelas.filter(b => b !== a && !b.libur && bertabrakan(a, b)).map(b => b.matkul.singkatan);
  return kelas;
}

/** Kelas pertama matkul itu di satu tanggal, kalau tidak diliburkan. */
export const kelasMatkul = (data: DataJadwal, matkulId: string, tanggal: Tanggal) => kelasTanggal(data, tanggal).find(k => k.matkul.id === matkulId && !k.libur);

/** Kelas terdekat yang belum mulai. Dicari sampai 8 minggu ke depan. */
export function kelasBerikutnya(data: DataJadwal, matkulId: string, sekarang: Date): { tanggal: Tanggal; jam: Jam } | null {
  for (let n = 0; n < 56; n++) {
    const tanggal = tambahHari(keTanggal(sekarang), n), kelas = kelasTanggal(data, tanggal).find(k => k.matkul.id === matkulId && !k.libur && keDate(tanggal, k.mulai) > sekarang);
    if (kelas) return { tanggal, jam: kelas.mulai };
  }
  return null;
}

export const menitKuliah = (kelas: Kelas[]) => kelas.filter(k => !k.libur).reduce((n, k) => n + menitDari(k.selesai) - menitDari(k.mulai), 0);

/** Sampai 2 jam kuliah Longgar, sampai 4 jam Sedang, lebih dari itu Padat. */
export const tebakKesibukan = (menit: number): Kesibukan => (menit <= 120 ? 'longgar' : menit <= 240 ? 'sedang' : 'padat');

const pilihanKesibukan = (data: DataJadwal, berlaku: number | Tanggal) => data.kesibukan.find(k => k.id === idKesibukan(berlaku))?.nilai;

/** Tebakan dari jam kuliah di satu hari biasa. Tanpa jadwal, app belum tahu hari mana yang sibuk, jadi dianggap longgar. */
export const tebakanHari = (data: DataJadwal, hari: number): Kesibukan =>
  hari === 0 ? 'libur' : tebakKesibukan(data.jadwal.filter(j => j.hari === hari).reduce((n, j) => n + menitDari(j.selesai) - menitDari(j.mulai), 0));

/** Kesibukan satu hari tiap minggu, tanpa melihat tanggalnya. */
export const kesibukanHari = (data: DataJadwal, hari: number): Kesibukan => pilihanKesibukan(data, hari) ?? tebakanHari(data, hari);

/** Pilihan pengguna untuk tanggal itu paling menang, lalu libur dan ujian, lalu pilihan mingguannya, lalu tebakan app. */
export function kesibukanTanggal(data: DataJadwal, tanggal: Tanggal): Kesibukan {
  const hari = keDate(tanggal).getDay(), pilihan = pilihanKesibukan(data, tanggal), tutup = hariTutup(data, tanggal);
  if (pilihan) return pilihan;
  if (tutup && tutup.jenis !== 'semester') return 'libur';
  return pilihanKesibukan(data, hari) ?? (hari === 0 || !data.jadwal.length ? 'libur' : tebakKesibukan(menitKuliah(kelasTanggal(data, tanggal))));
}

export type GelembungKelas = { id: string; mulai: Jam; matkul: string; ruang: string; pretest: boolean; lewat: boolean };

/** Kelas hari ini urut jam, tanpa yang diliburkan. Kalau semuanya sudah lewat, daftarnya kosong. */
export function kelasHariIni(data: DataJadwal, tanggal: Tanggal, sekarang: Date): GelembungKelas[] {
  const kelas = kelasTanggal(data, tanggal).filter(k => !k.libur).map(k => ({
    id: k.jadwal.id, mulai: k.mulai, matkul: k.matkul.singkatan, ruang: singkatRuang(k.ruang), pretest: k.matkul.pretest, lewat: keDate(tanggal, k.selesai) <= sekarang,
  }));
  return kelas.every(k => k.lewat) ? [] : kelas;
}

/** "Laboratorium Komputer" jadi "Lab Komputer", supaya muat satu baris di gelembung. */
export const singkatRuang = (ruang: string) => ruang.replace(/laboratorium/i, 'Lab');

/** Senin di minggu itu. Hari Minggu dianggap milik minggu depannya, karena kuliahnya mulai besok. */
export function awalMinggu(tanggal: Tanggal): Tanggal {
  const hari = keDate(tanggal).getDay();
  return tambahHari(tanggal, hari === 0 ? 1 : 1 - hari);
}

/** "3 jam 45 menit" */
export function lama(menit: number) {
  const [j, m] = [Math.floor(menit / 60), menit % 60];
  return [j && `${j} jam`, m && `${m} menit`].filter(Boolean).join(' ') || '0 menit';
}
