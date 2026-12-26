/*
 * Layanan AI: memeriksa login, mengambil API key pemiliknya, lalu memanggil Gemini.
 * Dijalankan Edge Function (index.ts), dan server dev di laptop untuk akun percobaan (vite.config.ts).
 * Key tidak pernah dikirim balik ke app dan tidak pernah dicatat. App hanya menerima 4 karakter terakhirnya.
 */
import { bacaKelas } from './jadwal.ts';
import { bacaGalat, bacaSoal, GagalAi, jenisGagal, MODEL_RINGAN, pecahLangkah, pemanggil, POIN, susunLangkah, type Berkas, type LangkahBesar, type Masukan, type Ukuran } from './pecah.ts';

/** Tempat key disimpan. Lihat fungsi kunci_ai di supabase/kunci-ai.sql. */
export type Gudang = (aksi: 'simpan' | 'baca' | 'hapus' | 'pulihkan' | 'buang', pemilik: string, kunci?: string) => Promise<string | null>;
type Pilihan = {
  /** Id pemilik dari tanda masuknya, atau null kalau tidak sah. */
  siapa: (r: Request) => Promise<string | null>;
  gudang: Gudang; ambil?: typeof fetch; tunda?: (ms: number) => Promise<unknown>;
  /** Pekerjaan yang tetap berjalan setelah jawabannya dikirim. */
  nanti?: (kerja: Promise<unknown>) => void;
};

const GOOGLE = 'https://generativelanguage.googleapis.com';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400' };
const MIME = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
/** Batas PDF di Gemini. */
export const BERKAS_TERBESAR = 50 * 1024 * 1024;
/** Fungsi server dihentikan setelah 150 detik, jadi jawabannya harus keluar sebelum itu. */
const PALING_LAMA = 135_000;

/* Isi permintaan. Hanya bagian yang dikenal yang diteruskan, dengan panjang yang dibatasi. */

type Isi = Record<string, unknown>;
const teks = (v: unknown, maks: number) => (typeof v === 'string' ? v.slice(0, maks) : '');
const daftar = (v: unknown, jumlah: number, maks: number) => (Array.isArray(v) ? v.slice(0, jumlah).map(x => teks(x, maks)).filter(Boolean) : undefined);
const namaBerkas = (uri: unknown) => /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/(files\/[\w-]{1,60})$/.exec(teks(uri, 200))?.[1];

function bacaBerkas(isi: Isi): Berkas[] {
  const berkas = (Array.isArray(isi.berkas) ? isi.berkas : []).slice(0, 10) as Isi[];
  if (berkas.some(b => !namaBerkas(b?.uri) || !MIME.has(teks(b.mime, 40)))) throw new GagalAi('berkas', 'Berkasnya tidak dikenal');
  return berkas as Berkas[];
}

function bacaMasukan(isi: Isi): Masukan {
  const j = (isi.jawaban ?? {}) as Isi;
  return {
    nama: teks(isi.nama, 200), soal: teks(isi.soal, 20_000) || undefined, berkas: bacaBerkas(isi), kebiasaan: teks(isi.kebiasaan, 500) || undefined,
    poin: typeof isi.poin === 'number' && isi.poin >= 0 ? Math.round(isi.poin) : undefined,
    jawaban: { progres: teks(j.progres, 1000) || undefined, teman: daftar(j.teman, 8, 40), bagianku: teks(j.bagianku, 500) || undefined, dikumpulkan: daftar(j.dikumpulkan, 12, 100) },
  };
}

function bacaLangkahBesar(isi: Isi): LangkahBesar {
  const ukuran = teks(isi.ukuran, 10) as Ukuran;
  return { projek: teks(isi.projek, 200), tahap: teks(isi.tahap, 60), langkah: teks(isi.langkah, 200), ukuran: ukuran in POIN ? ukuran : 'sedang', lain: daftar(isi.lain, 60, 200) ?? [] };
}

