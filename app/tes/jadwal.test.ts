import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { bacaJadwal, singkatNama, tabelDariTeks, type BarisJadwal } from '../src/aturan/bacaJadwal';
import { bisaBatal, lengkap, simpanRencana, susunRencana, type BarisLengkap } from '../src/data/jadwal';
import { bacaSemua, DbTodu, ubah } from '../src/data/db';

const baca = (teks: string) => bacaJadwal(tabelDariTeks(teks));
const ringkas = (d: BarisJadwal[]) => d.map(b => [b.nama, b.hari, b.mulai && b.selesai ? `${b.mulai}-${b.selesai}` : b.mulai, b.ruang]);
const tab = (...baris: string[]) => baris.map(b => b.replace(/ \/ /g, '\t')).join('\n');

/** 12 matkul karangan. */
const DUA_BELAS = [
  ['Jarkom', 'Senin', '07.30-09.10', 'Gd.B-201'], ['Prak Jarkom', 'Senin', '13.00-14.40', 'Laboratorium Komputer'], ['IMK', 'Selasa', '08.00-09.40', 'Gd.A-104'],
  ['KAI', 'Selasa', '10.00-11.40', 'Gd.C-302'], ['MSPD', 'Selasa', '13.00-14.40', 'Gd.C-305'], ['PSTI', 'Rabu', '09.00-11.30', 'Gd.A-210'],
  ['SPK', 'Rabu', '13.00-14.40', 'Gd.C-302'], ['Prak RKPL', 'Rabu', '15.00-16.40', 'Laboratorium Pemrograman'], ['RKPL', 'Kamis', '10.00-11.40', 'Gd.A-104'],
  ['Etprof', 'Jumat', '08.00-09.40', 'Gd.A-210'], ['Kapsel', 'Jumat', '13.30-15.10', 'Gd.C-305'], ['SIMB', 'Sabtu', '09.00-10.40', 'Gd.B-108'],
];
const HARI = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARAPAN = DUA_BELAS.map(([n, h, j, r]) => [n, HARI.indexOf(h), j, r]);

