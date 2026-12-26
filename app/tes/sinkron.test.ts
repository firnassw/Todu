import 'fake-indexeddb/auto';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { bacaSemua, DbTodu, simpanSuasana, tambah, ubah, type Tugas } from '../src/data/db';
import { catatPanduan, simpanLibur, simpanSemester } from '../src/data/pengaturan';
import { jumlahMenunggu, SEKALI_TARIK, sinkronkan, type BarisServer, type Server } from '../src/data/sinkron';

// Server percobaan: Postgres sungguhan yang menjalankan baris.sql apa adanya, dengan peran dan login seperti di Supabase.
let pg: PGlite;
beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.pengguna', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;`);
  const sql = readFileSync('supabase/baris.sql', 'utf8');
  await pg.exec(sql);
  await pg.exec(sql);
}, 30_000);

const sebagai = <T>(akun: string | null, kerja: (q: (sql: string, isi?: unknown[]) => Promise<any[]>) => Promise<T>) =>
  pg.transaction(async tx => {
    await tx.query(`select set_config('app.pengguna', $1, true)`, [akun ?? '']);
    await tx.exec(`set local role ${akun ? 'authenticated' : 'anon'}`);
    return kerja(async (sql, isi) => (await tx.query(sql, isi)).rows);
  });

const kirimSql = `insert into public.baris (pemilik, tabel, id, isi, diubah, dihapus)
  select $1::uuid, tabel, id, isi, diubah, dihapus from jsonb_to_recordset($2::jsonb) as x (tabel text, id text, isi jsonb, diubah bigint, dihapus bigint)
  on conflict (pemilik, tabel, id) do update set isi = excluded.isi, diubah = excluded.diubah, dihapus = excluded.dihapus`;

const serverUntuk = (akun: string): Server => ({
  tarik: sejak => sebagai(akun, async q => (await q(
    `select tabel, id, isi, diubah, dihapus, to_char(tersimpan at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as tersimpan
     from public.baris where pemilik = $1 and ($2::timestamptz is null or tersimpan >= $2::timestamptz) order by baris.tersimpan, id limit ${SEKALI_TARIK}`, [akun, sejak])) as BarisServer[]),
  kirim: baris => sebagai(akun, async q => { await q(kirimSql, [akun, JSON.stringify(baris)]); }),
});

let nomor = 0;
async function akunBaru() {
  const id = crypto.randomUUID();
  await pg.query('insert into auth.users values ($1)', [id]);
  return id;
}
/** Beberapa perangkat dengan akun yang sama. */
async function perangkat(jumlah = 2) {
  const akun = await akunBaru(), server = serverUntuk(akun);
  const db = Array.from({ length: jumlah }, () => new DbTodu(`perangkat-${++nomor}`));
  return { akun, server, db, sinkron: async (...urutan: number[]) => { for (const n of urutan) await sinkronkan(db[n], server); } };
}
const tugas = (nama: string) => ({ nama, matkulId: null, tanggal: null, jam: null, selesaiPada: null, sudahDitanya: false });
const nama = async (db: DbTodu) => (await bacaSemua(db)).tugas.map(t => t.nama).sort();

/** Menjalankan perubahan dengan jam perangkat yang meleset. */
async function denganJam<T>(geser: number, kerja: () => Promise<T>) {
  const asli = Date.now, palsu = vi.spyOn(Date, 'now').mockImplementation(() => asli() + geser);
  try { return await kerja(); } finally { palsu.mockRestore(); }
}
afterEach(() => vi.restoreAllMocks());