export function layanan({ siapa, gudang, ambil = fetch, tunda = ms => new Promise(r => setTimeout(r, ms)), nanti = () => {} }: Pilihan) {
  const google = async (kunci: string, jalur: string, isi: RequestInit = {}) => {
    const r = await ambil(GOOGLE + jalur, { signal: AbortSignal.timeout(15_000), ...isi, headers: { ...(isi.headers as Record<string, string>), 'x-goog-api-key': kunci } })
      .catch(() => { throw new GagalAi('sibuk', 'Tidak bisa terhubung ke Gemini'); });
    if (r.ok) return r;
    const { kode, pesan } = bacaGalat(await r.json().catch(() => null));
    // Berkas yang sudah dihapus dijawab 403, sama seperti key yang ditolak.
    throw new GagalAi(jalur.includes('/files/') && (r.status === 403 || r.status === 404) ? 'berkas' : jenisGagal(r.status, kode), pesan ?? `Gemini menjawab ${r.status}`);
  };

  /** PDF yang besar butuh beberapa detik sebelum bisa dibaca Gemini. */
  const tungguSiap = (kunci: string, berkas: Berkas[]) => Promise.all(berkas.map(async b => {
    const nama = namaBerkas((b as { uri: string }).uri);
    for (let ke = 0; ke < 20; ke++) {
      const { state } = (await (await google(kunci, `/v1beta/${nama}`)).json()) as { state?: string };
      if (state === 'ACTIVE') return;
      if (state === 'FAILED') break;
      await tunda(1500);
    }
    throw new GagalAi('berkas', 'Gemini tidak bisa membaca berkasnya');
  }));

  const kerjakan = async (aksi: string, isi: Isi, pemilik: string, asal: string | null, sampai: number): Promise<unknown> => {
    if (aksi === 'kunci-simpan') {
      const kunci = teks(isi.kunci, 300).trim();
      if (!/^[\w.-]{20,200}$/.test(kunci)) throw new GagalAi('key-salah', 'Bentuknya bukan API key');
      // Dites dengan melihat daftar model, karena itu tidak memakai jatah.
      await google(kunci, '/v1beta/models?pageSize=1');
      return { akhir: await gudang('simpan', pemilik, kunci) };
    }
    if (aksi === 'kunci-pulihkan') {
      const akhir = await gudang('pulihkan', pemilik);
      if (!akhir) throw new GagalAi('key-kosong', 'Key-nya sudah terhapus');
      return { akhir };
    }
    if (aksi === 'kunci-hapus') {
      await gudang('hapus', pemilik);
      // Setelah tombol Batalkan hilang, key-nya benar-benar dihapus dari server.
      nanti(tunda(30_000).then(() => gudang('buang', pemilik)));
      return {};
    }

    const kunci = await gudang('baca', pemilik);
    if (!kunci) throw new GagalAi('key-kosong', 'Belum ada API key');
    // Yang dicatat hanya nama model, status, dan lamanya, untuk mencari tahu kenapa satu projek lama disusun.
    const dicatat: typeof fetch = async (alamat, o) => {
      const mulai = Date.now(), { model } = JSON.parse(o!.body as string), catat = (hasil: string | number) => console.info(aksi, model, hasil, `${Math.round((Date.now() - mulai) / 1000)} detik`);
      try { const r = await ambil(alamat, o); catat(r.status); return r; } catch (e) { catat((e as Error).name); throw e; }
    };
    const panggil = (model?: string[]) => pemanggil(kunci, { model, ambil: dicatat, tunda, sampai });

    if (aksi === 'berkas-mulai') {
      const mime = teks(isi.mime, 40), ukuran = Number(isi.ukuran);
      if (!MIME.has(mime) || !(ukuran > 0 && ukuran <= BERKAS_TERBESAR)) throw new GagalAi('berkas', 'Jenis atau ukuran berkasnya tidak bisa dipakai');
      // Dengan asal app disebut, browser boleh mengunggah langsung ke alamat ini. Alamatnya tidak memuat key.
      const r = await google(kunci, '/upload/v1beta/files', { method: 'POST', body: JSON.stringify({ file: { display_name: 'soal' } }), headers: { 'Content-Type': 'application/json', 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start', 'X-Goog-Upload-Header-Content-Length': String(ukuran), 'X-Goog-Upload-Header-Content-Type': mime, ...(asal && { Origin: asal }) } });
      const alamat = r.headers.get('x-goog-upload-url');
      if (!alamat || alamat.includes(kunci)) throw new GagalAi('rusak', 'Gemini tidak memberi alamat unggah');
      return { alamat };
    }
    if (aksi === 'berkas-hapus') {
      const nama = (Array.isArray(isi.uri) ? isi.uri : []).slice(0, 10).map(namaBerkas).filter(Boolean);
      await Promise.all(nama.map(n => google(kunci, `/v1beta/${n}`, { method: 'DELETE' }).catch(() => {})));
      return {};
    }
    if (aksi === 'pecah-lagi') return { langkah: (await pecahLangkah(bacaLangkahBesar(isi), panggil(MODEL_RINGAN))).hasil };
    if (aksi === 'jadwal') {
      const jadwal = { teks: teks(isi.teks, 20_000), berkas: bacaBerkas(isi) };
      if (!jadwal.teks.trim() && !jadwal.berkas.length) throw new GagalAi('rusak', 'Jadwalnya kosong');
      await tungguSiap(kunci, jadwal.berkas);
      // Dipakai sekali tiap semester, jadi didahulukan yang paling teliti.
      return { kelas: await bacaKelas(jadwal, panggil()) };
    }
    if (aksi === 'baca' || aksi === 'susun') {
      const m = bacaMasukan(isi);
      if (!m.nama) throw new GagalAi('rusak', 'Nama projek kosong');
      await tungguSiap(kunci, m.berkas!);
      return aksi === 'baca' ? bacaSoal(m, panggil(MODEL_RINGAN)) : susunLangkah(m, panggil());
    }
    throw new GagalAi('rusak', 'Permintaan tidak dikenal');
  };

  return async (r: Request): Promise<Response> => {
    const jawab = (isi: unknown, status = 200) => Response.json(isi, { status, headers: CORS }), sampai = Date.now() + PALING_LAMA;
    if (r.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (r.method !== 'POST') return jawab({ galat: 'rusak' }, 405);
    try {
      const pemilik = await siapa(r);
      if (!pemilik) return jawab({ galat: 'sesi' }, 401);
      const mentah = await r.text(), isi = mentah.length > 200_000 ? null : JSON.parse(mentah || '{}');
      if (!isi || typeof isi !== 'object') return jawab({ galat: 'rusak' }, 400);
      return jawab(await kerjakan(new URL(r.url).pathname.split('/').at(-1)!, isi, pemilik, r.headers.get('origin'), sampai));
    } catch (e) {
      if (e instanceof GagalAi) return jawab({ galat: e.jenis, pesan: e.message.slice(0, 300) }, 422);
      // Isinya tidak dicatat, karena bisa memuat soal pengguna.
      console.error('Layanan AI gagal:', e instanceof Error ? e.name : typeof e);
      return jawab({ galat: 'rusak' }, 500);
    }
  };
}
