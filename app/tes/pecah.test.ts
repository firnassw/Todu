import { describe, expect, it, vi } from 'vitest';
import { bacaJawaban, bacaSoal, GagalAi, pemanggil, periksa, permintaanSusun, rapikanHasil, susunLangkah, tanpaNomor, type HasilAi, type LangkahAi, type Masukan, type Ukuran } from '../supabase/functions/ai/pecah';

const M: Masukan = { nama: 'Projek akhir RKPL', soal: 'Bikin web pemesanan. Ada login, 5 tabel, dan fitur pesan. Dikumpulkan bareng laporan dan slide demo.' };
const l = (nama: string, ukuran: Ukuran = 'sedang', untuk = [1], oleh = 'saya'): LangkahAi => ({ nama, ukuran, untuk, oleh });
const BAIK: HasilAi = { dikumpulkan: ['Web pemesanan', 'Laporan', 'Slide demo'], tahap: [
  { nama: 'Rencana', langkah: [l('Catat ketentuan soal', 'kecil', [1, 2]), l('Gambar alur pemesanan', 'kecil')] },
  { nama: 'Bangun', langkah: [l('Buat 5 tabel dan isi data contoh'), l('Buat halaman login'), l('Buat fitur pesan', 'besar')] },
  { nama: 'Selesaikan', langkah: [l('Uji 5 skenario pemesanan'), l('Tulis laporan', 'besar', [2]), l('Siapkan slide demo', 'kecil', [3]), l('Kumpulkan semuanya', 'kecil', [1, 2, 3])] },
] };
const ubah = (f: (h: HasilAi) => void) => { const h = structuredClone(BAIK); f(h); return periksa(h, M); };
const jawab = (isi: unknown, status = 'completed') => ({ status, steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(isi) }] }], usage: { total_tokens: 900 } });

describe('permintaan ke Gemini', () => {
  it('soal, berkas, dan jawaban dikirim. Tidak disimpan, dan teman jadi pilihan pelaksana', () => {
    const p = permintaanSusun({ ...M, berkas: [{ mime: 'application/pdf', data: 'AAA' }, { mime: 'image/jpeg', data: 'BBB' }], jawaban: { progres: 'Belum mulai', teman: ['Dito'], bagianku: 'Tabel, laporan' }, poin: 27 });
    expect(p.input.slice(0, 2)).toEqual([{ type: 'document', data: 'AAA', mime_type: 'application/pdf' }, { type: 'image', data: 'BBB', mime_type: 'image/jpeg' }]);
    const teks = (p.input.at(-1) as { text: string }).text;
    for (const t of ['Nama projek: Projek akhir RKPL', 'Bikin web pemesanan', 'Belum mulai', 'Berkelompok dengan: Dito', 'Bagian pengguna: Tabel, laporan', '27 poin']) expect(teks).toContain(t);
    expect(p.store).toBe(false);
    expect(JSON.stringify(p.response_format.schema)).toContain('"enum":["saya","Dito"]');
  });

  it('waktu yang sempit tidak disebut sebagai angka, supaya langkahnya tidak diringkas berlebihan', () => {
    const isi = (poin: number) => (permintaanSusun({ ...M, poin }).input.at(-1) as { text: string }).text;
    expect(isi(20)).toContain('20 poin');
    for (const n of [0, 6]) { expect(isi(n)).toContain('Waktunya sempit'); expect(isi(n)).not.toContain(`${n} poin`); }
  });

  it('nomor telepon dibuang dari tulisan, angka lain tetap', () => {
    expect(tanpaNomor('Hubungi 0812-3456-7890 atau +62 813 4567 8901. NIM 124220001, 500 kata, Rp100.000.')).toBe('Hubungi [nomor dihapus] atau [nomor dihapus]. NIM 124220001, 500 kata, Rp100.000.');
  });
});

