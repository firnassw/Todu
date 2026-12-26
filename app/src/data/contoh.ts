import { keTanggal, tambahHari, type Jam } from '../aturan/waktu';
import { barisBaru, type DbTodu, type HariLibur, type Jadwal, type Langkah, type Matkul, type Pengaturan, type Projek, type Tugas } from './db';

// Isi contoh karangan. Tanggalnya dihitung dari hari ini, supaya selalu ada yang telat, hari ini, dan nanti.
const JADWAL: [hari: number, mulai: Jam, selesai: Jam, matkul: string, ruang: string, pretest?: boolean][] = [
  [1, '07.30', '09.10', 'Jarkom', 'Gd.B-201'], [1, '13.00', '14.40', 'Prak Jarkom', 'Laboratorium Komputer', true],
  [2, '08.00', '09.40', 'IMK', 'Gd.A-104'], [2, '10.00', '11.40', 'KAI', 'Gd.C-302'], [2, '13.00', '14.40', 'MSPD', 'Gd.C-305'],
  [3, '09.00', '11.30', 'PSTI', 'Gd.A-210'], [3, '13.00', '14.40', 'SPK', 'Gd.C-302'], [3, '15.00', '16.40', 'Prak RKPL', 'Laboratorium Pemrograman', true],
  [4, '10.00', '11.40', 'RKPL', 'Gd.A-104'],
  [5, '08.00', '09.40', 'Etprof', 'Gd.A-210'], [5, '13.30', '15.10', 'Kapsel', 'Gd.C-305'],
  [6, '09.00', '10.40', 'SIMB', 'Gd.B-108'],
];

const TUGAS: [nama: string, matkul: string | null, hari: number | null, jam: Jam | null, selesai?: boolean, ulangi?: boolean][] = [
  ['Resume bab 4', 'IMK', -2, null], ['Kuis di SPADA', 'KAI', 0, '23.59'], ['Laporan AHP', 'SPK', 2, '13.00'],
  ['Laporan praktikum', 'Prak Jarkom', 7, '13.00', false, true], ['Esai kode etik', 'Etprof', 18, '08.00'],
  ['Cari tempat magang', null, null, null], ['Rangkum bab 2', 'PSTI', 2, '09.00', true],
];

type BarisLangkah = [tahap: string, nama: string, ukuran: 1 | 2 | 3, hari: number, anggota: string | null, selesai?: boolean];
const PROJEK: [nama: string, deadline: number, anggota: string[], langkah: BarisLangkah[]][] = [['Projek akhir RKPL', 17, ['Dito'], [
  ['Rencana', 'Catat ketentuan soal', 1, -3, null, true], ['Rencana', 'Tulis daftar kebutuhan', 2, -2, null, true],
  ['Desain', 'Gambar alur pemesanan', 1, 0, null], ['Desain', 'Desain 3 layar utama', 2, 3, 'Dito'],
  ['Bangun', 'Buat 5 tabel dan isi data contoh', 2, 4, null], ['Bangun', 'Buat halaman login', 2, 5, 'Dito'], ['Bangun', 'Buat fitur pemesanan', 3, 10, null],
  ['Selesaikan', 'Uji 5 skenario pemesanan', 2, 12, 'Dito'], ['Selesaikan', 'Tulis laporan', 3, 14, null], ['Selesaikan', 'Siapkan slide demo', 1, 16, 'Dito'],
]], ['Survei MSPD', 12, ['Dito'], [
  ['Rencana', 'Tentukan topik dan responden', 1, -9, null, true], ['Rencana', 'Susun 15 pertanyaan kuesioner', 2, -7, null, true],
  ['Kumpulkan data', 'Buat formulir kuesioner online', 2, -4, null, true], ['Kumpulkan data', 'Sebar kuesioner ke 30 responden', 2, -2, 'Dito'],
  ['Olah data', 'Buat tabel dan grafik hasil', 2, 4, 'Dito'], ['Selesaikan', 'Tulis laporan survei', 2, 9, 'Dito'], ['Selesaikan', 'Cek dan kumpulkan laporan', 1, 11, 'Dito'],
]], ['Makalah PSTI', -12, [], [
  ['Rencana', 'Pilih topik makalah', 1, -24, null, true], ['Tulis', 'Tulis isi makalah', 3, -16, null, true], ['Selesaikan', 'Kumpulkan makalah', 1, -13, null, true],
]]];

/** Hanya mengisi database yang masih kosong. */
export async function isiContoh(db: DbTodu, sekarang: Date) {
  const hariIni = keTanggal(sekarang), duaHariLalu = sekarang.getTime() - 2 * 864e5;
  const matkul = [...new Set(JADWAL.map(j => j[3]))].map(s => barisBaru<Matkul>({ nama: s, singkatan: s, pretest: JADWAL.some(j => j[3] === s && !!j[5]), ingatkan: 0 }));
  const id = (s: string | null) => matkul.find(m => m.singkatan === s)?.id ?? null;
  const LIBUR: ['libur' | 'ujian', string, number, number][] = [['ujian', '', -77, -72], ['libur', 'Natal', -10, -10], ['ujian', '', 21, 26]];
  await db.transaction('rw', [db.matkul, db.jadwal, db.tugas, db.projek, db.langkah, db.libur, db.pengaturan], async () => {
    if ((await db.matkul.count()) || (await db.tugas.count())) return;
    await db.matkul.bulkAdd(matkul);
    await db.libur.bulkAdd(LIBUR.map(([jenis, nama, dari, sampai]) => barisBaru<HariLibur>({ jenis, nama, dari: tambahHari(hariIni, dari), sampai: tambahHari(hariIni, sampai) })));
    await db.pengaturan.bulkPut([barisBaru<Pengaturan>({ mulai: tambahHari(hariIni, -126), akhir: tambahHari(hariIni, 26) }, 'semester'), barisBaru<Pengaturan>({ spada: 'https://spada.kampus.ac.id/login' }, 'spada'), barisBaru<Pengaturan>({ langkah: 6, selesai: true }, 'panduan'), barisBaru<Pengaturan>({ kunciAi: '7Qx4' }, 'ai')]);
    await db.jadwal.bulkAdd(JADWAL.map(([hari, mulai, selesai, m, ruang]) => barisBaru<Jadwal>({ matkulId: id(m)!, hari, mulai, selesai, ruang })));
    await db.tugas.bulkAdd(TUGAS.map(([nama, m, hari, jam, beres, ulangi]) => barisBaru<Tugas>({ nama, matkulId: id(m), tanggal: hari === null ? null : tambahHari(hariIni, hari), jam, selesaiPada: beres ? sekarang.getTime() : null, sudahDitanya: false, ulangi })));
    for (const [nama, deadline, anggota, langkah] of PROJEK) {
      const projek = barisBaru<Projek>({ nama, deadline: tambahHari(hariIni, deadline), anggota });
      await db.projek.add(projek);
      await db.langkah.bulkAdd(langkah.map(([tahap, nama, ukuran, hari, anggota, beres], urutan) => barisBaru<Langkah>({ projekId: projek.id, urutan, tahap, nama, ukuran, tanggal: tambahHari(hariIni, hari), anggota, selesaiPada: beres ? Math.min(duaHariLalu, sekarang.getTime() + hari * 864e5) : null })));
    }
  });
}
