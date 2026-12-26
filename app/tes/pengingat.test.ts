import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { gabungCatatan, jadwalUji, JENIS_NOTIFIKASI, lamaTelat, nilaiUji, NOTIFIKASI_AWAL, susunPengingat, type DataPengingat as Data, type JenisNotifikasi, type Pengingat, type Uji } from '../src/aturan/pengingat';
import { keDate } from '../src/aturan/waktu';
import { bacaSemua, DbTodu, type Jadwal, type Langkah, type Matkul, type Projek, type Tugas } from '../src/data/db';
import { mulaiUji, simpanCatatanUji } from '../src/data/uji';

const baris = { diubah: 1, dihapus: null, kirim: 0 as const };
const tugas = (nama: string, tanggal: string | null, jam: string | null, lain: Partial<Tugas> = {}): Tugas => ({ ...baris, id: nama, nama, matkulId: null, tanggal, jam, selesaiPada: null, sudahDitanya: false, ...lain });
const langkah = (nama: string, tanggal: string, ukuran: 1 | 2 | 3, urutan: number, lain: Partial<Langkah> = {}): Langkah => ({ ...baris, id: nama, projekId: 'p', urutan, tahap: 'A', nama, ukuran, tanggal, anggota: null, selesaiPada: null, ...lain });
const PROJEK: Projek = { ...baris, id: 'p', nama: 'Aplikasi kasir', deadline: '2027-01-08' };
const MATKUL: Matkul = { ...baris, id: 'm', nama: 'Jaringan Komputer', singkatan: 'Jarkom', pretest: true, ingatkan: 0 };
const JADWAL: Jadwal = { ...baris, id: 'j', matkulId: 'm', hari: 4, mulai: '13.00', selesai: '14.45', ruang: 'Lab 2' };
const data = (isi: Partial<Data> = {}): Data => ({ matkul: [], jadwal: [], pertemuan: [], kesibukan: [], tugas: [], kemunculan: [], projek: [], langkah: [], akhirSemester: null, uji: null, ...isi });
/** Senin 4 Januari 2027, 05.00. */
const PAGI = keDate('2027-01-04', '05.00');
/** Hanya notifikasi pagi, malam, dan yang diuji. */
const tampil = (d: Data, saat = PAGI) => susunPengingat(d, saat).filter(p => /^(pagi|siang|malam)-/.test(p.id));
const jenis = (d: Data, j: JenisNotifikasi, saat = PAGI) => susunPengingat(d, saat).filter(p => p.jenis === j);
const jamnya = (p: Pengingat) => { const t = new Date(p.waktu); return `${t.getDate()} ${String(t.getHours()).padStart(2, '0')}.${String(t.getMinutes()).padStart(2, '0')}`; };
const tombol = (p: Pengingat) => p.tombol.map(t => t.teks);
const teks = (p: Pengingat) => [p.id, p.judul, p.teks];