describe('pemeriksa hasil', () => {
  it('susunan yang baik lolos', () => { expect(periksa(BAIK, M)).toEqual([]); });

  it.each<[string, (h: HasilAi) => void, string]>([
    ['ada yang belum tercakup', h => { h.dikumpulkan.push('Video demo'); }, 'Belum ada langkah untuk "Video demo"'],
    ['kata benda', h => { h.tahap[1].langkah[0].nama = 'Pembuatan tabel'; }, 'harus diawali kata kerja'],
    ['langsung nama barang', h => { h.tahap[2].langkah[1].nama = 'Laporan akhir'; }, 'harus diawali kata kerja'],
    ['terlalu umum', h => { h.tahap[1].langkah[2].nama = 'Kerjakan aplikasi'; }, 'terlalu umum'],
    ['memuat waktu', h => { h.tahap[1].langkah[1].nama = 'Buat halaman login minggu ke-2'; }, 'memuat waktu'],
    ['langkah pertama berat', h => { h.tahap[0].langkah[0].ukuran = 'besar'; }, 'Langkah pertama harus ringan'],
    ['dobel', h => { h.tahap[2].langkah.push(l('buat halaman login')); }, 'lebih dari sekali'],
    ['tanpa uji', h => { h.tahap[2].langkah.shift(); }, 'uji coba atau revisi'],
    ['video sebelum diuji', h => { h.tahap[1].langkah.push(l('Rekam video demo')); }, '"Uji 5 skenario pemesanan" harus sebelum "Rekam video demo"'],
    ['kesamaan dicek setelah video', h => { h.tahap[2].langkah.splice(1, 0, l('Rekam video demo'), l('Cek kesamaan Excel dan hasil aplikasi')); }, '"Cek kesamaan Excel dan hasil aplikasi" harus sebelum'],
    ['kewajiban kecil hanya disebut nomornya', h => { h.dikumpulkan[2] = 'Slide demo dan tanya jawab (15%)'; h.dikumpulkan[0] = 'Web pemesanan beserta README'; }, 'menyebut README, tanya jawab'],
    ['cek dan pengumpulan digabung', h => { h.tahap[2].langkah.at(-1)!.nama = 'Uji dan kumpul web'; }, 'dua pekerjaan'],
    ['mencari data bukan mengumpulkan projek', h => { h.tahap[2].langkah.at(-1)!.nama = 'Kumpulkan data pelanggan'; }, 'Belum ada langkah untuk mengumpulkan'],
    ['terlalu sedikit', h => { h.tahap.splice(1, 1); }, 'terlalu sedikit'],
    ['berhenti sebelum dikumpulkan', h => { h.tahap[1].langkah.push(l('Unggah kode ke GitHub')); h.tahap[2].langkah.splice(-1, 1, l('Rapikan format laporan'), l('Buat berkas zip', 'kecil', [1, 2, 3])); }, 'mengumpulkan projeknya di akhir'],
    ['tanpa pengumpulan', h => { h.tahap[2].langkah.pop(); }, 'mengumpulkan'],
  ])('%s', (_, f, pesan) => { expect(ubah(f).join(' ')).toContain(pesan); });

  it('cek berkas sebelum dikumpulkan boleh setelah video', () => {
    expect(ubah(h => { h.tahap[2].langkah.splice(1, 0, l('Rekam video demo')); h.tahap[2].langkah.splice(-1, 0, l('Cek kelengkapan laporan dan slide', 'kecil', [2])); })).toEqual([]);
  });

  it('kata kerja yang mirip kata benda tidak salah tuduh', () => {
    for (const nama of ['Pelajari contoh laporan', 'Perbaiki tampilan', 'Rancang basis data', 'Desain layar utama', 'Pasang fitur login', 'Pilih topik makalah', 'Periksa sitasi', 'Pecah data latih', 'Petakan pesaing', 'Perkirakan biaya', 'Persiapkan slide', 'Perhatikan format sitasi']) expect(ubah(h => { h.tahap[1].langkah[0].nama = nama; }), nama).toEqual([]);
  });

  it('kata benda berawalan pe- dikenali', () => {
    for (const nama of ['Pembuatan tabel', 'Pengecekan data', 'Perancangan tabel', 'Perbaikan laporan', 'Pelaksanaan survei', 'Penyusunan bab 1']) expect(ubah(h => { h.tahap[1].langkah[0].nama = nama; }).join(), nama).toContain('kata kerja');
  });

  it('yang disebut pengguna harus ada, dan bagiannya harus punya langkah', () => {
    expect(periksa(BAIK, { ...M, jawaban: { dikumpulkan: ['Laporan', 'Video'] } })).toEqual(['"Video" harus dikumpulkan, tetapi belum ada di daftar "dikumpulkan".']);
    const milikDito = structuredClone(BAIK);
    for (const t of milikDito.tahap) for (const x of t.langkah) x.oleh = 'Dito';
    expect(periksa(milikDito, { ...M, jawaban: { teman: ['Dito'], bagianku: 'Tabel' } }).join()).toContain('Belum ada langkah untuk "saya"');
  });

  it('jawaban yang bentuknya aneh dirapikan atau ditolak', () => {
    const h = rapikanHasil({ dikumpulkan: [' Laporan ', ''], tahap: [{ nama: 'Tulis', langkah: [{ nama: ' Tulis  laporan. ', ukuran: 'raksasa', untuk: [1, 1, 9, 'x'], oleh: 'Orang lain' }, { nama: '' }] }, { nama: 'Kosong', langkah: [] }] }, M);
    expect(h).toEqual({ dikumpulkan: ['Laporan'], tahap: [{ nama: 'Tulis', langkah: [{ nama: 'Tulis laporan', ukuran: 'sedang', untuk: [1], oleh: 'saya' }] }] });
    for (const aneh of [null, {}, { dikumpulkan: [], tahap: [] }, 'teks']) expect(() => rapikanHasil(aneh, M)).toThrow(GagalAi);
  });
});

