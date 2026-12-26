import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { bacaAnggota, bagiLangkah, kapasitasHarian, keadaanProjek, ketDeadline, pakaiKapasitas, tanggalLangkahBaru, urutProjek, type DataProjek, type LangkahDibagi, type Ukuran } from '../src/aturan/projek';
import { TEMPLATE } from '../src/aturan/template';
import { keDate, tambahHari } from '../src/aturan/waktu';
import { bacaSemua, DbTodu, tambah, type Jadwal, type Langkah, type Matkul, type Projek, type Tugas } from '../src/data/db';
import { bagiUlang, hapusProjek, simpanProjek, tambahLangkah, tandaiSelesai, ubahProjek } from '../src/data/projek';

/** Jadwal di brief: Senin sedang, Selasa dan Rabu padat, Kamis longgar, Jumat sedang, Sabtu longgar. */
const KULIAH: [string, number, string, string, boolean?][] = [
  ['Jarkom', 1, '07.30', '09.15'], ['Prak Jarkom', 1, '15.30', '17.30', true], ['PSTI', 2, '07.30', '10.00'], ['SIMB', 2, '10.00', '11.45'], ['Etprof', 2, '12.30', '14.15'],
  ['RKPL', 3, '07.30', '09.15'], ['SPK', 3, '12.30', '14.15'], ['Prak RKPL', 3, '15.30', '17.30', true], ['KAI', 4, '07.30', '09.15'], ['IMK', 5, '13.00', '14.45'], ['MSPD', 5, '15.30', '17.15'], ['Kapsel', 6, '11.30', '13.15'],
];
const matkul = KULIAH.map(([s, , , , pretest]) => ({ id: s, singkatan: s, nama: s, pretest: !!pretest })) as Matkul[];
const jadwal = KULIAH.map(([s, hari, mulai, selesai]) => ({ id: `j-${s}`, matkulId: s, hari, mulai, selesai, ruang: '' })) as Jadwal[];
const tugas = (tanggal: string, lain: object = {}) => ({ id: `t-${tanggal}`, nama: 't', tanggal, jam: null, selesaiPada: null, ...lain }) as unknown as Tugas;
/** Tugas di brief yang deadline-nya jatuh sebelum 21 Januari. */
const TUGAS = ['2027-01-04', '2027-01-06', '2027-01-11', '2027-01-19'].map(t => tugas(t));
const data = (lain: object = {}): DataProjek => ({ matkul, jadwal, pertemuan: [], kesibukan: [], tugas: [], kemunculan: [], akhirSemester: null, projek: [], langkah: [], ...lain }) as unknown as DataProjek;
const l = (id: string, ukuran: Ukuran, tanggal: string | null, lain: Partial<Langkah> = {}) => ({ id, projekId: 'p', urutan: 0, tahap: 'A', nama: id, ukuran, tanggal, anggota: null, selesaiPada: null, ...lain }) as Langkah;
const p = (id: string, deadline: string, lain: Partial<Projek> = {}) => ({ id, nama: id, deadline, ...lain }) as Projek;
const poin = (d: DataProjek, dari: string, sampai: string) => [...kapasitasHarian(d, dari, sampai).values()];

