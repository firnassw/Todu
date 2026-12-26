// Tanggal "2027-01-04" dan jam "23.59" disimpan apa adanya menurut jam setempat,
// jadi deadline tidak bergeser karena zona waktu.
export type Tanggal = string;
export type Jam = string;

export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const dua = (n: number) => String(n).padStart(2, '0');

export const keTanggal = (d: Date): Tanggal => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;

export function keDate(tanggal: Tanggal, jam: Jam = '00.00'): Date {
  // Dipakai ribuan kali saat menghitung kapasitas, jadi dibaca langsung dari posisinya.
  return new Date(+tanggal.slice(0, 4), +tanggal.slice(5, 7) - 1, +tanggal.slice(8, 10), +jam.slice(0, 2), +jam.slice(3, 5));
}

export function tambahHari(tanggal: Tanggal, n: number): Tanggal {
  const d = keDate(tanggal);
  d.setDate(d.getDate() + n);
  return keTanggal(d);
}

/** Selisih hari kalender. Dibulatkan supaya tetap benar di zona yang punya hari 23 atau 25 jam. */
export const selisihHari = (dari: Tanggal, ke: Tanggal) => Math.round((keDate(ke).getTime() - keDate(dari).getTime()) / 864e5);

/** "Senin, 4 Januari" */
export const tanggalPanjang = (d: Date) => `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`;

/** "Sen 4 Jan" */
export const tanggalPendek = (d: Date) => `${HARI[d.getDay()].slice(0, 3)} ${d.getDate()} ${BULAN[d.getMonth()].slice(0, 3)}`;

/** "4-9 Januari", atau "28 Des-2 Jan" kalau melewati akhir bulan. */
export function rentangTanggal(dari: Tanggal, sampai: Tanggal) {
  const a = keDate(dari), b = keDate(sampai), pendek = (d: Date) => `${d.getDate()} ${BULAN[d.getMonth()].slice(0, 3)}`;
  return a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() ? `${a.getDate()}-${b.getDate()} ${BULAN[a.getMonth()]}` : `${pendek(a)}-${pendek(b)}`;
}

export type Suasana = 'pagi' | 'malam' | 'otomatis';

/** Otomatis: malam dari pukul 18.00 sampai 05.00. */
export const apakahMalam = (suasana: Suasana, sekarang: Date) =>
  suasana === 'otomatis' ? sekarang.getHours() >= 18 || sekarang.getHours() < 5 : suasana === 'malam';
