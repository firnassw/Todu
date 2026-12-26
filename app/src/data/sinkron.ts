import { TABEL, type Baris, type DbTodu } from './db';

export type BarisServer = { tabel: string; id: string; isi: Record<string, unknown>; diubah: number; dihapus: number | null; tersimpan: string };

export type Server = {
  /** Paling banyak SEKALI_TARIK baris yang tersimpan sejak waktu itu (termasuk tepat di waktu itu), urut dari yang paling lama. */
  tarik(sejak: string | null): Promise<BarisServer[]>;
  /** Server mengabaikan baris yang lebih lama dari yang sudah ada di sana. */
  kirim(baris: Omit<BarisServer, 'tersimpan'>[]): Promise<void>;
};

export const SEKALI_TARIK = 1000;
const SEKALI_KIRIM = 200;
// Dua perangkat bisa menyimpan hampir bersamaan, dan yang lebih dulu dicatat bisa muncul belakangan.
// Jadi setiap tarikan mundur sedikit. Baris yang sudah ada dilewati.
const MUNDUR = 10_000;

/** Tarik dulu, baru kirim: perubahan yang sudah kalah dari perangkat lain tidak perlu dikirim. */
export async function sinkronkan(db: DbTodu, server: Server) {
  await tarik(db, server);
  await kirim(db, server);
}

async function tarik(db: DbTodu, server: Server) {
  // Kalau app punya jenis data baru, semuanya ditarik ulang dari awal.
  const jenis = TABEL.join(), catatan = await db.sinkron.get('utama');
  let sampai = catatan?.jenis === jenis ? catatan.sampai : null;
  let sejak = sampai && new Date(Date.parse(sampai) - MUNDUR).toISOString();

  for (;;) {
    const baris = await server.tarik(sejak);
    await db.transaction('rw', [...TABEL.map(t => db.table(t)), db.sinkron], async () => {
      for (const b of baris) await terima(db, b);
      sampai = baris.at(-1)?.tersimpan ?? sampai;
      await db.sinkron.put({ id: 'utama', sampai, jenis });
    });
    if (baris.length < SEKALI_TARIK) return;
    // Beberapa baris bisa tersimpan di waktu yang sama, jadi halaman berikutnya mulai tepat dari waktu terakhir.
    if (sejak === sampai) throw new Error('Tarikan tidak maju');
    sejak = sampai;
  }
}

async function terima(db: DbTodu, { tabel, id, isi, diubah, dihapus }: BarisServer) {
  if (!(TABEL as readonly string[]).includes(tabel)) return;
  const lokal: Baris | undefined = await db.table(tabel).get(id);
  if (lokal?.kirim ? lokal.diubah > diubah : lokal?.diubah === diubah) return;
  await db.table(tabel).put({ ...isi, id, diubah, dihapus, kirim: 0 });
}

async function kirim(db: DbTodu, server: Server) {
  for (const tabel of TABEL) {
    const semua: Baris[] = await db.table(tabel).where('kirim').equals(1).toArray();
    for (let n = 0; n < semua.length; n += SEKALI_KIRIM) {
      const bagian = semua.slice(n, n + SEKALI_KIRIM);
      await server.kirim(bagian.map(({ id, diubah, dihapus, kirim: _, ...isi }) => ({ tabel, id, isi, diubah, dihapus })));
      // Yang diubah lagi selagi dikirim tetap menunggu giliran berikutnya.
      const terkirim = new Map(bagian.map(b => [b.id, b.diubah]));
      await db.table<Baris, string>(tabel).where('id').anyOf([...terkirim.keys()]).modify(b => { if (b.diubah === terkirim.get(b.id)) b.kirim = 0; });
    }
  }
}

export const jumlahMenunggu = async (db: DbTodu) =>
  (await Promise.all(TABEL.map(t => db.table(t).where('kirim').equals(1).count()))).reduce((a, b) => a + b, 0);
