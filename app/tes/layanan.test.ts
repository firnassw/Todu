import { describe, expect, it, vi } from 'vitest';
import { layanan, type Gudang } from '../supabase/functions/ai/layanan';

const KUNCI = 'AIzaRahasiaSekali1234567890_7Qx4', URI = 'https://generativelanguage.googleapis.com/v1beta/files/abc123';
const HASIL = { dikumpulkan: ['Laporan'], tahap: [{ nama: 'Tulis', langkah: ['Catat ketentuan laporan', 'Buat kerangka laporan', 'Tulis bab satu', 'Tulis bab dua', 'Tulis kesimpulan laporan', 'Cek ulang sitasi', 'Kumpulkan laporan'].map(nama => ({ nama, ukuran: 'kecil', untuk: [1], oleh: 'saya' })) }] };
const jawabGemini = (isi: unknown) => Response.json({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(isi) }] }] });

/** Gudang tiruan dengan aturan yang sama seperti fungsi kunci_ai di database. */
function siapkan(awal: Record<string, string> = {}, google: (url: string, o: RequestInit) => Response = () => Response.json({})) {
  const isi = new Map(Object.entries(awal).map(([k, v]) => [k, { kunci: v, dihapus: false }])), nanti: Promise<unknown>[] = [];
  const gudang: Gudang = async (aksi, p, kunci) => {
    const b = isi.get(p);
    if (aksi === 'simpan') { isi.set(p, { kunci: kunci!, dihapus: false }); return kunci!.slice(-4); }
    if (aksi === 'baca') return b && !b.dihapus ? b.kunci : null;
    if (aksi === 'hapus' && b) b.dihapus = true;
    if (aksi === 'buang' && b?.dihapus) isi.delete(p);
    if (aksi === 'pulihkan') { if (b) b.dihapus = false; return b?.kunci.slice(-4) ?? null; }
    return null;
  };
  const ambil = vi.fn(async (url: string, o: RequestInit) => google(url, o)), jalan = layanan({ siapa: async r => /^Bearer (.+)/.exec(r.headers.get('authorization') ?? '')?.[1] ?? null, gudang, ambil: ambil as never, tunda: async () => {}, nanti: k => { nanti.push(k); } });
  const minta = async (aksi: string, badan: unknown = {}, siapa = 'aku') => { const r = await jalan(new Request(`https://x.test/functions/v1/ai/${aksi}`, { method: 'POST', body: JSON.stringify(badan), headers: { authorization: `Bearer ${siapa}`, origin: 'https://localhost' } })), t = await r.text(); return { status: r.status, teks: t, isi: JSON.parse(t) }; };
  return { isi, ambil, minta, jalan, nanti };
}

describe('API key', () => {
  it('dites dulu, lalu disimpan. Yang kembali ke app hanya 4 karakter terakhir', async () => {
    const { isi, ambil, minta } = siapkan(), r = await minta('kunci-simpan', { kunci: ` ${KUNCI}\n` });
    expect(r).toMatchObject({ status: 200, isi: { akhir: '7Qx4' } });
    expect(ambil.mock.calls[0][0]).toContain('/v1beta/models');
    expect(isi.get('aku')!.kunci).toBe(KUNCI);
  });

  it('yang ditolak Gemini tidak menimpa key lama', async () => {
    const { isi, minta } = siapkan({ aku: 'kunci-lama-yang-masih-jalan' }, () => Response.json([{ error: { code: 400, details: [{ reason: 'API_KEY_INVALID' }], message: 'API key not valid.' } }], { status: 400 }));
    expect(await minta('kunci-simpan', { kunci: KUNCI })).toMatchObject({ status: 422, isi: { galat: 'key-salah' } });
    expect((await minta('kunci-simpan', { kunci: 'bukan key' })).isi.galat).toBe('key-salah');
    expect(isi.get('aku')!.kunci).toBe('kunci-lama-yang-masih-jalan');
  });

  it('dihapus bisa dibatalkan, dan yang tidak dibatalkan benar-benar hilang', async () => {
    const a = siapkan({ aku: KUNCI });
    await a.minta('kunci-hapus');
    expect((await a.minta('baca', { nama: 'x' })).isi.galat).toBe('key-kosong');
    await Promise.all(a.nanti);
    expect(a.isi.size).toBe(0);
    expect((await a.minta('kunci-pulihkan')).isi.galat).toBe('key-kosong');
    const b = siapkan({ aku: KUNCI });
    b.isi.get('aku')!.dihapus = true;
    expect((await b.minta('kunci-pulihkan')).isi).toEqual({ akhir: '7Qx4' });
  });

  it('tanpa login ditolak, dan tiap orang hanya memakai key miliknya', async () => {
    const { minta, ambil } = siapkan({ aku: KUNCI });
    expect(await minta('baca', { nama: 'x' }, '')).toMatchObject({ status: 401, isi: { galat: 'sesi' } });
    expect((await minta('baca', { nama: 'x' }, 'orang-lain')).isi.galat).toBe('key-kosong');
    expect(ambil).not.toHaveBeenCalled();
  });

  it('tidak pernah muncul di jawaban, termasuk saat gagal', async () => {
    for (const google of [() => jawabGemini(HASIL), () => { throw new Error(KUNCI); }, () => Response.json({ error: { code: 'invalid', message: 'salah' } }, { status: 400 })]) {
      const { minta } = siapkan({ aku: KUNCI }, google);
      for (const aksi of ['susun', 'baca', 'pecah-lagi', 'berkas-mulai', 'berkas-hapus', 'kunci-pulihkan', 'aneh']) expect((await minta(aksi, { nama: 'x', mime: 'application/pdf', ukuran: 10 })).teks).not.toContain(KUNCI);
    }
  });
});