describe('pengingat harian', () => {
  it('pagi: satu deadline jadi judul, langkah projek di bawahnya', () => {
    const d = data({ tugas: [tugas('Kuis KAI', '2027-01-04', '23.59')], projek: [PROJEK], langkah: [langkah('Gambar alur pemesanan', '2027-01-04', 1, 0)] });
    expect(teks(tampil(d)[0])).toEqual(['pagi-2027-01-04', 'Hari ini: Kuis KAI 23.59', 'Langkah projek: Gambar alur pemesanan.']);
    expect(tampil(d)[0]).toMatchObject({ waktu: keDate('2027-01-04', '06.30').getTime(), buka: '#/hari-ini' });
  });

  it('beberapa deadline disebut semua, urut jam, termasuk deadline projek', () => {
    const d = data({ tugas: [tugas('Esai', '2027-01-08', null), tugas('Laporan AHP', '2027-01-08', '12.30'), tugas('Resume', '2027-01-08', '09.00', { selesaiPada: 1 })], projek: [PROJEK] });
    expect(tampil(d).filter(p => p.id.startsWith('pagi')).map(teks)).toEqual([['pagi-2027-01-05', 'Aplikasi kasir tinggal 3 hari', ''], ['pagi-2027-01-08', '3 deadline hari ini', 'Laporan AHP 12.30, Aplikasi kasir, Esai.']]);
    expect(tampil(d).filter(p => p.id.startsWith('malam')).map(teks)).toEqual([['malam-2027-01-07', '3 deadline besok', 'Laporan AHP 12.30, Aplikasi kasir, Esai.']]);
  });

  it('malam: pre-test besok, sesuai contoh di PRD', () => {
    const d = data({ matkul: [MATKUL], jadwal: [JADWAL] });
    expect(tampil(d).map(teks)).toEqual([['malam-2027-01-06', 'Besok pre-test Jarkom 13.00', '']]);
    expect(tampil(data({ ...d, tugas: [tugas('Laporan AHP', '2027-01-07', '12.30')] })).find(p => p.jenis === 'malam')).toMatchObject({ judul: 'Besok: Laporan AHP 12.30', teks: 'Pre-test Jarkom 13.00.' });
  });

  it('pre-test di hari libur dan kelas yang diliburkan tidak diingatkan', () => {
    const libur = { mulai: null, akhir: null, libur: [{ ...baris, id: 'l', jenis: 'libur' as const, nama: 'Libur', dari: '2027-01-07', sampai: '2027-01-07' }] };
    expect(tampil(data({ matkul: [MATKUL], jadwal: [JADWAL], kalender: libur }))).toEqual([]);
    expect(tampil(data({ matkul: [MATKUL], jadwal: [JADWAL], pertemuan: [{ ...baris, id: 'j_2027-01-07', mulai: null, selesai: null, ruang: null, libur: true }] }))).toEqual([]);
  });

  it('kalau tidak ada isinya, tidak dikirim', () => {
    expect(tampil(data())).toEqual([]);
    expect(tampil(data({ tugas: [tugas('Nanti', '2027-02-20', null), tugas('Tanpa', null, null)] }))).toEqual([]);
  });

  it('hari Minggu tidak memuat langkah projek, dan langkah besar diingatkan sejak dua hari sebelumnya', () => {
    const d = data({ projek: [{ ...PROJEK, deadline: '2027-01-20' }], langkah: [langkah('Buat fitur kasir', '2027-01-12', 3, 0)] });
    const hari = tampil(d, keDate('2027-01-07', '05.00')).map(p => p.id);
    // Minggu 10 Januari dilewati, walaupun sudah masuk dua hari sebelum tanggalnya.
    expect(hari).toEqual(['pagi-2027-01-11', 'pagi-2027-01-12', 'pagi-2027-01-13']);
    expect(tampil(d, keDate('2027-01-10', '05.00'))[0]).toMatchObject({ id: 'pagi-2027-01-11', judul: 'Langkah projek hari ini', teks: 'Buat fitur kasir.' });
  });

  it('langkah anggota lain dan yang sudah selesai tidak diingatkan', () => {
    const d = data({ projek: [{ ...PROJEK, deadline: '2027-01-20' }], langkah: [langkah('Sudah', '2027-01-04', 1, 0, { selesaiPada: 1 }), langkah('Punya Dito', '2027-01-04', 1, 1, { anggota: 'Dito' })] });
    expect(tampil(d)).toEqual([]);
  });

  it('tugas mingguan diingatkan di minggunya, dan berhenti di akhir semester', () => {
    const mingguan = tugas('Laporan prak', '2026-12-08', '15.30', { ulangi: true }), selesai = ['2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29'].map(t => ({ ...baris, id: `Laporan prak_${t}`, tugasId: 'Laporan prak', tanggal: t, selesaiPada: 1, dilewati: false, pindah: null, sudahDitanya: false }));
    expect(tampil(data({ tugas: [mingguan], kemunculan: selesai })).map(teks)).toEqual([['malam-2027-01-04', 'Besok: Laporan prak 15.30', ''], ['pagi-2027-01-05', 'Hari ini: Laporan prak 15.30', '']]);
    expect(tampil(data({ tugas: [mingguan], kemunculan: selesai, akhirSemester: '2026-12-31' }))).toEqual([]);
  });

  it('hanya yang belum lewat, urut waktu, dengan id yang tidak kembar', () => {
    const d = data({ tugas: Array.from({ length: 9 }, (_, n) => tugas(`T${n}`, `2027-01-${String(4 + n).padStart(2, '0')}`, null)) }), saat = keDate('2027-01-04', '06.30');
    const semua = susunPengingat(d, saat);
    expect(semua.every((p, n) => p.waktu > saat.getTime() && (!n || p.waktu >= semua[n - 1].waktu))).toBe(true);
    expect(new Set(semua.map(p => p.id)).size).toBe(semua.length);
    expect(semua.some(p => p.id === 'pagi-2027-01-04')).toBe(false);
    // Sinkron selalu jalan sebentar sebelum pengingat pagi dan malam.
    expect(semua.filter(p => p.jenis === 'sinkron').slice(0, 2).map(p => p.id)).toEqual(['sinkron-2027-01-04-18.45', 'sinkron-2027-01-05-06.15']);
  });
});

