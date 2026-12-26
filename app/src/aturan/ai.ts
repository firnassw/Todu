import type { HasilAi, Ukuran as UkuranAi } from '../../supabase/functions/ai/pecah.ts';
import type { Langkah, Projek } from '../data/db';
import type { Ukuran } from './projek';
import { keTanggal } from './waktu';

export const KE_POIN: Record<UkuranAi, Ukuran> = { kecil: 1, sedang: 2, besar: 3 };
export const KE_UKURAN: Record<Ukuran, UkuranAi> = { 1: 'kecil', 2: 'sedang', 3: 'besar' };

/** Nama teman diganti "Teman 1" sebelum dikirim ke Gemini, lalu dikembalikan setelah jawabannya datang. */
export function samarkan(anggota: string[]) {
  const nama = anggota.map((_, n) => `Teman ${n + 1}`), pola = (t: string) => new RegExp(`(?<![\\p{L}\\d])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'giu');
  return {
    nama,
    tutup: (teks: string) => anggota.reduce((t, a, n) => t.replace(pola(a), nama[n]), teks),
    buka: (teks: string) => nama.reduce((t, a, n) => t.replace(pola(a), () => anggota[n]), teks),
    /** null berarti dikerjakan sendiri. */
    pelaksana: (oleh: string) => anggota[nama.indexOf(oleh)] ?? null,
  };
}

export const drafDariAi = (h: HasilAi, s: ReturnType<typeof samarkan>) => h.tahap.flatMap(t => t.langkah.map(l => ({ tahap: t.nama, nama: s.buka(l.nama), ukuran: KE_POIN[l.ukuran], anggota: s.pelaksana(l.oleh), tanggal: null })))
  .map((l, kunci) => ({ ...l, kunci }));

/**
 * Ringkasan langkah yang sering telat atau dihapus, untuk dipertimbangkan Gemini. Tanpa nama langkah atau projeknya.
 * langkah dan projek: semua baris, termasuk yang sudah dihapus.
 */
export function kebiasaan(langkah: Langkah[], projek: Projek[]): string | undefined {
  const ada = new Set(projek.filter(p => !p.dihapus).map(p => p.id)), punyaku = langkah.filter(l => ada.has(l.projekId) && !l.anggota);
  const kalimat = ([1, 2, 3] as Ukuran[]).flatMap(u => {
    const isi = punyaku.filter(l => l.ukuran === u), beres = isi.filter(l => l.selesaiPada && !l.dihapus), hapus = isi.filter(l => l.dihapus).length;
    const telat = beres.filter(l => l.tanggal && keTanggal(new Date(l.selesaiPada!)) > l.tanggal).length;
    return [
      beres.length >= 4 && telat / beres.length >= .4 && `Langkah ${KE_UKURAN[u]} sering telat (${telat} dari ${beres.length}).`,
      isi.length >= 5 && hapus / isi.length >= .4 && `Langkah ${KE_UKURAN[u]} sering dihapus (${hapus} dari ${isi.length}).`,
    ].filter(k => k !== false);
  });
  return kalimat.length ? kalimat.join(' ') : undefined;
}