describe('menyusun dan memperbaiki', () => {
  const BURUK = structuredClone(BAIK);
  BURUK.tahap[1].langkah[2].nama = 'Kerjakan aplikasi';

  it('yang sudah baik cukup sekali panggil', async () => {
    const panggil = vi.fn(async () => BAIK as unknown);
    expect(await susunLangkah(M, panggil)).toEqual({ hasil: BAIK, masalah: [], sebelum: [] });
    expect(panggil).toHaveBeenCalledTimes(1);
  });

  it('yang belum baik diperbaiki sekali saja, dengan menyebut salahnya', async () => {
    const panggil = vi.fn(async (_: unknown) => BURUK as unknown).mockImplementationOnce(async () => BURUK).mockImplementationOnce(async () => BAIK);
    const r = await susunLangkah(M, panggil);
    expect([r.hasil, r.masalah, r.sebelum.length]).toEqual([BAIK, [], 1]);
    expect(JSON.stringify(panggil.mock.calls[1][0])).toContain('terlalu umum');
    const tetap = vi.fn(async () => BURUK as unknown);
    expect((await susunLangkah(M, tetap)).masalah).toHaveLength(1);
    expect(tetap).toHaveBeenCalledTimes(2);
  });

  it('perbaikan yang gagal tidak membuang draf pertama', async () => {
    const panggil = vi.fn(async () => BURUK as unknown).mockImplementationOnce(async () => BURUK).mockImplementationOnce(async () => { throw new GagalAi('jatah-habis', 'habis'); });
    expect((await susunLangkah(M, panggil)).hasil).toEqual(BURUK);
  });

  it('pertanyaan hanya yang dikenal', async () => {
    expect(await bacaSoal(M, async () => ({ dikumpulkan: ['Laporan'], belumJelas: ['progres', 'warna favorit'], cara: 'sendiri', bagianDisebut: false }))).toEqual({ dikumpulkan: ['Laporan'], belumJelas: ['progres'] });
  });

  it('tugas kelompok ditanyakan, kecuali bagiannya sudah ditulis pengguna', async () => {
    const tanya = async (cara?: string, bagianDisebut?: boolean) => (await bacaSoal(M, async () => ({ dikumpulkan: [], belumJelas: [], cara, bagianDisebut }))).belumJelas;
    expect([await tanya('berkelompok', false), await tanya('tidak disebut', false), await tanya()]).toEqual([['kelompok'], ['kelompok'], ['kelompok']]);
    expect([await tanya('berkelompok', true), await tanya('sendiri', false)]).toEqual([[], []]);
  });
});