describe('tombol dan isi notifikasi harian', () => {
  it('malam dengan satu tugas: Selesai dan Ingatkan 1 jam lagi', () => {
    const [p] = tampil(data({ tugas: [tugas('Esai kode etik', '2027-01-05', '12.30')] }));
    expect([p.id, tombol(p), p.tugas, p.buka]).toEqual(['malam-2027-01-04', ['Selesai', 'Ingatkan 1 jam lagi'], { tugasId: 'Esai kode etik', kemunculan: null }, '#/hari-ini/tugas/Esai kode etik']);
  });

  it('Selesai hanya muncul kalau isinya tepat satu tugas', () => {
    const dua = tampil(data({ tugas: [tugas('A', '2027-01-05', null), tugas('B', '2027-01-05', null)] }))[0];
    const denganPretest = tampil(data({ matkul: [MATKUL], jadwal: [JADWAL], tugas: [tugas('Laporan AHP', '2027-01-07', '12.30')] })).find(p => p.jenis === 'malam')!;
    const projek = tampil(data({ projek: [{ ...PROJEK, deadline: '2027-01-05' }] })).find(p => p.jenis === 'malam')!;
    expect([dua, denganPretest, projek].map(p => [tombol(p), p.tugas, p.buka])).toEqual([
      [['Buka', 'Ingatkan 1 jam lagi'], null, '#/hari-ini'], [['Buka', 'Ingatkan 1 jam lagi'], null, '#/hari-ini'], [['Buka', 'Ingatkan 1 jam lagi'], null, '#/projek/p'],
    ]);
  });

  it('pagi: projek yang tinggal 3 hari ikut di notifikasi yang sama', () => {
    const d = data({ projek: [{ ...PROJEK, nama: 'Survei MSPD', deadline: '2027-01-07' }] });
    expect(tampil(d)[0]).toMatchObject({ id: 'pagi-2027-01-04', jenis: 'h3', judul: 'Survei MSPD tinggal 3 hari', teks: '', buka: '#/projek/p' });
    expect(tampil({ ...d, tugas: [tugas('Kuis KAI', '2027-01-04', '23.59')] })[0]).toMatchObject({ jenis: 'pagi', judul: 'Hari ini: Kuis KAI 23.59', teks: 'Survei MSPD tinggal 3 hari.' });
    expect(tampil({ ...d, projek: [...d.projek, { ...PROJEK, id: 'q', nama: 'Makalah', deadline: '2027-01-07' }] })[0].judul).toBe('Survei MSPD dan Makalah tinggal 3 hari');
    expect(tampil({ ...d, langkah: [langkah('Semua', '2027-01-03', 1, 0, { selesaiPada: 1 })] })).toEqual([]);
  });

  it('H-3 tetap dikirim walaupun notifikasi pagi dimatikan', () => {
    const d = data({ tugas: [tugas('Kuis KAI', '2027-01-04', '23.59')], projek: [{ ...PROJEK, deadline: '2027-01-07' }], notifikasi: { ...NOTIFIKASI_AWAL, mati: ['pagi', 'malam'] } });
    expect(tampil(d).map(teks)).toEqual([['pagi-2027-01-04', 'Aplikasi kasir tinggal 3 hari', '']]);
  });

  it('jam pagi dan malam bisa diubah, sinkronnya ikut bergeser', () => {
    const d = data({ tugas: [tugas('Kuis KAI', '2027-01-05', '23.59')], notifikasi: { pagi: '07.00', malam: '20.30', mati: [] } });
    expect(tampil(d).map(p => [p.id, jamnya(p)])).toEqual([['malam-2027-01-04-20.30', '4 20.30'], ['pagi-2027-01-05-07.00', '5 07.00']]);
    expect(susunPengingat(d, PAGI).filter(p => p.jenis === 'sinkron').slice(0, 2).map(jamnya)).toEqual(['4 06.45', '4 20.15']);
  });
});

