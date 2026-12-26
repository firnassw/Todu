import { createClient } from '@supabase/supabase-js';
import { SEKALI_TARIK, type BarisServer, type Server } from './sinkron';

export const KUNCI_SESI = 'todu-sesi';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: kunci } = import.meta.env;

/** null selama .env belum diisi. Kuncinya publishable key, memang boleh terlihat di browser. */
export const supabase = url && kunci ? createClient(url, kunci, { auth: { storageKey: KUNCI_SESI, detectSessionInUrl: false } }) : null;

export class SesiHabis extends Error {}

/**
 * pemilik selalu disebut. Kalau tab lain sudah masuk dengan akun berbeda,
 * server menolak, jadi data dua akun tidak bisa tercampur.
 */
export function serverSupabase(pemilik: string): Server {
  const tabel = async () => {
    const { data, error } = await supabase!.auth.getSession();
    if (error) throw error;
    if (!data.session) throw new SesiHabis();
    return supabase!.from('baris');
  };
  return {
    async tarik(sejak) {
      let q = (await tabel()).select('tabel, id, isi, diubah, dihapus, tersimpan').eq('pemilik', pemilik);
      if (sejak) q = q.gte('tersimpan', sejak);
      const { data, error } = await q.order('tersimpan').order('id').limit(SEKALI_TARIK);
      if (error) throw error;
      return data as BarisServer[];
    },
    async kirim(baris) {
      const { error } = await (await tabel()).upsert(baris.map(b => ({ ...b, pemilik })), { onConflict: 'pemilik,tabel,id' });
      if (error) throw error;
    },
  };
}
