import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { bacaTugas } from '../src/aturan/bacaTugas';
import { hariTutup, kelasBerikutnya, kelasTanggal, kesibukanHari, kesibukanTanggal, type Kalender } from '../src/aturan/kelas';
import { bagiLangkah, bebanProjek, kapasitasHarian, tanggalLangkahBaru, type DataProjek, type Ukuran } from '../src/aturan/projek';
import { artiMinggu, mingguKe, namaSemester, teksLibur } from '../src/aturan/semester';
import { rapikanLink } from '../src/aturan/tugas';
import { rentangTanggal, tambahHari } from '../src/aturan/waktu';
import { bacaSemua, DbTodu, simpanSuasana, tambah, type HariLibur, type Jadwal, type Langkah, type Matkul, type Projek } from '../src/data/db';
import { catatPanduan, hapusLibur, isiCadangan, nyalakanNotifikasi, simpanJamNotifikasi, simpanKesibukanHari, simpanLibur, simpanSemester, simpanSpada } from '../src/data/pengaturan';

const libur = (jenis: 'libur' | 'ujian', dari: string, sampai = dari, nama = '') => ({ id: `${jenis}${dari}`, jenis, nama, dari, sampai }) as HariLibur;
const KALENDER: Kalender = { mulai: '2026-08-31', akhir: '2027-01-30', libur: [libur('ujian', '2026-10-19', '2026-10-24'), libur('libur', '2027-01-07', undefined, 'Dies natalis'), libur('ujian', '2027-01-25', '2027-01-30')] };
/** Senin 3 jam 45 menit (sedang), Kamis 1 jam 45 menit (longgar). */
const jadwal = [['a', 1, '07.30', '09.15'], ['b', 1, '15.30', '17.30'], ['c', 4, '07.30', '09.15']].map(([id, hari, mulai, selesai]) => ({ id: `j${id}`, matkulId: id, hari, mulai, selesai, ruang: '' })) as Jadwal[];
const matkul = ['a', 'b', 'c'].map(id => ({ id, nama: `Matkul ${id}`, singkatan: id.toUpperCase().repeat(3), pretest: id === 'c' })) as Matkul[];
const data = (lain: object = {}) => ({ matkul, jadwal, pertemuan: [], kesibukan: [], tugas: [], kemunculan: [], akhirSemester: null, projek: [], langkah: [], kalender: KALENDER, ...lain }) as unknown as DataProjek;

describe('semester', () => {
  it('nama, nomor minggu, dan keterangan minggu sama dengan desain', () => {
    expect([namaSemester('2026-08-31'), namaSemester('2027-02-15'), namaSemester('2026-07-01')]).toEqual(['Ganjil 2026/2027', 'Genap 2026/2027', 'Ganjil 2026/2027']);
    expect([mingguKe('2026-08-31', '2027-01-04'), mingguKe('2026-08-31', '2027-01-30'), mingguKe('2026-09-02', '2026-08-31'), mingguKe('2026-08-31', '2026-08-30'), mingguKe(null, '2027-01-04')]).toEqual([19, 22, 1, null, null]);
    expect(['2026-12-28', '2027-01-11', '2027-01-25', '2027-02-01', '2026-08-24'].map(t => artiMinggu(KALENDER, t))).toEqual(['Minggu ke-18', 'Minggu ke-20', 'Minggu ujian', 'Di luar semester', 'Di luar semester']);
    expect(artiMinggu({ mulai: null, akhir: null, libur: [] }, '2027-01-04')).toBe('');
  });

  it('tulisan libur dan rentang tanggal', () => {
    expect([teksLibur(libur('libur', '2026-12-25', undefined, 'Natal')), teksLibur(KALENDER.libur[0]), teksLibur(libur('ujian', '2027-01-25', '2027-01-30', 'UAS'))]).toEqual(['Natal, Jum 25 Desember', '19-24 Oktober', 'UAS, 25-30 Januari']);
    expect([rentangTanggal('2026-12-28', '2027-01-02'), rentangTanggal('2027-01-04', '2027-01-09')]).toEqual(['28 Des-2 Jan', '4-9 Januari']);
  });
});