describe('pengingat kelas', () => {
  const d = data({ matkul: [MATKUL], jadwal: [JADWAL], spada: 'https://spada.kampus.ac.id/login' });

  it('sesuai contoh Jarkom di PRD: Rabu 19.00, Kamis 12.00, Kamis 13.00', () => {
    expect(susunPengingat(d, PAGI).filter(p => p.jenis !== 'sinkron').map(p => [jamnya(p), p.judul, p.teks, tombol(p)])).toEqual([
      ['6 19.00', 'Besok pre-test Jarkom 13.00', '', ['Buka', 'Ingatkan 1 jam lagi']],
      ['7 12.00', 'Pre-test Jarkom 13.00', 'Baca ulang sebentar.', ['Buka']],
      ['7 13.00', 'Jarkom mulai, Lab 2', 'Jangan lupa absen di SPADA.', ['Buka SPADA']],
    ]);
    expect(jenis(d, 'kelas')[0].buka).toBe('https://spada.kampus.ac.id/login');
  });

  it('tanpa alamat SPADA, yang dibuka jadwal hari itu', () => {
    const [p] = jenis({ ...d, spada: '' }, 'kelas');
    expect([p.buka, tombol(p)]).toEqual(['#/kuliah/2027-01-07', ['Buka']]);
  });

  it('jam pengingat absen per matkul, dan ruang yang kosong', () => {
    const [p] = jenis({ ...d, matkul: [{ ...MATKUL, ingatkan: 15 }], jadwal: [{ ...JADWAL, ruang: '' }] }, 'kelas');
    expect([jamnya(p), p.judul]).toEqual(['7 13.15', 'Jarkom sudah mulai']);
  });

  it('nama ruang yang panjang pindah ke baris kedua, setelah pengingat absen', () => {
    const [p] = jenis({ ...d, jadwal: [{ ...JADWAL, ruang: 'Laboratorium Pemrograman Perangkat Lunak' }] }, 'kelas');
    expect([p.judul, p.teks]).toEqual(['Jarkom mulai', 'Jangan lupa absen di SPADA. Lab Pemrograman Perangkat Lunak.']);
  });

  it('kelas yang dipindah minggu itu diingatkan di jam dan ruang barunya', () => {
    const pindah = { ...d, pertemuan: [{ ...baris, id: 'j_2027-01-07', mulai: '15.00', selesai: '16.45', ruang: 'Aula', libur: false }] };
    expect([...jenis(pindah, 'pretest'), ...jenis(pindah, 'kelas')].map(p => [jamnya(p), p.judul])).toEqual([['7 14.00', 'Pre-test Jarkom 15.00'], ['7 15.00', 'Jarkom mulai, Aula']]);
    // Id-nya beda dari jam lama, jadi tidak dianggap sudah pernah muncul.
    expect(jenis(pindah, 'kelas')[0].id).not.toBe(jenis(d, 'kelas')[0].id);
  });

  it('libur, minggu ujian, dan luar semester tidak diingatkan', () => {
    const libur = (jenisnya: 'libur' | 'ujian') => ({ mulai: null, akhir: null, libur: [{ ...baris, id: 'l', jenis: jenisnya, nama: '', dari: '2027-01-04', sampai: '2027-01-09' }] });
    for (const kalender of [libur('libur'), libur('ujian'), { mulai: null, akhir: '2027-01-06', libur: [] }, { mulai: '2027-01-08', akhir: null, libur: [] }]) expect(susunPengingat({ ...d, kalender }, PAGI).filter(p => p.jenis !== 'sinkron')).toEqual([]);
  });

  it('pre-test di menit yang sama dengan notifikasi pagi disebut di sana', () => {
    const pagi = { ...d, jadwal: [{ ...JADWAL, hari: 1, mulai: '07.30', selesai: '09.15' }], tugas: [tugas('Kuis KAI', '2027-01-04', '23.59')] };
    expect(tampil(pagi)[0]).toMatchObject({ judul: 'Hari ini: Kuis KAI 23.59', teks: 'Pre-test Jarkom 07.30.' });
    expect(jenis(pagi, 'pretest')).toEqual([]);
    // Kalau pagi itu tidak ada isinya, pre-test punya notifikasi sendiri.
    expect(jenis({ ...pagi, tugas: [] }, 'pretest').map(jamnya)).toEqual(['4 06.30']);
  });
});

