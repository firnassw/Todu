import type { HariLibur } from '../data/db';
import type { Kalender } from './kelas';
import { BULAN, HARI, keDate, rentangTanggal, selisihHari, tambahHari, type Tanggal } from './waktu';

/** "Ganjil 2026/2027". Semester yang mulai Juli sampai Desember ganjil, selain itu genap. */
export function namaSemester(mulai: Tanggal) {
  const d = keDate(mulai), ganjil = d.getMonth() >= 6, tahun = d.getFullYear() - (ganjil ? 0 : 1);
  return `${ganjil ? 'Ganjil' : 'Genap'} ${tahun}/${tahun + 1}`;
}

/** Minggu ke berapa di semester itu, dihitung per Senin. Null kalau tanggal mulainya belum diisi atau belum sampai. */
export function mingguKe(mulai: Tanggal | null, t: Tanggal) {
  if (!mulai) return null;
  const senin = tambahHari(mulai, -((keDate(mulai).getDay() + 6) % 7)), n = Math.floor(selisihHari(senin, t) / 7) + 1;
  return n > 0 ? n : null;
}

/** Keterangan satu minggu di Kuliah: "Minggu ujian", "Minggu ke-19", atau kosong kalau semesternya belum diisi. */
export function artiMinggu(k: Kalender | undefined, senin: Tanggal) {
  if (!k?.mulai || !k.akhir) return '';
  const sabtu = tambahHari(senin, 5);
  if (sabtu < k.mulai || senin > k.akhir) return 'Di luar semester';
  if (k.libur.some(l => l.jenis === 'ujian' && l.dari <= sabtu && l.sampai >= senin)) return 'Minggu ujian';
  return `Minggu ke-${mingguKe(k.mulai, sabtu)}`;
}

/** "Natal, Jum 25 Desember" untuk libur, "19-24 Oktober" untuk minggu ujian. */
export function teksLibur(l: Pick<HariLibur, 'jenis' | 'nama' | 'dari' | 'sampai'>) {
  const d = keDate(l.dari), kapan = l.dari === l.sampai ? `${HARI[d.getDay()].slice(0, 3)} ${d.getDate()} ${BULAN[d.getMonth()]}` : rentangTanggal(l.dari, l.sampai);
  return l.nama ? `${l.nama}, ${kapan}` : kapan;
}

export const urutLibur = (libur: HariLibur[]) => [...libur].sort((a, b) => a.dari.localeCompare(b.dari) || a.nama.localeCompare(b.nama));