describe('memanggil dan gagal', () => {
  const balas = (status: number, isi: unknown) => new Response(JSON.stringify(isi), { status });
  const gagal = async (r: () => Response) => { const ambil = vi.fn(async () => r()); const e = await pemanggil('kunci-rahasia', { ambil: ambil as never, tunda: async () => {} })(permintaanSusun(M)).catch(e => e); return [(e as GagalAi).jenis, ambil.mock.calls.length, String(e)]; };

  it('key salah, jatah habis, dan sibuk dibedakan. Hanya yang sibuk dicoba lagi', async () => {
    expect((await gagal(() => balas(401, { error: { code: 'authentication', message: 'invalid' } }))).slice(0, 2)).toEqual(['key-salah', 1]);
    expect((await gagal(() => balas(429, { error: { code: 'quota_exceeded', message: 'daily' } }))).slice(0, 2)).toEqual(['jatah-habis', 3]);
    expect((await gagal(() => balas(429, { error: { code: 'rate_limit_exceeded', message: 'pelan' } }))).slice(0, 2)).toEqual(['sibuk', 6]);
    expect((await gagal(() => balas(503, 'bukan json'))).slice(0, 2)).toEqual(['sibuk', 6]);
    expect((await gagal(() => balas(400, { error: { code: 'content_blocked', message: 'x' } }))).slice(0, 2)).toEqual(['ditolak', 1]);
    const putus = await gagal(() => { throw new Error('header x-goog-api-key: kunci-rahasia'); });
    expect(putus[0]).toBe('sibuk');
    expect(putus[2]).not.toContain('kunci-rahasia');
  });

  it('model yang penuh diganti model berikutnya', async () => {
    const dipakai: string[] = [], ambil = async (_: unknown, o: RequestInit) => { const { model } = JSON.parse(o.body as string); dipakai.push(model); return model === 'gemini-3.6-flash' ? balas(200, jawab(BAIK)) : balas(503, { error: { code: 'service_unavailable', message: 'high demand' } }); };
    const panggil = pemanggil('k', { ambil: ambil as never, tunda: async () => {} });
    expect(await panggil(permintaanSusun(M))).toEqual(BAIK);
    expect(dipakai).toEqual(['gemini-3.8-flash', 'gemini-3.6-flash']);
    await panggil(permintaanSusun(M));
    expect(dipakai.slice(2), 'yang barusan penuh tidak dicoba duluan').toEqual(['gemini-3.6-flash']);
  });

  it('jatah harian yang habis di satu model tidak menghentikan model lain, dan tidak dicoba lagi', async () => {
    // Jawaban asli Gemini saat jatah harian habis, 26 Desember 2026.
    const habis = () => new Response(JSON.stringify({ error: { code: 'too_many_requests', message: 'Rate limit exceeded for model gemini-3.8-flash (limit: 20 requests per day on Free Tier).' } }), { status: 429, headers: { 'retry-after': '78804' } });
    const dipakai: string[] = [], ambil = async (_: unknown, o: RequestInit) => { const { model } = JSON.parse(o.body as string); dipakai.push(model); return model === 'gemini-3.8-flash' ? habis() : balas(200, jawab(BAIK)); };
    const panggil = pemanggil('k', { ambil: ambil as never, tunda: async () => {} });
    await panggil(permintaanSusun(M));
    await panggil(permintaanSusun(M));
    expect(dipakai).toEqual(['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.6-flash']);
    expect((await gagal(habis)).slice(0, 2)).toEqual(['jatah-habis', 3]);
  });

  it('galat dari gerbang Google bentuknya lain, dan tetap dikenali', async () => {
    // Jawaban asli Gemini untuk key yang salah, 26 Desember 2026.
    const salah = [{ error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT', details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: 'API_KEY_INVALID' }] } }];
    expect((await gagal(() => balas(400, salah))).slice(0, 2)).toEqual(['key-salah', 1]);
    const harian = [{ error: { code: 429, message: 'x', status: 'RESOURCE_EXHAUSTED', details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } }], menit = [{ error: { code: 429, status: 'RESOURCE_EXHAUSTED', details: [{ violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier' }] }] } }];
    expect((await gagal(() => balas(429, harian)))[0]).toBe('jatah-habis');
    expect((await gagal(() => balas(429, menit))).slice(0, 2)).toEqual(['sibuk', 6]);
    expect((await gagal(() => balas(400, [{ error: { code: 400, message: 'x', status: 'INVALID_ARGUMENT' } }])))[0]).toBe('rusak');
  });

  it('jawaban diambil dari langkah terakhir, dan yang terpotong ditolak', async () => {
    expect(bacaJawaban(jawab({ a: 1 }))).toEqual({ a: 1 });
    expect(() => bacaJawaban(jawab({ a: 1 }, 'incomplete'))).toThrow('belum lengkap');
    expect(() => bacaJawaban({ status: 'completed', steps: [] })).toThrow('kosong');
    const ambil = vi.fn(async (..._: unknown[]) => balas(200, jawab(BAIK))), dijawab = vi.fn();
    expect(await pemanggil('k', { dijawab, ambil: ambil as never })(permintaanSusun(M))).toEqual(BAIK);
    expect(dijawab).toHaveBeenCalledWith('gemini-3.8-flash', 900);
    expect((ambil.mock.calls[0][1] as RequestInit).headers).toMatchObject({ 'x-goog-api-key': 'k' });
  });
});