describe('kapasitas harian', () => {
  it('mengikuti kesibukan, dikurangi pre-test besoknya dan deadline tugas hari itu', () => {
    // Senin sampai Minggu. Selasa padat dan besoknya ada pre-test Prak RKPL, jadi habis.
    expect(poin(data(), '2027-01-04', '2027-01-10')).toEqual([2, 0, 1, 3, 2, 3, 0]);
    expect(poin(data({ tugas: TUGAS }), '2027-01-04', '2027-01-10')).toEqual([1, 0, 0, 3, 2, 3, 0]);
  });

  it('pilihan pengguna, kelas yang diliburkan, dan tugas mingguan ikut dihitung', () => {
    expect(poin(data({ kesibukan: [{ id: 'hari-4', nilai: 'padat' }, { id: '2027-01-09', nilai: 'libur' }] }), '2027-01-07', '2027-01-09')).toEqual([1, 2, 0]);
    expect(poin(data({ pertemuan: [{ id: 'j-Prak RKPL_2027-01-06', libur: true, mulai: null, selesai: null, ruang: null }] }), '2027-01-05', '2027-01-06')).toEqual([1, 2]);
    const mingguan = [tugas('2027-01-07', { id: 'm', ulangi: true })];
    expect(poin(data({ tugas: mingguan }), '2027-01-14', '2027-01-14')).toEqual([2]);
    expect(poin(data({ tugas: mingguan, akhirSemester: '2027-01-10' }), '2027-01-14', '2027-01-14')).toEqual([3]);
    expect(poin(data({ tugas: mingguan, kemunculan: [{ id: 'm_2027-01-14', tugasId: 'm', tanggal: '2027-01-14', dilewati: true }] }), '2027-01-14', '2027-01-14')).toEqual([3]);
    expect(poin(data({ tugas: [tugas('2027-01-07', { selesaiPada: 1 })] }), '2027-01-07', '2027-01-07')).toEqual([3]);
  });

  it('tanpa jadwal kuliah semua hari kerja dianggap longgar', () => {
    expect(poin(data({ jadwal: [] }), '2027-01-08', '2027-01-11')).toEqual([3, 3, 0, 3]);
  });

  it('langkah yang tidak muat sehari dibagi ke hari sebelumnya', () => {
    const kap = new Map([['2027-01-06', 1], ['2027-01-07', 3], ['2027-01-08', 2]]);
    const { sisa, lebih } = pakaiKapasitas(kap, [{ tanggal: '2027-01-08', ukuran: 3 }, { tanggal: '2027-01-07', ukuran: 2 }]);
    expect([[...sisa.values()], lebih]).toEqual([[1, 0, 0], 0]);
    expect(pakaiKapasitas(kap, [{ tanggal: '2027-01-06', ukuran: 3 }]).lebih).toBe(2);
  });
});

/** Projek akhir RKPL dari brief: 19 poin, 12 milik sendiri. */
const RKPL: LangkahDibagi[] = ([[1, null], [2, null], [1, null], [2, 'Dito'], [2, null], [2, 'Dito'], [3, null], [2, 'Dito'], [3, null], [1, 'Dito']] as [Ukuran, string | null][]).map(([ukuran, anggota]) => ({ ukuran, anggota }));