describe('berkas soal', () => {
  it('app mendapat alamat unggah tanpa key, dan asal app disebut supaya browser diizinkan', async () => {
    const { minta, ambil } = siapkan({ aku: KUNCI }, () => new Response('{}', { headers: { 'x-goog-upload-url': 'https://generativelanguage.googleapis.com/upload/v1beta/files?upload_id=1' } }));
    expect((await minta('berkas-mulai', { mime: 'application/pdf', ukuran: 12_000_000 })).isi.alamat).toContain('upload_id=1');
    expect((ambil.mock.calls[0][1] as RequestInit).headers).toMatchObject({ Origin: 'https://localhost', 'X-Goog-Upload-Header-Content-Length': '12000000' });
    expect((await minta('berkas-mulai', { mime: 'text/html', ukuran: 10 })).isi.galat).toBe('berkas');
    expect((await minta('berkas-mulai', { mime: 'application/pdf', ukuran: 99e6 })).isi.galat).toBe('berkas');
  });

  it('ditunggu sampai siap, dan hanya alamat Gemini yang diterima', async () => {
    let ke = 0;
    const { minta, ambil } = siapkan({ aku: KUNCI }, url => (url.includes('/files/') ? Response.json({ state: ++ke < 3 ? 'PROCESSING' : 'ACTIVE' }) : jawabGemini({ dikumpulkan: ['Laporan'], belumJelas: ['progres'], cara: 'sendiri', bagianDisebut: false })));
    expect((await minta('baca', { nama: 'x', berkas: [{ uri: URI, mime: 'application/pdf' }] })).isi).toEqual({ dikumpulkan: ['Laporan'], belumJelas: ['progres'] });
    expect(ke).toBe(3);
    expect(JSON.parse(ambil.mock.calls.at(-1)![1].body as string).input[0]).toEqual({ type: 'document', uri: URI, mime_type: 'application/pdf' });
    for (const uri of ['https://jahat.test/v1beta/files/abc', `${URI}/../x`, 'file:///etc/passwd']) expect((await minta('baca', { nama: 'x', berkas: [{ uri, mime: 'application/pdf' }] })).isi.galat).toBe('berkas');
  });

  it('yang sudah hilang dari Gemini tidak dikira key salah', async () => {
    const { minta } = siapkan({ aku: KUNCI }, () => Response.json({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'x' } }, { status: 403 }));
    expect((await minta('susun', { nama: 'x', berkas: [{ uri: URI, mime: 'application/pdf' }] })).isi.galat).toBe('berkas');
  });
});

describe('menyusun dan memecah', () => {
  it('bagian yang tidak dikenal tidak diteruskan ke Gemini', async () => {
    const { minta, ambil } = siapkan({ aku: KUNCI }, () => jawabGemini(HASIL));
    const r = await minta('susun', { nama: 'Laporan', soal: 'Buat laporan', poin: 24, jadwal: 'RAHASIA', jawaban: { teman: ['Teman 1'], aneh: 'RAHASIA' } });
    expect(r.isi.hasil.tahap[0].langkah).toHaveLength(7);
    const badan = ambil.mock.calls[0][1].body as string;
    expect(badan).toContain('24 poin');
    expect(badan).not.toContain('RAHASIA');
  });

  it('pecah lagi memberi 3 sampai 5 langkah, dan yang mengulang langkah lain diperbaiki', async () => {
    const L = (...n: string[]) => ({ langkah: n.map(nama => ({ nama, ukuran: 'kecil' })) }), jawaban = [L('Buat halaman login', 'Simpan pesanan ke tabel', 'Tampilkan daftar pesanan'), L('Buat form pemesanan', 'Simpan pesanan ke tabel', 'Tampilkan daftar pesanan')];
    const { minta, ambil } = siapkan({ aku: KUNCI }, () => jawabGemini(jawaban.shift()));
    const r = await minta('pecah-lagi', { projek: 'RKPL', tahap: 'Bangun', langkah: 'Buat fitur pemesanan', ukuran: 'besar', lain: ['Buat halaman login'] });
    expect(r.isi.langkah.map((l: { nama: string }) => l.nama)).toEqual(['Buat form pemesanan', 'Simpan pesanan ke tabel', 'Tampilkan daftar pesanan']);
    expect(ambil.mock.calls[1][1].body).toContain('sudah ada di projeknya');
    expect(JSON.parse(ambil.mock.calls[0][1].body as string).model).toBe('gemini-3.5-flash-lite');
  });

  it('izin lintas asal dijawab tanpa login', async () => {
    const r = await siapkan().jalan(new Request('https://x.test/ai/baca', { method: 'OPTIONS' }));
    expect([r.status, r.headers.get('access-control-allow-origin')]).toEqual([204, '*']);
  });
});
