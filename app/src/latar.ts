import { susunPengingat } from './aturan/pengingat';
import { terapkanAksi } from './data/aksi';
import { bacaSesi } from './data/akun';
import { bacaSemua, DbTodu } from './data/db';
import type { CatatanHp } from './data/hp';
import { serverSupabase, SesiHabis, supabase } from './data/server';
import { sinkronkan } from './data/sinkron';
import { simpanCatatanUji } from './data/uji';

/**
 * Dijalankan HP di latar belakang tanpa tampilan (lihat KerjaSinkron.kt).
 * Menerapkan tombol "Selesai" dari notifikasi, menyinkronkan data, lalu menghitung ulang pengingat.
 */
declare const ToduLatar: { catatan(): string; aksiBeres(sampai: string): void; jadwalkan(daftar: string): void; selesai(hasil: string): void };

/** Halaman app yang dibekukan Android bisa masih memegang database. Kotlin lalu menutup halaman itu dan mencoba lagi. */
const TERKUNCI = 'database terkunci';
const PALING_LAMA_MENUNGGU = 5000;

const bisaDipakai = (db: DbTodu) => Promise.race([
  db.transaction('rw', db.tables, () => db.sinkron.get('utama')).then(() => true),
  new Promise<boolean>(ok => setTimeout(() => ok(false), PALING_LAMA_MENUNGGU)),
]);

async function jalankan() {
  const akun = bacaSesi();
  if (!akun || !supabase) { ToduLatar.jadwalkan('[]'); return 'belum masuk'; }
  const db = new DbTodu(akun.id);
  if (!(await bisaDipakai(db))) return TERKUNCI;
  const catatan = () => JSON.parse(ToduLatar.catatan()) as CatatanHp, { aksi, ...uji } = catatan();
  if (aksi.length) { await terapkanAksi(db, aksi); ToduLatar.aksiBeres(String(Math.max(...aksi.map(a => a.waktu)))); }
  await simpanCatatanUji(db, uji);
  let hasil = 'ok';
  try { await sinkronkan(db, serverSupabase(akun.id)); } catch (e) { hasil = e instanceof SesiHabis ? 'sesi habis' : 'tanpa sambungan'; }
  // Tetap dihitung ulang walaupun gagal tersambung, karena harinya bisa sudah berganti.
  ToduLatar.jadwalkan(JSON.stringify(susunPengingat(await bacaSemua(db), new Date(), catatan().tunda)));
  return hasil;
}

jalankan().catch(e => `gagal: ${e instanceof Error ? e.message : e}`).then(hasil => ToduLatar.selesai(hasil));