describe('membagi langkah', () => {
  it('contoh di brief: bagianmu butuh 12 poin, tersedia 27 poin', () => {
    const h = bagiLangkah(data({ tugas: TUGAS }), RKPL, '2027-01-21', '2026-12-31');
    expect([h.butuh, h.tersedia]).toEqual([12, 27]);
    expect(h.tanggal[0]).toBe('2027-01-01');
    expect(h.tanggal.at(-1)).toBe('2027-01-20');
    expect([...h.tanggal].sort()).toEqual(h.tanggal);
    expect(h.tanggal.some(t => keDate(t).getDay() === 0)).toBe(false);
  });

  it('kapasitas kurang tetap diberi tanggal sampai H-1, dan jumlah kurangnya terlihat', () => {
    const h = bagiLangkah(data(), RKPL, '2027-01-08', '2027-01-04');
    expect([h.butuh, h.tersedia]).toEqual([12, 4]);
    expect(h.tanggal.every(t => t >= '2027-01-05' && t <= '2027-01-07')).toBe(true);
  });

  it('tanpa kapasitas sama sekali, langkahnya disebar ke semua hari kerja dan tidak menumpuk di hari terakhir', () => {
    const hari = ['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09'], penuh = data({ kesibukan: hari.map(id => ({ id, nilai: 'padat' })), tugas: hari.map(t => tugas(t)) });
    const h = bagiLangkah(penuh, Array.from({ length: 10 }, () => ({ ukuran: 1 as const, anggota: null })), '2027-01-11', '2027-01-04');
    expect([h.butuh, h.tersedia]).toEqual([10, 0]);
    expect(h.tanggal).toEqual(hari.flatMap(t => [t, t]));
  });

  it('deadline besok atau hari ini tidak membuat tanggal yang sudah lewat', () => {
    for (const d of ['2027-01-04', '2027-01-05']) expect(bagiLangkah(data(), RKPL, d, '2027-01-04')).toMatchObject({ tersedia: 0, tanggal: RKPL.map(() => '2027-01-04') });
    // Deadline Senin, jadi hanya tersisa hari Minggu.
    expect(new Set(bagiLangkah(data(), RKPL, '2027-01-11', '2027-01-09').tanggal)).toEqual(new Set(['2027-01-10']));
  });

  it('tanggal yang dipilih pengguna tidak digeser, dan kapasitasnya tidak dipakai langkah lain', () => {
    const isi: LangkahDibagi[] = [{ ukuran: 3, anggota: null, tanggal: '2027-01-07' }, { ukuran: 2, anggota: null }];
    expect(bagiLangkah(data(), isi, '2027-01-09', '2027-01-05')).toEqual({ tanggal: ['2027-01-07', '2027-01-08'], butuh: 5, tersedia: 6 });
  });

  it('langkah tambahan ditaruh di hari pertama yang masih muat', () => {
    const d = data({ projek: [p('p', '2027-01-21')], langkah: [l('a', 2, '2027-01-07'), l('b', 2, '2027-01-08')] });
    expect(tanggalLangkahBaru(d, { ukuran: 1, anggota: null }, '2027-01-07', '2027-01-21', '2027-01-04')).toBe('2027-01-07');
    expect(tanggalLangkahBaru(d, { ukuran: 2, anggota: null }, '2027-01-07', '2027-01-21', '2027-01-04')).toBe('2027-01-09');
    expect(tanggalLangkahBaru(d, { ukuran: 3, anggota: 'Dito' }, '2027-01-07', '2027-01-21', '2027-01-04')).toBe('2027-01-07');
    expect(tanggalLangkahBaru(d, { ukuran: 1, anggota: null }, null, '2027-01-04', '2027-01-04')).toBe('2027-01-04');
  });

  it('tanda selesai A4: beberapa projek sekaligus tidak pernah melebihi kapasitas harian', () => {
    // Acak tetapi selalu sama tiap dijalankan.
    let benih = 7;
    const acak = (n: number) => { benih = (benih * 48271) % 2147483647; return benih % n; };
    let diuji = 0;
    for (let putaran = 0; putaran < 400; putaran++) {
      const hariIni = tambahHari('2027-01-04', acak(14)), besok = tambahHari(hariIni, 1), d = data({ tugas: Array.from({ length: acak(8) }, () => tugas(tambahHari(hariIni, acak(40)))), kesibukan: acak(3) ? [] : [{ id: `hari-${1 + acak(6)}`, nilai: 'libur' }] });
      for (let n = 0; n < 2 + acak(3); n++) {
        const deadline = tambahHari(hariIni, 5 + acak(40)), isi: LangkahDibagi[] = Array.from({ length: 1 + acak(12) }, () => ({ ukuran: (1 + acak(3)) as Ukuran, anggota: acak(3) ? null : 'Dito' }));
        const h = bagiLangkah(d, isi, deadline, hariIni);
        expect(h.tanggal.every((t, i) => t >= besok && t < deadline && (!i || t >= h.tanggal[i - 1]))).toBe(true);
        if (h.butuh > h.tersedia) continue;
        d.projek.push(p(`p${n}`, deadline));
        d.langkah.push(...isi.map((x, i) => l(`${n}-${i}`, x.ukuran, h.tanggal[i], { projekId: `p${n}`, anggota: x.anggota })));
        const milikku = d.langkah.filter(x => !x.anggota) as { tanggal: string; ukuran: number }[];
        expect(pakaiKapasitas(kapasitasHarian(d, besok, tambahHari(hariIni, 60)), milikku).lebih).toBe(0);
        if (d.projek.length > 1) diuji++;
      }
    }
    expect(diuji).toBeGreaterThan(200);
  });
});