describe('membaca tabel jadwal', () => {
  it('12 matkul, dalam bentuk tabel yang berbeda-beda', () => {
    const bentuk: Record<string, string> = {
      'kolom terpisah': ['No\tKode\tMata Kuliah\tSKS\tKelas\tHari\tJam\tRuang\tDosen', ...DUA_BELAS.map((d, n) => `${n + 1}\t12419${n}3\t${d[0]}\t3\tA\t${d[1]}\t${d[2]}\t${d[3]}\tDr. Budi Santoso, M.Kom`)].join('\n'),
      'hari dan jam satu kolom': ['Kode MK\tNama MK\tJadwal\tRuangan', ...DUA_BELAS.map((d, n) => `IF${n}01\t${d[0]}\t${d[1]}, ${d[2].replace(/\./g, ':').replace('-', ' - ')} WIB\t${d[3]}`)].join('\n'),
      'jam mulai dan selesai terpisah': ['Hari\tMulai\tSelesai\tMatakuliah\tRuang', ...DUA_BELAS.map(d => `${d[1]}\t${d[2].split('-').map(j => j.replace('.', ':') + ':00').join('\t')}\t${d[0]}\t${d[3]}`)].join('\n'),
      'tanpa judul kolom': DUA_BELAS.map((d, n) => `${n + 1}\tIF-${n}21\t${d[0]}\t3 SKS\t${d[1]} ${d[2]}\t${d[3]}`).join('\n'),
      'dipisah spasi': DUA_BELAS.map(d => d.join('   ').replace(/(\w+) {3}(\d)/, '$1 $2')).join('\n'),
      'satu spasi saja': DUA_BELAS.map(d => d.join(' ')).join('\n'),
      'tiap sel satu baris': DUA_BELAS.map(d => d.join('\n')).join('\n'),
      'sel terpotong baris baru': DUA_BELAS.map((d, n) => `${n + 1}\t${d[0]}\t${d[1]}\n${d[2]}\t${d[3]}`).join('\n'),
    };
    for (const [nama, teks] of Object.entries(bentuk)) expect(ringkas(baca(teks)), nama).toEqual(HARAPAN);
  });

  it('judul nama yang berada di atas kolom kelas', () => {
    const isi = (susun: (d: string[], n: number) => string[], judul?: string[]) => [...(judul ? [judul] : []), ...DUA_BELAS.map(susun)];
    const bentuk: Record<string, string[][]> = {
      'satu judul untuk kelas dan nama': isi((d, n) => [`${n + 1}`, 'SI21', d[0], '3', `${d[1]} ${d[2]}`, d[3], `Dosen ${'ABCDEFGHIJKL'[n]}a`], ['No', 'Mata Kuliah', '', 'SKS', 'Jadwal', 'Ruang', 'Dosen']),
      'satu judul untuk kode dan nama': isi((d, n) => [`IF${n}01`, d[0], d[1], d[2], d[3]], ['Mata Kuliah', '', 'Hari', 'Jam', 'Ruang']),
      'nama kelas sebelum nama matkul': isi(d => [d[1], d[2], 'SI21', d[0], d[3]], ['Hari', 'Jam', 'Nama', 'Matakuliah', 'Ruang']),
      'nama kelas berupa kata': isi(d => [d[1], d[2], 'Reguler', d[0], d[3]], ['Hari', 'Jam', 'Nama', 'Matakuliah', 'Ruang']),
      'kelas menempel di hari, tanpa judul': isi((d, n) => [`${n + 1}`, `SI21 ${d[1]}, ${d[2]}`, d[0], d[3]]),
      'kelas dan SKS satu sel, tanpa judul': isi((d, n) => [`${n + 1}`, 'SI21 (3 SKS)', d[0], `${d[1]} ${d[2]}`, d[3]]),
      'nama sesudah jam, tanpa judul': isi(d => [d[1], d[2], d[0], d[3]]),
    };
    for (const [nama, tabel] of Object.entries(bentuk)) {
      expect(ringkas(bacaJadwal(tabel)), nama).toEqual(HARAPAN);
      expect(ringkas(baca(tabel.map(b => b.join('\t')).join('\n'))), `${nama}, teks`).toEqual(HARAPAN);
    }
    // Tabel yang isinya memang satu matkul saja tidak ikut diganti.
    expect(baca(['Mata Kuliah\tHari\tJam\tRuang', ...['Senin', 'Selasa', 'Rabu', 'Kamis'].map(h => `Kalkulus\t${h}\t07.30-09.15\tA1`)].join('\n')).map(b => b.nama)).toEqual(Array(4).fill('Kalkulus'));
  });

  it('satu matkul dengan dua pertemuan', () => {
    const dua = [['Kalkulus', 1, '07.30-09.15', 'A1'], ['Kalkulus', 3, '10.00-11.45', 'B2']];
    expect(ringkas(baca(tab('Mata Kuliah / Jadwal / Dosen', 'Kalkulus / Senin 07.30-09.15 A1; Rabu 10.00-11.45 B2 / Prof. Ani')))).toEqual(dua);
    expect(ringkas(baca(tab('Mata Kuliah / Hari / Jam / Ruang', 'Kalkulus / Senin / 07.30-09.15 / A1', ' / Rabu / 10.00-11.45 / B2')))).toEqual(dua);
    expect(ringkas(bacaJadwal([['Mata Kuliah', 'Hari', 'Jam', 'Ruang'], ['Kalkulus', 'Senin\nRabu', '07.30-09.15\n10.00-11.45', 'A1\nB2']]))).toEqual(dua);
  });

  it('yang tidak terbaca tetap muncul dengan bagian yang kosong', () => {
    const d = baca('Jarkom   Senin 07.30-09.15   Gd.B-201\nMSPD   Jumat sore   Gd.C-305\nIMK   Kamis 13.00   Gd.A-210\nKAI   Rabu 09.00-08.00   Gd.A-104');
    expect(ringkas(d)).toEqual([['Jarkom', 1, '07.30-09.15', 'Gd.B-201'], ['MSPD', 5, null, 'Gd.C-305'], ['IMK', 4, '13.00', 'Gd.A-210'], ['KAI', 3, '09.00', 'Gd.A-104']]);
    expect(d.map(lengkap)).toEqual([true, false, false, false]);
    expect(d[1].asal).toBe('MSPD   Jumat sore   Gd.C-305');
    expect(ringkas(baca(tab('No / Kode / Mata Kuliah / SKS / Jadwal', '1 / IF101 / Kerja Praktik / 2 / -', 'Total / / / 20 / ')))).toEqual([['Kerja Praktik', null, null, '']]);
  });

  it('teks lain di sekitar tabel diabaikan', () => {
    expect(ringkas(baca(tab('Kartu Rencana Studi', 'Semester Gasal 2026/2027', 'No / Mata Kuliah / SKS / Hari / Jam / Ruang', '1 / Jaringan Komputer / 3 / Jum\'at / 07:30 - 09:15 / Ruang: Gd.B-201', 'Total SKS / 3')))).toEqual([['Jaringan Komputer', 5, '07.30-09.15', 'Gd.B-201']]);
    expect(baca('halo\nini bukan jadwal')).toEqual([]);
    expect(baca('')).toEqual([]);
  });

  it('nama huruf besar, kode, dan kelas dirapikan', () => {
    const satu = (nama: string) => baca(`${nama}\tSenin\t07.30-09.15\tA1`)[0].nama;
    expect(['JARINGAN KOMPUTER', 'IF1234 - Basis Data II', 'REKAYASA DAN KONSTRUKSI PERANGKAT LUNAK (SI-A)', 'MSPD', 'Statistika (3 SKS)', 'Selular dan Kamera'].map(satu))
      .toEqual(['Jaringan Komputer', 'Basis Data II', 'Rekayasa dan Konstruksi Perangkat Lunak', 'MSPD', 'Statistika', 'Selular dan Kamera']);
  });

  it('singkatan', () => {
    expect(['Jaringan Komputer', 'Praktikum Jaringan Komputer', 'Interaksi Manusia dan Komputer', 'Kapita Selekta', 'Basis Data II', 'Statistika', 'MSPD'].map(singkatNama))
      .toEqual(['Jarkom', 'Prak Jarkom', 'IMK', 'Kapsel', 'Basdat II', 'Statistika', 'MSPD']);
  });
});