describe('pengingat jelang deadline', () => {
  it('3 jam dan 10 menit sebelumnya, tugas tanpa jam dianggap 23.59', () => {
    const d = data({ tugas: [tugas('Kuis KAI', '2027-01-04', null, { link: 'https://spada.kampus.ac.id/kuis' })] }), [tiga] = jenis(d, 'jam3'), [sepuluh] = jenis(d, 'menit10');
    expect([jamnya(tiga), tiga.judul, tiga.teks, tombol(tiga)]).toEqual(['4 20.59', 'Kuis KAI ditutup 3 jam lagi', '', ['Selesai', 'Buka']]);
    expect([jamnya(sepuluh), sepuluh.judul, sepuluh.teks, sepuluh.tombol]).toEqual(['4 23.49', '10 menit lagi: Kuis KAI', 'Kumpulkan sekarang.', [{ teks: 'Selesai', aksi: 'selesai' }, { teks: 'Buka link', aksi: 'buka', ke: 'https://spada.kampus.ac.id/kuis' }]]);
    expect(tombol(jenis(data({ tugas: [tugas('Kuis KAI', '2027-01-04', null)] }), 'menit10')[0])).toEqual(['Selesai', 'Buka']);
  });

  it('pengingat 3 jam dari 22.00 sampai sebelum 06.00 tidak dikirim, yang 10 menit selalu', () => {
    const jam = (j: string, tanggal = '2027-01-05') => { const d = data({ tugas: [tugas('T', tanggal, j)] }); return [jenis(d, 'jam3').map(jamnya), jenis(d, 'menit10').map(jamnya)]; };
    expect(jam('07.30')).toEqual([[], ['5 07.20']]);
    expect(jam('08.59')).toEqual([[], ['5 08.49']]);
    expect(jam('09.00')).toEqual([['5 06.00'], ['5 08.50']]);
    expect(jam('00.59')).toEqual([['4 21.59'], ['5 00.49']]);
    expect(jam('01.00')).toEqual([[], ['5 00.50']]);
  });

  it('deadline di jam yang sama digabung, dan tidak ada tombol Selesai', () => {
    const d = data({ tugas: [tugas('Kuis KAI', '2027-01-08', '23.59'), tugas('Esai', '2027-01-08', null), tugas('Laporan', '2027-01-08', '12.30')], projek: [PROJEK] });
    expect(jenis(d, 'jam3').map(p => [jamnya(p), p.judul, p.teks, tombol(p), p.buka])).toEqual([
      ['8 09.30', 'Laporan ditutup 3 jam lagi', '', ['Selesai', 'Buka'], '#/hari-ini/tugas/Laporan'], ['8 20.59', '3 deadline 3 jam lagi', 'Kuis KAI, Aplikasi kasir, Esai.', ['Buka'], '#/hari-ini'],
    ]);
    expect(jenis(d, 'menit10').at(-1)).toMatchObject({ judul: '10 menit lagi: 3 deadline', teks: 'Kuis KAI, Aplikasi kasir, Esai. Kumpulkan sekarang.', tugas: null });
  });

  it('projek diingatkan di deadline-nya, bukan tiap langkahnya, dan dibuka di Detail projek', () => {
    const d = data({ projek: [PROJEK], langkah: [langkah('Buat laporan', '2027-01-06', 1, 0)] });
    expect([...jenis(d, 'jam3'), ...jenis(d, 'menit10')].map(p => [jamnya(p), p.judul, tombol(p), p.buka])).toEqual([['8 20.59', 'Aplikasi kasir ditutup 3 jam lagi', ['Buka'], '#/projek/p'], ['8 23.49', '10 menit lagi: Aplikasi kasir', ['Buka'], '#/projek/p']]);
  });

  it('yang sudah selesai, telat, atau tanpa deadline tidak diingatkan', () => {
    const d = data({ tugas: [tugas('Beres', '2027-01-05', null, { selesaiPada: 1 }), tugas('Telat', '2027-01-03', null), tugas('Bebas', null, null)] });
    expect(susunPengingat(d, PAGI).filter(p => p.jenis !== 'sinkron')).toEqual([]);
  });

  it('tugas mingguan menandai minggunya sendiri', () => {
    const d = data({ tugas: [tugas('Laporan prak', '2026-12-29', '15.30', { ulangi: true })], kemunculan: [{ ...baris, id: 'Laporan prak_2026-12-29', tugasId: 'Laporan prak', tanggal: '2026-12-29', selesaiPada: 1, dilewati: false, pindah: null, sudahDitanya: false }] });
    expect(jenis(d, 'jam3').map(p => [jamnya(p), p.tugas, p.buka])).toEqual([['5 12.30', { tugasId: 'Laporan prak', kemunculan: '2027-01-05' }, '#/hari-ini/tugas/Laporan prak/2027-01-05']]);
  });
});

