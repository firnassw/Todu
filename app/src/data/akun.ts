import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { KUNCI_SESI, supabase } from './server';

export type Akun = { id: string; email: string };
export type HasilMasuk = { akun: Akun } | { salah: string };

export const KUNCI_AKUN = 'todu-akun';

// Akun percobaan dari .env.development, hanya untuk mencoba tampilan tanpa server.
// Di hasil build daftar ini kosong, jadi tidak ada kata sandi yang ikut terbawa.
const akunCoba: string[][] = import.meta.env.DEV ? (import.meta.env.VITE_AKUN_COBA ?? '').split(',').filter(Boolean).map((a: string) => a.split(':')) : [];
export const apakahCoba = (akun: Akun) => akun.id.startsWith('coba-');

export async function masuk(email: string, sandi: string): Promise<HasilMasuk> {
  const rapi = email.trim().toLowerCase();
  if (akunCoba.some(([e, s]) => e === rapi && s === sandi)) return ingat({ id: `coba-${rapi}`, email: rapi });
  if (!supabase) return { salah: akunCoba.length ? 'Email atau kata sandi salah' : 'Akun belum tersambung ke server' };

  const { data, error } = await supabase.auth.signInWithPassword({ email: rapi, password: sandi });
  if (!error) return ingat({ id: data.user.id, email: data.user.email ?? rapi });
  if (isAuthRetryableFetchError(error)) return { salah: 'Tidak bisa terhubung, cek internetmu' };
  if (isAuthApiError(error) && error.code === 'invalid_credentials') return { salah: 'Email atau kata sandi salah' };
  if (isAuthApiError(error) && error.status === 429) return { salah: 'Terlalu sering mencoba, tunggu sebentar' };
  return { salah: 'Server menolak, coba lagi nanti' };
}

function ingat(akun: Akun): HasilMasuk {
  localStorage.setItem(KUNCI_AKUN, JSON.stringify(akun));
  return { akun };
}

/** Akun terakhir di perangkat ini. Tidak perlu internet, jadi app tetap terbuka saat offline. */
export function bacaSesi(): Akun | null {
  try {
    return JSON.parse(localStorage.getItem(KUNCI_AKUN) ?? 'null');
  } catch {
    return null;
  }
}

/** Data di perangkat tidak ikut dihapus. */
export async function keluar() {
  localStorage.removeItem(KUNCI_AKUN);
  const hasil = await supabase?.auth.signOut({ scope: 'local' });
  // Tanpa internet Supabase tidak menghapus sesinya, jadi dihapus sendiri.
  if (hasil?.error) localStorage.removeItem(KUNCI_SESI);
}