describe('menyimpan dan menempel ulang', () => {
  const semua = (ganti: Record<string, string[]> = {}) => baca(DUA_BELAS.map(d => (ganti[d[0]] ?? d).join('\t')).join('\n')).filter(lengkap) as BarisLengkap[];
  let n = 0;
  async function terisi() {
    const db = new DbTodu(`jadwal-${++n}`);
    await simpanRencana(db, susunRencana({ matkul: [], jadwal: [] }, semua().map(b => ({ ...b, pretest: b.nama === 'Prak Jarkom' }))), []);
    return db;
  }

  it('12 matkul tersimpan, dan menempel tabel yang sama tidak mengubah apa pun', async () => {
    const isi = await bacaSemua(await terisi());
    expect([isi.matkul.length, isi.jadwal.length, isi.matkul.filter(m => m.pretest).map(m => m.singkatan)]).toEqual([12, 12, ['Prak Jarkom']]);
    expect(susunRencana(isi, semua())).toMatchObject({ perubahan: [], tetap: 12 });
  });

  it('hanya yang berubah yang ditunjukkan dan disimpan, pre-test dan singkatan tetap', async () => {
    const db = await terisi(), awal = await bacaSemua(db);
    const id = (s: string) => awal.matkul.find(m => m.singkatan === s)!.id;
    await ubah(db.matkul, id('IMK'), { nama: 'Interaksi Manusia dan Komputer', singkatan: 'HCI' });
    const r = susunRencana(await bacaSemua(db), semua({ MSPD: ['MSPD', 'Sabtu', '13.00-14.40', 'Gd.C-305'], 'Prak Jarkom': ['Prak Jarkom', 'Senin', '15.30-17.10', 'Laboratorium Komputer'], KAI: ['KAI', 'Selasa', '10.00-11.40', 'Gd.A-206'] }));
    expect(r.perubahan.map(p => [p.nama, p.jenis, p.teks])).toEqual([['Prak Jarkom', 'jam', 'Jam jadi 15.30-17.10'], ['KAI', 'ruang', 'Ruang jadi Gd.A-206'], ['MSPD', 'hari', 'Pindah dari Selasa ke Sabtu']]);
    expect(r.tetap).toBe(9);
    await simpanRencana(db, r, []);
    const akhir = await bacaSemua(db);
    expect(akhir.matkul.map(m => [m.id, m.singkatan, m.pretest]).sort()).toEqual(awal.matkul.map(m => [m.id, m.singkatan === 'IMK' ? 'HCI' : m.singkatan, m.pretest]).sort());
    expect(akhir.jadwal.find(j => j.matkulId === id('MSPD'))).toMatchObject({ hari: 6, mulai: '13.00' });
  });

  it('menempel ulang mengganti jadwal yang dulu terbaca sebagai satu matkul', async () => {
    const db = new DbTodu(`jadwal-${++n}`);
    await simpanRencana(db, susunRencana({ matkul: [], jadwal: [] }, semua().slice(0, 11).map(b => ({ ...b, nama: 'SI21' }))), []);
    const salah = await bacaSemua(db);
    expect([salah.matkul.length, salah.jadwal.length]).toEqual([1, 11]);
    await simpanRencana(db, susunRencana(salah, semua()), ['SI21']);
    const isi = await bacaSemua(db);
    expect(isi.matkul.map(m => m.nama).sort()).toEqual(DUA_BELAS.map(d => d[0]).sort());
    expect(isi.jadwal.map(j => isi.matkul.find(m => m.id === j.matkulId)!.nama).sort()).toEqual(DUA_BELAS.map(d => d[0]).sort());
  });

  it('matkul baru dan yang hilang, lalu semuanya dibatalkan', async () => {
    const db = await terisi(), awal = await bacaSemua(db);
    const r = susunRencana(awal, semua({ Kapsel: ['Data Mining', 'Kamis', '13.00-14.45', 'Gd.B-103'] }));
    expect(r.perubahan.map(p => [p.nama, p.teks])).toEqual([['Data Mining', 'Matkul baru, Kamis 13.00-14.45'], ['Kapsel', 'Tidak ada di jadwal baru']]);
    const batal = await bisaBatal(db, [db.matkul, db.jadwal], () => simpanRencana(db, r, awal.matkul.map(m => m.singkatan)));
    expect((await bacaSemua(db)).matkul.map(m => m.singkatan)).toContain('Datmin');
    const jarkom = awal.matkul.find(m => m.singkatan === 'Jarkom')!;
    await ubah(db.matkul, jarkom.id, { singkatan: 'Dari HP' });
    await batal();
    const akhir = await bacaSemua(db), nama = akhir.matkul.map(m => m.singkatan);
    expect([nama.length, nama.includes('Kapsel'), nama.includes('Datmin'), nama.includes('Dari HP'), akhir.jadwal.length]).toEqual([12, true, false, true, 12]);
  });
});