describe('laptop dan HP', () => {
  it('data yang diisi di laptop muncul di HP', async () => {
    const { db: [laptop, hp], sinkron } = await perangkat();
    await tambah(laptop.tugas, { ...tugas('Laporan'), tanggal: '2027-01-11', jam: '07.30' });
    await simpanSuasana(laptop, 'malam');
    await sinkron(0, 1);
    const isi = await bacaSemua(hp);
    expect(isi.tugas).toMatchObject([{ nama: 'Laporan', tanggal: '2027-01-11', jam: '07.30', kirim: 0 }]);
    expect(isi.suasana).toBe('malam');
    expect(await jumlahMenunggu(laptop)).toBe(0);
  });

  it('akun lama di perangkat baru tidak pernah terlihat kosong setelah tersinkron, jadi tidak dibawa ke panduan', async () => {
    const { db: [laptop, hp], sinkron } = await perangkat();
    await simpanLibur(laptop, { jenis: 'libur', nama: 'Natal', dari: '2026-12-25', sampai: '2026-12-25' });
    await simpanSemester(laptop, { mulai: '2026-08-31', akhir: '2027-01-30' });
    await catatPanduan(laptop, { langkah: 5, selesai: true });
    await sinkron(0);
    expect((await bacaSemua(hp)).pernahSinkron).toBe(false);
    let berjalan = true;
    const selesai = sinkron(1).finally(() => { berjalan = false; }), dilihat: Awaited<ReturnType<typeof bacaSemua>>[] = [];
    while (berjalan) dilihat.push(...await Promise.all([bacaSemua(hp), bacaSemua(hp)]));
    await selesai;
    for (const d of [...dilihat, await bacaSemua(hp)]) if (d.pernahSinkron) expect([d.panduan, d.kalender.akhir, d.kalender.libur.length]).toEqual([{ langkah: 5, selesai: true }, '2027-01-30', 1]);
    expect((await bacaSemua(hp)).pernahSinkron).toBe(true);
  });

  it('hapus dan batalkan hapus ikut terkirim', async () => {
    const { db: [laptop, hp], sinkron } = await perangkat();
    const id = await tambah(laptop.tugas, tugas('Laporan'));
    await sinkron(0, 1);
    await ubah(hp.tugas, id, { dihapus: Date.now() });
    await sinkron(1, 0);
    expect(await nama(laptop)).toEqual([]);
    await ubah(laptop.tugas, id, { dihapus: null });
    await sinkron(0, 1);
    expect(await nama(hp)).toEqual(['Laporan']);
  });

  it('kalau keduanya mengubah item yang sama, perubahan terakhir yang dipakai', async () => {
    for (const urutan of [[0, 1, 0], [1, 0, 1]]) {
      const { db: [laptop, hp], sinkron } = await perangkat();
      const id = await tambah(laptop.tugas, tugas('Awal'));
      await sinkron(0, 1);
      await ubah(laptop.tugas, id, { nama: 'Lebih dulu' });
      await denganJam(50, () => ubah(hp.tugas, id, { nama: 'Terakhir' }));
      await new Promise(r => setTimeout(r, 60));
      await sinkron(...urutan);
      expect([await nama(laptop), await nama(hp)]).toEqual([['Terakhir'], ['Terakhir']]);
    }
  });
});