describe('hari tanpa kelas', () => {
  it('di luar semester, libur, dan minggu ujian', () => {
    expect(['2026-08-30', '2026-08-31', '2027-01-07', '2027-01-25', '2027-01-30', '2027-01-31'].map(t => hariTutup(data(), t)?.jenis ?? null)).toEqual(['semester', null, 'libur', 'ujian', 'ujian', 'semester']);
    expect(hariTutup(data(), '2027-01-25')?.nama).toBe('Minggu ujian');
    expect(hariTutup({}, '2027-01-07')).toBeNull();
    // Kelasnya tetap ada di daftar, tetapi ditandai libur.
    expect([kelasTanggal(data(), '2027-01-07').map(k => k.libur), kelasTanggal(data(), '2027-01-14').map(k => k.libur)]).toEqual([[true], [false]]);
  });

  it('kelas berikutnya dan "minggu depan" melompati libur', () => {
    expect(kelasBerikutnya(data(), 'c', new Date(2027, 0, 4, 8))).toEqual({ tanggal: '2027-01-14', jam: '07.30' });
    expect(kelasBerikutnya(data(), 'a', new Date(2027, 0, 18, 8))).toBeNull();
    expect(bacaTugas('Laporan CCC kelas berikutnya', data(), new Date(2027, 0, 4, 8))).toMatchObject({ nama: 'Laporan CCC', tanggal: '2027-01-14' });
  });

  it('kesibukan: pilihan tanggal, lalu libur, lalu pilihan mingguan, lalu tebakan', () => {
    const k = (id: string, nilai: string) => ({ id, nilai });
    expect([kesibukanTanggal(data(), '2027-01-07'), kesibukanTanggal(data(), '2027-01-11'), kesibukanTanggal(data(), '2027-02-01')]).toEqual(['libur', 'sedang', 'longgar']);
    expect(kesibukanTanggal(data({ kesibukan: [k('hari-4', 'padat')] }), '2027-01-07')).toBe('libur');
    expect(kesibukanTanggal(data({ kesibukan: [k('hari-4', 'padat'), k('2027-01-07', 'sedang')] }), '2027-01-07')).toBe('sedang');
    expect([1, 2, 4, 0].map(h => kesibukanHari(data(), h))).toEqual(['sedang', 'longgar', 'longgar', 'libur']);
    expect(kesibukanHari(data({ kesibukan: [k('hari-1', 'padat')] }), 1)).toBe('padat');
    expect(kesibukanHari(data({ jadwal: [] }), 1)).toBe('longgar');
  });
});

describe('kapasitas projek', () => {
  const poin = (d: DataProjek, dari: string, sampai: string, saatUjian = false) => [...kapasitasHarian(d, dari, sampai, saatUjian).values()];

  it('libur dan minggu ujian kosong, juga tanpa jadwal kuliah', () => {
    // Rabu 6 biasanya berkurang karena besoknya pre-test, tetapi Kamis 7 libur.
    expect(poin(data(), '2027-01-04', '2027-01-09')).toEqual([2, 3, 3, 0, 3, 3]);
    expect(poin(data(), '2027-01-11', '2027-01-16')).toEqual([2, 3, 2, 3, 3, 3]);
    expect(poin(data(), '2027-01-23', '2027-02-01')).toEqual([3, 0, 0, 0, 0, 0, 0, 0, 0, 3]);
    expect(poin(data({ jadwal: [] }), '2027-01-06', '2027-01-08')).toEqual([3, 0, 3]);
    expect(poin(data(), '2027-01-25', '2027-01-26', true)).toEqual([2, 3]);
  });

  const isi = (n: number, anggota: string | null = null) => Array.from({ length: n }, () => ({ ukuran: 2 as Ukuran, anggota }));

  it('langkah tidak jatuh di hari libur atau minggu ujian', () => {
    const h = bagiLangkah(data(), [...isi(6), ...isi(3, 'Dito')], '2027-02-05', '2027-01-04');
    expect(h.tanggal.filter(t => t === '2027-01-07' || (t >= '2027-01-25' && t <= '2027-01-30'))).toEqual([]);
    expect(tanggalLangkahBaru(data(), { ukuran: 1, anggota: 'Dito' }, '2027-01-07', '2027-01-20', '2027-01-04')).toBe('2027-01-08');
    expect(tanggalLangkahBaru(data(), { ukuran: 1, anggota: null }, '2027-01-25', '2027-02-05', '2027-01-04')).toBe('2027-02-01');
  });

  it('projek yang deadline-nya di minggu ujian tetap jalan di minggu itu, projek lain berhenti', () => {
    const dalam = bagiLangkah(data(), isi(2), '2027-01-29', '2027-01-24'), luar = bagiLangkah(data(), isi(2), '2027-02-03', '2027-01-24');
    expect([dalam.tersedia > 0, dalam.tanggal.every(t => t >= '2027-01-25' && t < '2027-01-29')]).toEqual([true, true]);
    expect(luar.tanggal.every(t => t >= '2027-02-01')).toBe(true);
  });

  it('beberapa projek di sekitar libur dan ujian tidak pernah melebihi kapasitas', () => {
    let benih = 11;
    const acak = (n: number) => { benih = (benih * 48271) % 2147483647; return benih % n; };
    let diuji = 0;
    for (let putaran = 0; putaran < 150; putaran++) {
      const hariIni = tambahHari('2027-01-10', acak(14)), d = data();
      for (let n = 0; n < 3; n++) {
        const deadline = tambahHari(hariIni, 5 + acak(25)), langkah = Array.from({ length: 1 + acak(5) }, () => ({ ukuran: (1 + acak(3)) as Ukuran, anggota: null })), h = bagiLangkah(d, langkah, deadline, hariIni);
        if (h.butuh > h.tersedia) continue;
        d.projek.push({ id: `p${n}`, deadline } as Projek);
        d.langkah.push(...langkah.map((l, i) => ({ id: `${n}-${i}`, projekId: `p${n}`, ukuran: l.ukuran, tanggal: h.tanggal[i], anggota: null, selesaiPada: null }) as Langkah));
        expect(bebanProjek(d, hariIni).lebih).toBe(0);
        if (d.projek.length > 1) diuji++;
      }
    }
    expect(diuji).toBeGreaterThan(80);
  });
});