describe('keadaan projek', () => {
  const MSPD = [l('a', 1, '2026-12-26', { urutan: 0, selesaiPada: 1 }), l('b', 2, '2026-12-28', { urutan: 1, selesaiPada: 1 }), l('c', 2, '2026-12-31', { urutan: 2, selesaiPada: 1 }), l('d', 2, '2027-01-02', { urutan: 3, anggota: 'Dito' }), l('e', 2, '2027-01-08', { urutan: 4, anggota: 'Dito' }), l('f', 2, '2027-01-13', { urutan: 5, anggota: 'Dito' }), l('g', 1, '2027-01-15', { urutan: 6, anggota: 'Dito' })];

  it('sama dengan angka di desain: Survei MSPD 42%, waktu berjalan 43%, ketinggalan 1 langkah', () => {
    const k = keadaanProjek(p('p', '2027-01-16'), MSPD, '2027-01-04');
    expect([k.persen, k.waktu, k.sisaHari, k.status, k.berikutnya?.id, k.poin]).toEqual([42, 43, 12, 'Ketinggalan 1 langkah', 'd', 12]);
    expect(ketDeadline(p('p', '2027-01-16'), k, '2027-01-04')).toBe('Sab 16 Jan, 12 hari lagi');
  });

  it('selesai lebih cepat, lewat deadline, dan tanpa langkah', () => {
    const beres = MSPD.map(x => ({ ...x, selesaiPada: new Date(2027, 0, 4, 9).getTime() })), k = keadaanProjek(p('p', '2027-01-16'), beres, '2027-01-04');
    expect([k.persen, k.status, k.berikutnya, ketDeadline(p('p', '2027-01-16'), k, '2027-01-04')]).toEqual([100, 'Selesai', null, 'Sen 4 Jan, 12 hari lebih cepat']);
    expect(keadaanProjek(p('p', '2027-01-03'), [l('a', 1, null)], '2027-01-04')).toMatchObject({ status: 'Lewat deadline', bermasalah: true, waktu: 100 });
    expect(keadaanProjek(p('p', '2027-01-16'), [], '2027-01-04')).toMatchObject({ status: 'Belum ada langkah', persen: 0, selesai: false });
    // Satu langkah kecil yang tersisa tidak dibulatkan jadi 100%.
    expect(keadaanProjek(p('p', '2027-01-16'), [...Array.from({ length: 99 }, (_, n) => l(`x${n}`, 3, null, { selesaiPada: 1 })), l('y', 1, null)], '2027-01-04').persen).toBe(99);
  });

  it('urutan: yang ketinggalan, deadline terdekat, lalu yang selesai', () => {
    const projek = [p('beres', '2027-01-01'), p('jauh', '2027-02-01'), p('dekat', '2027-01-10'), p('telat', '2027-03-01')];
    const langkah = [l('1', 1, '2027-01-01', { projekId: 'beres', selesaiPada: 1 }), l('2', 1, '2027-01-20', { projekId: 'jauh' }), l('3', 1, '2027-01-08', { projekId: 'dekat' }), l('4', 1, '2027-01-02', { projekId: 'telat' })];
    expect(urutProjek(projek, langkah, '2027-01-04').map(x => x.projek.id)).toEqual(['telat', 'dekat', 'jauh', 'beres']);
  });

  it('nama anggota', () => {
    expect(['Dito', 'Dito, Rani dan  Budi ', 'aku, Dito, Dito', ' , '].map(bacaAnggota)).toEqual([['Dito'], ['Dito', 'Rani', 'Budi'], ['Dito'], []]);
  });

  it('template: diawali kata kerja, langkah pertama ringan, dan punya langkah pengumpulan', () => {
    for (const { nama, langkah } of Object.values(TEMPLATE)) {
      expect(langkah[0].ukuran, nama).toBe(1);
      expect(langkah.at(-1)!.nama.toLowerCase(), nama).toContain('kumpulkan');
      expect(new Set(langkah.map(x => x.nama)).size, nama).toBe(langkah.length);
    }
  });
});