describe('mematikan dan menunda', () => {
  const d = data({ matkul: [MATKUL], jadwal: [JADWAL], tugas: [tugas('Kuis KAI', '2027-01-07', '23.59')], projek: [{ ...PROJEK, deadline: '2027-01-08' }] });

  it('tiap jenis bisa dimatikan sendiri', () => {
    const ada = (mati: JenisNotifikasi[]) => new Set(susunPengingat({ ...d, notifikasi: { ...NOTIFIKASI_AWAL, mati } }, PAGI).map(p => p.jenis).filter(j => j !== 'sinkron'));
    expect(ada([])).toEqual(new Set(JENIS_NOTIFIKASI));
    for (const j of JENIS_NOTIFIKASI) expect(ada([j])).toEqual(new Set(JENIS_NOTIFIKASI.filter(x => x !== j)));
    expect(ada([...JENIS_NOTIFIKASI]).size).toBe(0);
  });

  it('Ingatkan 1 jam lagi memakai isi terbaru, dan hilang kalau tugasnya sudah selesai', () => {
    const saat = keDate('2027-01-06', '19.05'), waktu = keDate('2027-01-06', '20.05').getTime(), tunda = [{ id: 'malam-2027-01-06', waktu }], cari = (isi: Data) => susunPengingat(isi, saat, tunda).find(p => p.id === `malam-2027-01-06~${waktu}`);
    expect(cari(d)).toMatchObject({ waktu, jenis: 'malam', judul: 'Besok: Kuis KAI 23.59', teks: 'Pre-test Jarkom 13.00.' });
    expect(cari({ ...d, matkul: [], jadwal: [], tugas: [{ ...d.tugas[0], selesaiPada: 1 }] })).toBeUndefined();
    expect(susunPengingat(d, new Date(waktu + 1), tunda).some(p => p.id.includes('~'))).toBe(false);
  });

  it('ditunda sampai lewat tengah malam: "Besok" jadi "Hari ini"', () => {
    const waktu = keDate('2027-01-07', '00.20').getTime();
    expect(susunPengingat(d, keDate('2027-01-06', '23.20'), [{ id: 'malam-2027-01-06-23.10', waktu }]).find(p => p.waktu === waktu)!.judul).toBe('Hari ini: Kuis KAI 23.59');
  });
});