describe('tidak ada yang hilang', () => {
  it('tanpa internet, perubahan menunggu lalu terkirim', async () => {
    const { db: [laptop, hp], server, sinkron } = await perangkat();
    await tambah(laptop.tugas, tugas('Ditulis di kampus'));
    await expect(sinkronkan(laptop, { ...server, tarik: async () => { throw new Error('putus'); } })).rejects.toThrow('putus');
    await expect(sinkronkan(laptop, { ...server, kirim: async b => { await server.kirim(b); throw new Error('putus setelah sampai'); } })).rejects.toThrow('putus');
    expect(await jumlahMenunggu(laptop)).toBe(1);
    await sinkron(0, 1);
    expect([await nama(laptop), await nama(hp), await jumlahMenunggu(laptop)]).toEqual([['Ditulis di kampus'], ['Ditulis di kampus'], 0]);
  });

  it('yang diubah selagi dikirim tetap terkirim berikutnya', async () => {
    const { db: [laptop, hp], server, sinkron } = await perangkat();
    const id = await tambah(laptop.tugas, tugas('Awal'));
    await sinkronkan(laptop, { ...server, kirim: async b => { await server.kirim(b); await ubah(laptop.tugas, id, { nama: 'Diubah lagi' }); } });
    expect(await jumlahMenunggu(laptop)).toBe(1);
    await sinkron(0, 1);
    expect(await nama(hp)).toEqual(['Diubah lagi']);
  });

  it('jam perangkat yang meleset tidak mengalahkan perubahan berikutnya', async () => {
    const { db: [laptop, hp], sinkron } = await perangkat();
    const id = await denganJam(3600_000, () => tambah(laptop.tugas, tugas('Jam laptop maju')));
    await sinkron(0, 1, 0);
    await denganJam(-3600_000, () => ubah(hp.tugas, id, { nama: 'Jam HP mundur' }));
    await sinkron(1, 0);
    expect(await nama(laptop)).toEqual(['Jam HP mundur']);
  });

  it('lebih dari seribu baris ditarik sampai habis', async () => {
    const { akun, db: [laptop], sinkron } = await perangkat(1);
    await pg.query(`insert into public.baris (pemilik, tabel, id, isi, diubah) select $1::uuid, 'tugas', 'n' || n, jsonb_build_object('nama', 'T' || n), n from generate_series(1, 2350) n`, [akun]);
    await sinkron(0);
    expect(await laptop.tugas.count()).toBe(2350);
  });

  it('jenis data yang belum dikenal ditarik ulang setelah app diperbarui', async () => {
    const { server, db: [laptop], sinkron } = await perangkat(1);
    await server.kirim([{ tabel: 'dari-versi-baru', id: 'p', isi: {}, diubah: 1, dihapus: null }]);
    await sinkron(0);
    const ditarik = vi.fn(server.tarik);
    await laptop.sinkron.update('utama', { jenis: 'versi lama' });
    await sinkronkan(laptop, { ...server, tarik: ditarik });
    expect(ditarik).toHaveBeenCalledWith(null);
  });

  it('tiga perangkat dengan perubahan acak akhirnya selalu sama', async () => {
    let benih = 7;
    const acak = (n: number) => (benih = (benih * 48271) % 2147483647) % n;
    for (let ronde = 0; ronde < 12; ronde++) {
      const { db, sinkron } = await perangkat(3), id: string[] = [];
      for (let n = 0; n < 40; n++) {
        const p = acak(3), kerja = acak(10), pilih = id.length ? id[acak(id.length)] : '';
        if (kerja < 3) id.push(await tambah(db[p].tugas, tugas(`t${n}`)));
        else if (kerja < 7 && (await db[p].tugas.get(pilih))) await denganJam(acak(2000) - 1000, () => ubah(db[p].tugas, pilih, kerja === 6 ? { dihapus: acak(2) ? 1 : null } : { nama: `t${n}` }));
        else await sinkron(p);
      }
      await sinkron(0, 1, 2, 0, 1, 2);
      const isi = await Promise.all(db.map(async d => (await d.tugas.orderBy('id').toArray()) as Tugas[]));
      expect(isi[0]).toHaveLength(id.length);
      expect(isi[1]).toEqual(isi[0]);
      expect(isi[2]).toEqual(isi[0]);
      expect(await Promise.all(db.map(jumlahMenunggu))).toEqual([0, 0, 0]);
    }
  }, 40_000);
});

describe('keamanan', () => {
  const baris = { tabel: 'tugas', id: 'x', isi: { nama: 'Rahasia' }, diubah: 1, dihapus: null };

  it('akun lain tidak bisa membaca, menulis, atau mengambil alih', async () => {
    const [saya, lain] = [await akunBaru(), await akunBaru()];
    await serverUntuk(saya).kirim([baris]);
    expect(await sebagai(lain, q => q('select * from public.baris'))).toEqual([]);
    await expect(sebagai(lain, q => q(kirimSql, [saya, JSON.stringify([{ ...baris, diubah: 9 }])]))).rejects.toThrow('row-level security');
    expect(await sebagai(lain, q => q(`update public.baris set isi = '{}' returning id`))).toEqual([]);
    await expect(sebagai(saya, q => q('update public.baris set pemilik = $1, diubah = 5', [lain]))).rejects.toThrow('row-level security');
  });

  it('tanpa login tidak ada akses sama sekali, dan tidak ada yang bisa menghapus baris', async () => {
    await expect(sebagai(null, q => q('select * from public.baris'))).rejects.toThrow('permission denied');
    await expect(sebagai(null, q => q(`insert into public.baris (tabel, id, isi, diubah) values ('tugas', 'y', '{}', 1)`))).rejects.toThrow('permission denied');
    await expect(sebagai(await akunBaru(), q => q('delete from public.baris'))).rejects.toThrow('permission denied');
  });
});
