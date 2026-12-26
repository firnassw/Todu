import { gabungCatatan, type Uji } from '../aturan/pengingat';
import { taruh, type DbTodu } from './db';
import type { CatatanHp } from './hp';

/** Uji notifikasi 3 hari. Catatannya ikut tersinkron, jadi hasilnya bisa dilihat juga di laptop. */
export const mulaiUji = (db: DbTodu, mulai: number) => taruh(db.pengaturan, 'uji', { uji: { mulai, muncul: [], sinkron: [] } });

export async function simpanCatatanUji(db: DbTodu, baru: Pick<CatatanHp, 'muncul' | 'sinkron'>) {
  const baris = await db.pengaturan.get('uji');
  if (!baris?.uji || baris.dihapus) return;
  const lama: Uji = baris.uji, uji = gabungCatatan(lama, baru);
  if (JSON.stringify(uji) !== JSON.stringify(lama)) await taruh(db.pengaturan, 'uji', { uji });
}