describe('uji 3 hari', () => {
  const mulai = keDate('2027-01-04', '08.00').getTime();
  const kosong: Uji = { mulai, muncul: [], sinkron: [] };

  it('sembilan pengingat, mulai dari jam terdekat', () => {
    const j = jadwalUji(mulai);
    expect(j).toHaveLength(9);
    expect([j[0].id, j[1].id, j[8].id]).toEqual(['siang-2027-01-04', 'malam-2027-01-04', 'pagi-2027-01-07']);
  });

  it('tetap dikirim walaupun kosong, dan memakai isi asli kalau ada', () => {
    const d = data({ uji: kosong, tugas: [tugas('Kuis KAI', '2027-01-05', '23.59')] }), p = tampil(d, new Date(mulai));
    expect(p).toHaveLength(9);
    expect(teks(p[0])).toEqual(['siang-2027-01-04', 'Uji notifikasi 12.00', 'Pengingat percobaan muncul.']);
    expect(p[1].judul).toBe('Besok: Kuis KAI 23.59');
    expect(teks(p.at(-1)!)).toEqual(['pagi-2027-01-07', 'Uji notifikasi 06.30', 'Tidak ada deadline hari ini.']);
    // Setelah ujinya selesai, yang kosong tidak dikirim lagi.
    expect(tampil(d, keDate('2027-01-07', '07.00'))).toEqual([]);
  });

  it('jam ujinya tetap, walaupun jam notifikasinya diubah atau dimatikan', () => {
    const p = tampil(data({ uji: kosong, notifikasi: { pagi: '08.00', malam: '21.00', mati: ['pagi', 'malam'] } }), new Date(mulai));
    expect(p.map(x => [x.id, x.waktu])).toEqual(jadwalUji(mulai).map(j => [j.id, j.waktu]));
  });

  it('menilai tepat waktu, telat, dan tidak muncul', () => {
    const [a, b, c] = jadwalUji(mulai), uji: Uji = { ...kosong, muncul: [{ id: a.id, rencana: a.waktu, muncul: a.waktu + 800 }, { id: b.id, rencana: b.waktu, muncul: b.waktu + 5 * 60_000 }] };
    const n = nilaiUji(uji, new Date(c.waktu + 16 * 60_000));
    expect(n.slice(0, 4).map(x => x.keadaan)).toEqual(['tepat', 'telat', 'hilang', 'menunggu']);
    expect(nilaiUji(uji, new Date(c.waktu + 60_000))[2].keadaan).toBe('menunggu');
    expect([800, 5 * 60_000, 2 * 3_600_000].map(lamaTelat)).toEqual(['1 detik', '5 menit', '2 jam']);
  });

  it('catatan HP digabung tanpa dobel, dan yang di luar masa uji tidak ikut', () => {
    const [a] = jadwalUji(mulai), m = { id: a.id, rencana: a.waktu, muncul: a.waktu + 1000 }, lain = { id: 'percobaan-1', rencana: 1, muncul: 2 };
    const sekali = gabungCatatan(kosong, { muncul: [m, lain], sinkron: [{ waktu: mulai - 1, hasil: 'ok' }, { waktu: mulai + 5, hasil: 'ok' }] });
    expect(sekali).toEqual({ mulai, muncul: [m], sinkron: [{ waktu: mulai + 5, hasil: 'ok' }] });
    expect(gabungCatatan(sekali, { muncul: [m], sinkron: [{ waktu: mulai + 5, hasil: 'ok' }] })).toEqual(sekali);
  });

  it('tersimpan di data yang ikut sinkron, dan tidak ditulis ulang kalau tidak ada yang baru', async () => {
    const db = new DbTodu('uji'), [a] = jadwalUji(mulai), baru = { muncul: [{ id: a.id, rencana: a.waktu, muncul: a.waktu + 1000 }], sinkron: [] };
    await simpanCatatanUji(db, baru);
    expect((await bacaSemua(db)).uji).toBeNull();
    await mulaiUji(db, mulai);
    await simpanCatatanUji(db, baru);
    const { diubah, uji } = (await db.pengaturan.get('uji'))!;
    expect(uji!.muncul).toHaveLength(1);
    await simpanCatatanUji(db, baru);
    expect((await db.pengaturan.get('uji'))!.diubah).toBe(diubah);
  });
});
