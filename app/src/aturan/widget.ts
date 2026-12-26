import type { DataJadwal } from './kelas';
import type { TugasNotifikasi } from './pengingat';
import type { DataProjek } from './projek';
import { sisaWaktu, susunHariIni, susunItem, type Item } from './tugas';
import { apakahMalam, HARI, keDate, keTanggal, tambahHari, tanggalPendek, type Suasana } from './waktu';

/** Nilai yang berubah sendiri seiring waktu: berlaku sejak waktu itu sampai isi berikutnya. HP tinggal memilih, jadi tetap benar tanpa membuka app. */
export type Lini<T> = [sejak: number, nilai: T][];
export type SisaWidget = { teks: string; jenis: 'telat' | 'hari-ini' | 'nanti' };
export type TugasWidget = { id: string; nama: string; sisa: Lini<SisaWidget>; tujuan: TugasNotifikasi };
/** masuk: false kalau belum masuk akun. Tugasnya sampai 7 hari ke depan, paling mendesak lebih dulu. jadwal: untuk membaca matkul dan tanggal di kotak tulis widget. */
export type IsiWidget = { masuk: boolean; tugas: TugasWidget[]; malam: Lini<boolean>; hari: Lini<string>; jadwal: DataJadwal | null };

/** Lebih dari yang tampil, supaya setelah satu dicentang penggantinya langsung ada. */
const PALING_BANYAK = 8;
const HARI_KE_DEPAN = 4;
const MENIT = 60_000, JAM = 60 * MENIT;

/** Menghitung nilainya di tiap saat yang mungkin berubah, lalu membuang yang sama berurutan. */
function lini<T>(saat: number[], sekarang: number, nilai: (d: Date) => T): Lini<T> {
  const hasil: Lini<T> = [[0, nilai(new Date(sekarang))]];
  for (const t of [...new Set(saat)].filter(t => t > sekarang).sort((a, b) => a - b)) {
    const v = nilai(new Date(t));
    if (JSON.stringify(v) !== JSON.stringify(hasil.at(-1)![1])) hasil.push([t, v]);
  }
  return hasil;
}

function sisaTugas(i: Item, sekarang: Date, tengahMalam: number[]): Lini<SisaWidget> {
  const batas = keDate(i.tanggal!, i.jam ?? '23.59').getTime();
  // Dalam jam selama sehari terakhir, dan dalam menit selama sejam terakhir. Ditambah satu detik, karena teksnya baru berganti setelah lewat.
  const jam = Array.from({ length: 49 }, (_, n) => batas + (n - 24) * JAM + 1000), menit = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(m => batas - m * MENIT + 1000);
  return lini([...tengahMalam, ...jam, ...menit], sekarang.getTime(), d => {
    const teks = sisaWaktu(i, d).utama;
    return { teks, jenis: teks.startsWith('Telat') ? 'telat' : keTanggal(d) === i.tanggal ? 'hari-ini' : 'nanti' };
  });
}

/** Isi widget layar utama. Urutannya sama dengan Hari ini: telat, hari ini, lalu 7 hari ke depan. */
export function susunWidget(data: DataProjek & { suasana: Suasana }, sekarang: Date): IsiWidget {
  const { dulu, kelompok } = susunHariIni(susunItem(data, sekarang), sekarang), hariIni = keTanggal(sekarang);
  const tengahMalam = Array.from({ length: HARI_KE_DEPAN }, (_, n) => keDate(tambahHari(hariIni, n + 1)).getTime());
  const gantiSuasana = Array.from({ length: HARI_KE_DEPAN }, (_, n) => ['05.00', '18.00'].map(j => keDate(tambahHari(hariIni, n), j).getTime())).flat();
  return {
    masuk: true, malam: lini(gantiSuasana, sekarang.getTime(), d => apakahMalam(data.suasana, d)),
    hari: lini(tengahMalam, sekarang.getTime(), d => tanggalPendek(d).replace(HARI[d.getDay()].slice(0, 3), h => `${h},`)),
    tugas: [...(dulu ? [dulu] : []), ...kelompok.telat, ...kelompok.hariIni, ...kelompok.tujuhHari].slice(0, PALING_BANYAK)
      .map(i => ({ id: i.id, nama: i.nama, sisa: sisaTugas(i, sekarang, tengahMalam), tujuan: i.jenis === 'langkah' ? { tugasId: '', kemunculan: null, langkahId: i.id } : { tugasId: i.tugasId, kemunculan: i.kemunculan } })),
    jadwal: { matkul: data.matkul, jadwal: data.jadwal, pertemuan: data.pertemuan, kesibukan: data.kesibukan, kalender: data.kalender },
  };
}

export const WIDGET_KELUAR: IsiWidget = { masuk: false, tugas: [], malam: [[0, false]], hari: [[0, '']], jadwal: null };
