import { describe, expect, it, vi } from 'vitest';
import { bacaKelas, permintaanJadwal, rapikanKelas } from '../supabase/functions/ai/jadwal';
import { gabungJadwal, tanpaDataPribadi, type BarisJadwal } from '../src/aturan/bacaJadwal';

const b = (nama: string, hari: number | null, mulai: string | null, selesai: string | null, ruang = '', asal = ''): BarisJadwal => ({ nama, hari, mulai, selesai, ruang, asal });

describe('jawaban Gemini', () => {
  const k = (isi: object) => ({ nama: 'MSPD', hari: 'Jumat', mulai: '15.00', selesai: '16.40', ruang: 'Gd.C-305', asal: 'MSPD Jumat', ...isi });
  it('dirapikan, dan yang tidak masuk akal dikosongkan', () => {
    expect(rapikanKelas({ kelas: [k({}), k({ hari: 'Senin', mulai: '8:00', selesai: '09:40' }), k({ hari: 'tidak tertulis', mulai: 'sore', selesai: '' }), k({ hari: 'Rabu', mulai: '10.00', selesai: '08.00' }), k({ nama: ' ' }), k({})] }))
      .toEqual([b('MSPD', 5, '15.00', '16.40', 'Gd.C-305', 'MSPD Jumat'), b('MSPD', 1, '08.00', '09.40', 'Gd.C-305', 'MSPD Jumat'), b('MSPD', null, null, null, 'Gd.C-305', 'MSPD Jumat'), b('MSPD', 3, '10.00', null, 'Gd.C-305', 'MSPD Jumat')]);
    for (const aneh of [null, {}, 'teks', { kelas: 'x' }]) expect(() => rapikanKelas(aneh)).toThrow('tidak sesuai');
  });

  it('gambar dikirim lewat alamatnya, dan nomor telepon di teks dibuang', async () => {
    const panggil = vi.fn(async (_: unknown) => ({ kelas: [] }) as unknown);
    expect(await bacaKelas({ teks: '', berkas: [{ uri: 'https://x/files/a', mime: 'image/jpeg' }] }, panggil)).toEqual([]);
    expect(JSON.stringify(panggil.mock.calls[0][0])).toContain('"type":"image","uri":"https://x/files/a","mime_type":"image/jpeg"');
    expect(JSON.stringify(permintaanJadwal({ teks: 'Jarkom Senin 08.00, tanya 081234567890', berkas: [] }).input)).toContain('[nomor dihapus]');
  });
});

describe('menggabungkan dengan yang sudah terbaca', () => {
  const JARKOM = b('Jarkom', 1, '08.00', '09.40', 'Gd.B-201'), MSPD = b('MSPD', 5, null, null, 'Gd.C-305', 'MSPD   Jumat sore   Gd.C-305');

  it('hanya bagian yang kosong yang diisi', () => {
    expect(gabungJadwal([JARKOM, MSPD], [b('Jarkom', 1, '08.00', '09.40', 'SALAH'), b('MSPD', 5, '15.00', '16.40', 'SALAH')])).toEqual({ baris: [JARKOM, { ...MSPD, mulai: '15.00', selesai: '16.40' }], terisi: 1, baru: 0 });
  });

  it('yang sudah lengkap tidak pernah diganti, walaupun Gemini membacanya lain', () => {
    expect(gabungJadwal([JARKOM], [b('Jaringan Komputer', 1, '08.00', '10.00', 'Lab')])).toEqual({ baris: [JARKOM], terisi: 0, baru: 0 });
  });

  it('kalau Gemini juga tidak tahu jamnya, barisnya tetap menunggu diisi', () => {
    expect(gabungJadwal([JARKOM, MSPD], [b('MSPD', 5, null, null, 'Gd.C-305')])).toEqual({ baris: [JARKOM, MSPD], terisi: 0, baru: 0 });
  });

  it('singkatan dan nama lengkap dianggap matkul yang sama', () => {
    const imk = b('IMK', 5, null, null);
    expect(gabungJadwal([imk], [b('INTERAKSI MANUSIA DAN KOMPUTER', 5, '13.30', '15.10', 'Ruang Gd.A-210')]).baris).toEqual([{ ...imk, mulai: '13.30', selesai: '15.10', ruang: 'Gd.A-210' }]);
  });

  it('hari yang bertentangan tidak dipakai, dan kelas baru ditambahkan hanya kalau lengkap', () => {
    const r = gabungJadwal([JARKOM, MSPD], [b('MSPD', 2, '10.00', '11.45'), b('KAI', 4, '08.00', '09.40', 'Gd.A-104'), b('SPK', 3, null, null)]);
    expect(r).toEqual({ baris: [JARKOM, MSPD, b('KAI', 4, '08.00', '09.40', 'Gd.A-104')], terisi: 0, baru: 1 });
  });

  it('beberapa screenshot yang tumpang tindih tidak menggandakan kelas', () => {
    const potong = b('Jaringan Komputer', 1, null, null), r = gabungJadwal([], [JARKOM, potong, b('KAI', 4, '08.00', '09.40'), b('JARKOM', 1, '08.00', '09.40', 'Gd.B-201'), b('Jarkom', 3, '10.00', '11.45'), b('SPK', 3, '12.50', null)]);
    expect(r.baris.map(x => [x.nama, x.hari, x.mulai])).toEqual([['Jarkom', 1, '08.00'], ['KAI', 4, '08.00'], ['Jarkom', 3, '10.00'], ['SPK', 3, '12.50']]);
  });

  it('dari nol, semuanya masuk termasuk yang belum lengkap', () => {
    expect(gabungJadwal([], [JARKOM, b('SPK', 3, null, null)])).toMatchObject({ terisi: 0, baru: 2 });
  });
});

it('data diri di sekitar tabel dibuang sebelum dikirim', () => {
  const t = tanpaDataPribadi('Nama : Budi\nNIM 124220001\nDosen Wali: Siti\n1 Jarkom Senin 08.00-09.40 Gd.B-201\nSPK Rabu 12.50 124220001 budi@kampus.ac.id');
  expect(t).toBe('1 Jarkom Senin 08.00-09.40 Gd.B-201\nSPK Rabu 12.50 [nomor] [email]');
});