describe('menyimpan projek', () => {
  let n = 0;
  const HARI_INI = '2027-01-04';
  async function buat(langkah: [Ukuran, string | null, string][] = [[1, null, '2027-01-04'], [2, 'Dito', '2027-01-07'], [3, null, '2027-01-09']]) {
    const db = new DbTodu(`projek-${++n}`);
    const { id, batal } = await simpanProjek(db, { nama: 'RKPL', deadline: '2027-01-21', anggota: ['Dito'] }, langkah.map(([ukuran, anggota, tanggal], i) => ({ tahap: i < 2 ? 'Rencana' : 'Bangun', nama: `l${i}`, ukuran, anggota, tanggal })));
    const baca = async () => { const d = await bacaSemua(db); return { ...d, urut: d.langkah.sort((a, b) => a.urutan - b.urutan) }; };
    return { db, id, batal, baca };
  }

  it('tersimpan bersama langkahnya, dan bisa dibatalkan', async () => {
    const { batal, baca } = await buat(), d = await baca();
    expect([d.projek[0].nama, d.projek[0].mulai, d.urut.map(x => x.nama)]).toEqual(['RKPL', '2027-01-04', ['l0', 'l1', 'l2']]);
    await batal();
    const sisa = await baca();
    expect([sisa.projek.length, sisa.langkah.length]).toEqual([0, 0]);
  });

  it('langkah baru masuk di akhir tahapnya', async () => {
    const { db, id, baca } = await buat();
    await tambahLangkah(db, id, (await baca()).langkah, { tahap: 'Rencana', nama: 'baru', ukuran: 1, anggota: null, tanggal: '2027-01-08' });
    await tambahLangkah(db, id, (await baca()).langkah, { tahap: 'Bangun', nama: 'akhir', ukuran: 1, anggota: null, tanggal: '2027-01-08' });
    expect((await baca()).urut.map(x => x.nama)).toEqual(['l0', 'l1', 'baru', 'l2', 'akhir']);
  });

  it('bagi ulang hanya mengganti yang belum selesai, dan bisa dibatalkan', async () => {
    const { db, baca } = await buat([[1, null, '2026-12-28'], [2, null, '2027-01-02'], [3, null, '2027-01-03']]);
    const awal = await baca();
    await tandaiSelesai(db, [awal.urut[0]], 5);
    const d = await baca(), h = await bagiUlang(db, d, d.projek[0], HARI_INI), jadi = await baca();
    expect([h.jumlah, h.kurang, jadi.urut[0].tanggal]).toEqual([2, 0, '2026-12-28']);
    expect(jadi.urut.slice(1).every(x => x.tanggal! > HARI_INI && x.tanggal! < '2027-01-21')).toBe(true);
    await h.batal();
    expect((await baca()).urut.map(x => x.tanggal)).toEqual(['2026-12-28', '2027-01-02', '2027-01-03']);
  });

  it('ganti nama anggota, keluarkan anggota, dan ganti deadline', async () => {
    const { db, baca } = await buat();
    let d = await baca();
    await ubahProjek(db, d, d.projek[0], { nama: 'RKPL', deadline: '2027-01-21', anggota: ['Dita'] }, HARI_INI);
    d = await baca();
    expect(d.urut.map(x => [x.anggota, x.tanggal])).toEqual([[null, '2027-01-04'], ['Dita', '2027-01-07'], [null, '2027-01-09']]);
    await ubahProjek(db, d, d.projek[0], { nama: 'RKPL', deadline: '2027-01-21', anggota: [] }, HARI_INI);
    d = await baca();
    expect(d.urut.every(x => !x.anggota && x.tanggal! > HARI_INI)).toBe(true);
    // Tanpa jadwal kuliah tiap hari 3 poin. Sampai H-1 hanya ada satu hari, sedangkan yang dibutuhkan 6 poin.
    const { kurang } = await ubahProjek(db, d, d.projek[0], { nama: 'RKPL', deadline: '2027-01-06', anggota: [] }, HARI_INI);
    expect(kurang).toBe(3);
    expect((await baca()).urut.every(x => x.tanggal === '2027-01-05')).toBe(true);
  });

  it('hapus projek ikut menghapus langkahnya saja', async () => {
    const { db, id, baca } = await buat();
    await tambah(db.langkah, { projekId: 'lain', urutan: 0, tahap: 'A', nama: 'lain', ukuran: 1, tanggal: null, anggota: null, selesaiPada: null });
    const batal = await hapusProjek(db, id, (await baca()).langkah);
    expect((await baca()).langkah.map(x => x.nama)).toEqual(['lain']);
    await batal();
    expect((await baca()).langkah.length).toBe(4);
  });
});