describe('menyimpan pengaturan', () => {
  it('tiap bagian punya baris sendiri, dan bisa dibatalkan', async () => {
    const db = new DbTodu('pengaturan');
    expect(await bacaSemua(db)).toMatchObject({ kalender: { mulai: null, akhir: null, libur: [] }, spada: '', panduan: null, suasana: 'otomatis' });
    await simpanSuasana(db, 'malam');
    await simpanSemester(db, { mulai: '2026-08-31', akhir: '2027-01-30' });
    const batalSpada = await simpanSpada(db, 'https://spada.id/');
    await catatPanduan(db, { langkah: 2 });
    expect(await bacaSemua(db)).toMatchObject({ kalender: { mulai: '2026-08-31', akhir: '2027-01-30' }, akhirSemester: '2027-01-30', spada: 'https://spada.id/', panduan: { langkah: 2, selesai: false }, suasana: 'malam' });
    expect((await db.pengaturan.toArray()).map(p => p.id).sort()).toEqual(['panduan', 'semester', 'spada', 'utama']);
    await batalSpada();
    const batalAkhir = await simpanSemester(db, { akhir: '2027-02-06' });
    expect(await bacaSemua(db)).toMatchObject({ spada: '', kalender: { mulai: '2026-08-31', akhir: '2027-02-06' } });
    await batalAkhir();
    expect((await bacaSemua(db)).akhirSemester).toBe('2027-01-30');
  });

  it('libur dan kesibukan mingguan', async () => {
    const db = new DbTodu('libur');
    await simpanLibur(db, { jenis: 'libur', nama: 'Natal', dari: '2026-12-25', sampai: '2026-12-25' });
    const [l] = (await bacaSemua(db)).kalender.libur;
    await simpanLibur(db, { jenis: 'ujian', nama: 'UTS', dari: '2026-10-19', sampai: '2026-10-24' }, l.id);
    expect((await bacaSemua(db)).kalender.libur.map(x => [x.id === l.id, x.nama])).toEqual([[true, 'UTS']]);
    const batal = await hapusLibur(db, l.id);
    expect((await bacaSemua(db)).kalender.libur).toEqual([]);
    await batal();
    expect((await bacaSemua(db)).kalender.libur).toHaveLength(1);
    await simpanKesibukanHari(db, 1, 'padat');
    expect((await bacaSemua(db)).kesibukan.map(k => [k.id, k.nilai])).toEqual([['hari-1', 'padat']]);
    await simpanKesibukanHari(db, 1, null);
    expect((await bacaSemua(db)).kesibukan).toEqual([]);
  });

  it('cadangan berisi semua data yang belum dihapus', async () => {
    const db = new DbTodu('cadangan');
    await tambah(db.libur, { jenis: 'libur', nama: 'Natal', dari: '2026-12-25', sampai: '2026-12-25' });
    await hapusLibur(db, await tambah(db.libur, { jenis: 'libur', nama: 'Dihapus', dari: '2026-12-26', sampai: '2026-12-26' }));
    const isi = JSON.parse(await isiCadangan(db, new Date(0)));
    expect([isi.app, isi.dibuat, isi.data.libur.map((l: HariLibur) => l.nama), Object.keys(isi.data).includes('tugas')]).toEqual(['Todu', '1970-01-01T00:00:00.000Z', ['Natal'], true]);
  });

  it('alamat yang memuat kata sandi ditolak', () => {
    expect([rapikanLink('https://aku:rahasia@spada.id/login'), rapikanLink('spada.kampus.ac.id/login')]).toEqual([null, 'https://spada.kampus.ac.id/login']);
  });
});

describe('pengaturan yang dibatalkan', () => {
  it('isi yang sudah dibatalkan tidak hidup lagi saat bagian lain diisi', async () => {
    const db = new DbTodu('hidup-lagi');
    await (await simpanSemester(db, { mulai: '2026-08-31' }))();
    await simpanSemester(db, { akhir: '2027-01-30' });
    expect((await bacaSemua(db)).kalender).toMatchObject({ mulai: null, akhir: '2027-01-30' });
    await (await simpanJamNotifikasi(db, { pagi: '07.30' }))();
    await nyalakanNotifikasi(db, 'malam', false);
    expect((await bacaSemua(db)).notifikasi).toEqual({ pagi: '06.30', malam: '19.00', mati: ['malam'] });
    await nyalakanNotifikasi(db, 'malam', true);
    expect((await bacaSemua(db)).notifikasi.mati).toEqual([]);
  });
});
