import type { KelasAi } from '../../supabase/functions/ai/jadwal.ts';
import type { HasilAi, HasilBaca, JenisGagal, LangkahBesar, Masukan, Pecahan } from '../../supabase/functions/ai/pecah.ts';
import { apakahCoba, bacaSesi } from './akun';
import { supabase } from './server';

export type JenisGalat = JenisGagal | 'offline' | 'sesi';
export class GalatAi extends Error {
  jenis: JenisGalat;
  constructor(jenis: JenisGalat) { super(jenis); this.jenis = jenis; }
}

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: kunci } = import.meta.env;

const kirim = (alamat: string, isi: RequestInit) => fetch(alamat, { method: 'POST', ...isi }).catch(() => {
  isi.signal?.throwIfAborted();
  throw new GalatAi('offline');
});

/** Akun percobaan memakai layanan yang sama di server dev, lihat vite.config.ts. */
async function panggil<T>(aksi: string, isi: object = {}, signal?: AbortSignal): Promise<T> {
  const coba = import.meta.env.DEV && apakahCoba(bacaSesi()!), sesi = coba ? null : (await supabase?.auth.getSession())?.data.session;
  if (!coba && !sesi) throw new GalatAi(navigator.onLine ? 'sesi' : 'offline');
  const r = await kirim(coba ? `/ai-coba/${aksi}` : `${url}/functions/v1/ai/${aksi}`, { body: JSON.stringify(isi), signal, headers: { 'Content-Type': 'application/json', ...(sesi && { Authorization: `Bearer ${sesi.access_token}`, apikey: kunci }) } });
  const j = await r.json().catch(() => null);
  // Tanpa keterangan dari layanan berarti dihentikan server, biasanya karena terlalu lama.
  if (!r.ok) throw new GalatAi(j?.galat ?? 'sibuk');
  return j as T;
}

/* API key */

export const simpanKunci = async (kunci: string) => (await panggil<{ akhir: string }>('kunci-simpan', { kunci })).akhir;
export const hapusKunci = () => panggil('kunci-hapus');
export const pulihkanKunci = async () => (await panggil<{ akhir: string }>('kunci-pulihkan')).akhir;

/* Berkas soal */

const jenisBerkas = (f: File) => f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : '');
export const apakahPdf = (f: File) => jenisBerkas(f) === 'application/pdf';
export const apakahFoto = (f: File) => /^image\/(?:jpeg|png|webp|hei[cf])$/.test(f.type);
/** Batas PDF di Gemini. */
export const PALING_BESAR = 50 * 1024 * 1024;

/** Foto dikecilkan supaya cepat diunggah. Digambar ulang juga berarti data lokasi di dalam fotonya hilang. */
export async function siapkanFoto(f: File): Promise<File> {
  try {
    const g = await createImageBitmap(f), skala = Math.min(1, 2200 / Math.max(g.width, g.height)), k = document.createElement('canvas');
    k.width = Math.round(g.width * skala);
    k.height = Math.round(g.height * skala);
    k.getContext('2d')!.drawImage(g, 0, 0, k.width, k.height);
    g.close();
    const isi = await new Promise<Blob | null>(r => k.toBlob(r, 'image/jpeg', .86));
    if (isi) return new File([isi], `${f.name.replace(/\.\w+$/, '')}.jpg`, { type: 'image/jpeg' });
  } catch { /* Jenis yang tidak bisa dibuka browser, misalnya HEIC, dikirim apa adanya. */ }
  return f;
}

type Terunggah = { uri: string; mime: string };
/** Berkas yang sama cukup diunggah sekali, walaupun soalnya disusun berkali-kali. */
const terunggah = new Map<File, Terunggah>();

/** App mengunggah langsung ke Gemini, tanpa lewat server Todu. */
export const unggah = (berkas: File[], signal?: AbortSignal) => Promise.all(berkas.map(async f => {
  const ada = terunggah.get(f);
  if (ada) return ada;
  const mime = jenisBerkas(f), { alamat } = await panggil<{ alamat: string }>('berkas-mulai', { mime, ukuran: f.size }, signal);
  const r = await kirim(alamat, { body: f, signal, headers: { 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' } });
  const uri = (await r.json().catch(() => null))?.file?.uri as string | undefined;
  if (!uri) throw new GalatAi('berkas');
  const hasil = { uri, mime };
  terunggah.set(f, hasil);
  return hasil;
}));

export const lupakanBerkas = () => terunggah.clear();
/** Setelah projeknya selesai dibuat atau dibatalkan, soalnya dihapus dari Gemini. Yang gagal dihapus akan hilang sendiri dalam 48 jam. */
export function hapusBerkas() {
  const uri = [...terunggah.values()].map(b => b.uri);
  terunggah.clear();
  if (uri.length) panggil('berkas-hapus', { uri }).catch(() => {});
}

/* Membaca jadwal dan menyusun projek */

export const bacaJadwalAi = async (isi: { teks: string; berkas: { uri: string; mime: string }[] }, signal?: AbortSignal) => (await panggil<{ kelas: KelasAi[] }>('jadwal', isi, signal)).kelas;
export const bacaSoal = (m: Masukan, signal?: AbortSignal) => panggil<HasilBaca>('baca', m, signal);
export const susunLangkah = async (m: Masukan, signal?: AbortSignal) => (await panggil<{ hasil: HasilAi }>('susun', m, signal)).hasil;
export const pecahLagi = async (l: LangkahBesar, signal?: AbortSignal) => (await panggil<{ langkah: Pecahan[] }>('pecah-lagi', l, signal)).langkah;
