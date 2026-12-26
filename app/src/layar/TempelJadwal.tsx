import { useMemo, useState, type ReactNode } from 'react';
import { bacaJadwal, tabelDariTeks, type BarisJadwal } from '../aturan/bacaJadwal';
import { menitDari, singkatRuang, tebakKesibukan, type DataJadwal } from '../aturan/kelas';
import { HARI } from '../aturan/waktu';
import { Centang, Ikon, Tanda } from '../bagian/Gambar';
import { Judul } from '../bagian/Judul';
import { Alas, AksiLayar, BarisPilih, KepalaIsi, Pemandu, Seminggu, TigaLangkah, type Warna } from '../bagian/Kendali';
import { Lembar } from '../bagian/Lembar';
import { LembarHari, LembarJam, LembarTeks } from '../bagian/LembarIsian';
import type { IsiPesan } from '../bagian/Rangka';
import { ubah, type DbTodu } from '../data/db';
import { bacaPapanKlip } from '../data/hp';
import { bisaBatal, lengkap, simpanRencana, susunRencana, type BarisLengkap, type JenisPerubahan } from '../data/jadwal';
import { ruangTerpakai } from './Kuliah';

type Baris = BarisJadwal & { kunci: number; pretest?: boolean; matkulId?: string };

/** Tabel dari halaman web, lengkap dengan sel yang digabung. Lebih akurat daripada teks polosnya. */
function tabelDariHtml(html: string): string[][] {
  const isi = new DOMParser().parseFromString(html, 'text/html'), hasil: string[][] = [];
  for (const tabel of isi.querySelectorAll('table')) {
    if (tabel.querySelector('table')) continue;
    const kisi: string[][] = [...tabel.rows].map(() => []);
    [...tabel.rows].forEach((tr, y) => {
      let x = 0;
      for (const sel of tr.cells) {
        while (kisi[y][x] !== undefined) x++;
        sel.querySelectorAll('br').forEach(e => e.replaceWith('\n'));
        sel.querySelectorAll('div, p, li').forEach(e => e.append('\n'));
        const teks = (sel.textContent ?? '').trim();
        for (let b = 0; b < sel.rowSpan && kisi[y + b]; b++) for (let k = 0; k < sel.colSpan; k++) kisi[y + b][x + k] = k ? '' : teks;
        x += sel.colSpan;
      }
    });
    hasil.push(...kisi.map(b => Array.from(b, s => s ?? '')));
  }
  return hasil;
}

const jumlah = (n: number, kata: string) => `${n} ${kata}`;
const jamnya = (b: BarisJadwal) => (b.mulai && b.selesai ? `${b.mulai}-${b.selesai}` : '');
function yangKurang(b: BarisJadwal) {
  if (!b.nama) return 'Nama kosong';
  if (!b.mulai || !b.selesai) return b.hari === null ? 'Hari dan jam kosong' : 'Jam kosong';
  return b.hari === null ? 'Hari kosong' : 'Jam salah';
}

/** Karakter tak terlihat di sekitar tanda hubungnya menjaga "pre-test" tetap satu baris. */
export const JUDUL_PRETEST = 'Ada pre\u2060-\u2060test?';

/** Kepala layar di Panduan awal, dengan nomor langkahnya. */
type KepalaPanduan = (nomor: number, judul: string, kembali?: () => void, /** null: langkah ini tidak bisa dilewati. */ lewat?: null) => ReactNode;
type Props = { data: DataJadwal; db: DbTodu; pesan: (p: IsiPesan) => void; /** Kalau dibuka dari Panduan awal, hasilnya jadi langkah 3. */ panduan?: { kepala: KepalaPanduan; selesai: () => void } };

export function TempelJadwal({ data, db, pesan, panduan }: Props) {
  const ulang = data.jadwal.length > 0;
  const [teks, setTeks] = useState('');
  const [tabel, setTabel] = useState<string[][] | null>(null);
  const [gagal, setGagal] = useState(false);
  const [baris, setBaris] = useState<Baris[] | null>(null);
  const [cek, setCek] = useState(false);
  const pratinjau = useMemo(() => (tabel ? bacaJadwal(tabel) : []), [tabel]);

  const tempel = (isi: string, html = '') => {
    const dariHtml = html.includes('<table') ? tabelDariHtml(html) : [];
    setTabel(bacaJadwal(dariHtml).length ? dariHtml : tabelDariTeks(isi));
    setTeks(isi);
    setGagal(false);
  };
  const kosongkan = () => { setTeks(''); setTabel(null); setGagal(false); };
  const baca = () => {
    const hasil = pratinjau.length ? pratinjau : bacaJadwal(tabelDariTeks(teks));
    if (!hasil.length) return setGagal(true);
    setBaris(hasil.map((b, kunci) => ({ ...b, kunci })));
    setCek(ulang && hasil.every(lengkap));
  };
  const simpan = async (r: ReturnType<typeof susunRencana>, teksPesan: string) => {
    const batal = await bisaBatal(db, [db.matkul, db.jadwal], () => simpanRencana(db, r, data.matkul.map(m => m.singkatan)));
    if (panduan) return panduan.selesai();
    location.hash = '#/kuliah';
    pesan({ teks: teksPesan, batal });
  };

  if (baris && cek) return <YangBerubah kepala={judul => panduan?.kepala(2, judul, () => { setBaris(null); setCek(false); }, null)} data={data} baris={baris as BarisLengkap[]} kembali={() => { setBaris(null); setCek(false); }} simpan={r => simpan(r, 'Jadwal diperbarui')} />;
  if (baris) return <Hasil kepala={panduan?.kepala(3, JUDUL_PRETEST, () => setBaris(null), null)} baris={baris} setBaris={setBaris} data={data} ulang={ulang} kembali={() => setBaris(null)}
    lanjut={() => (ulang ? setCek(true) : simpan(susunRencana(data, baris as BarisLengkap[]), `${jumlah(new Set(baris.map(b => b.nama)).size, 'matkul')} tersimpan`))} />;

  const terisi = !!teks.trim();
  return (
    <main className="tempel">
      {panduan?.kepala(2, 'Tempel jadwal') ?? <section className="dulu lanjutan"><KepalaIsi atas={ulang ? 'Jadwal lama tetap ada' : 'Dari web kampus'} kembali={() => { location.hash = '#/kuliah'; }} /><Judul>{ulang ? 'Tempel ulang' : 'Tempel jadwal'}</Judul></section>}
      <TigaLangkah kelas="hanya-laptop langkah-kiri" isi={[...LANGKAH, 'Tempel di kotak kanan']} />
      <div className="kartu putih kartu-tempel" data-todu-isi="Di atas putih">
        <TigaLangkah kelas="hanya-hp" isi={[...LANGKAH, 'Tempel di kotak ini']} />
        <div className="kotak-tempel">
          {pratinjau.length > 0 ? (
            <div className="pratinjau" tabIndex={0} role="region" aria-label="Isi tabel yang ditempel">
              <p className="judul-kolom"><span>Matkul</span><span>Hari</span><span>Jam</span><span>Ruang</span></p>
              {pratinjau.map((b, n) => <p key={n}><strong>{b.nama}</strong><span>{b.hari ? HARI[b.hari] : '?'}</span><span>{jamnya(b) || '?'}</span><span>{singkatRuang(b.ruang)}</span></p>)}
            </div>
          ) : (
            <textarea value={teks} aria-label="Tabel jadwal" placeholder="Tempel tabel jadwal" spellCheck={false}
              onChange={e => { setTeks(e.target.value); setGagal(false); }}
              onPaste={e => { if (teks.trim()) return; e.preventDefault(); tempel(e.clipboardData.getData('text/plain'), e.clipboardData.getData('text/html')); }} />
          )}
          <div className="bawah-kotak">
            {gagal ? <span role="alert"><Tanda jenis="telat" ikon="salah">Tidak ada jadwal yang terbaca</Tanda></span> : <span>{pratinjau.length ? jumlah(pratinjau.length, pratinjau.length > 8 ? 'baris, geser untuk melihat sisanya' : 'baris') : terisi ? 'Belum terbaca sebagai tabel' : 'Belum ada isi'}</span>}
            {terisi ? <button type="button" aria-label="Kosongkan" onClick={kosongkan}><Ikon nama="tutup" ukuran={20} /></button>
              : 'clipboard' in navigator && <button type="button" aria-label="Tempel" onClick={async () => { const k = await bacaPapanKlip(); if (k) tempel(k.teks, k.html); }}><Ikon nama="tempel" ukuran={22} /></button>}
          </div>
        </div>
      </div>
      <AksiLayar teks="Baca jadwal" bisa={terisi} tekan={baca} />
    </main>
  );
}

/** Pre-test untuk jadwal yang sudah tersimpan. Isinya sama dengan hasil tempel, tetapi hanya pre-test yang bisa diubah. */
export function CekPretest({ data, db, kepala, lanjut }: { data: DataJadwal; db: DbTodu; kepala: ReactNode; lanjut: () => void }) {
  const [baris, setBaris] = useState<Baris[]>(() => data.jadwal.flatMap(({ matkulId, hari, mulai, selesai, ruang }, kunci) => {
    const m = data.matkul.find(m => m.id === matkulId);
    return m ? [{ kunci, matkulId, nama: m.singkatan, pretest: m.pretest, hari, mulai, selesai, ruang, asal: '' }] : [];
  }));
  return <Hasil terkunci kepala={kepala} baris={baris} setBaris={setBaris} data={data} ulang={false} kembali={() => {}} lanjut={async () => {
    for (const m of data.matkul) { const pretest = baris.some(b => b.matkulId === m.id && b.pretest); if (pretest !== m.pretest) await ubah(db.matkul, m.id, { pretest }); }
    lanjut();
  }} />;
}

const LANGKAH = ['Buka jadwal di web kampus', 'Salin seluruh tabelnya'];

type PropsHasil = { kepala?: ReactNode; /** Namanya tidak bisa diubah dari sini. */ terkunci?: boolean; baris: Baris[]; setBaris: (b: Baris[]) => void; data: DataJadwal; ulang: boolean; kembali: () => void; lanjut: () => void };

function Hasil({ kepala, terkunci, baris, setBaris, data, ulang, kembali, lanjut }: PropsHasil) {
  const kurang = baris.filter(b => !lengkap(b)), beres = baris.filter(lengkap) as (BarisLengkap & Baris)[];
  const hariAda = [1, 2, 3, 4, 5, 6].filter(h => beres.some(b => b.hari === h));
  const [pil, setPil] = useState<number>(kurang.length ? 0 : hariAda[0]);
  const [ubahan, setUbahan] = useState<Baris | null>(null);
  const ganti = (b: Baris) => {
    const baru = baris.map(x => (x.kunci === b.kunci ? b : x));
    setBaris(baru);
    if (pil === 0 && baru.every(lengkap)) setPil(b.hari!);
  };
  const buang = (b: Baris) => { const sisa = baris.filter(x => x.kunci !== b.kunci); if (!sisa.length) return kembali(); setBaris(sisa); if (pil === 0 && sisa.every(lengkap)) setPil((sisa[0] as BarisLengkap).hari); };
  const aktif = pil === 0 && !kurang.length ? hariAda[0] : pil && !hariAda.includes(pil) ? (kurang.length ? 0 : hariAda[0]) : pil;
  const terbaca = new Set(beres.map(b => b.nama)).size, satu = kurang[0];
  // Tandanya kolom nama salah terbaca, misalnya yang terambil kode kelas.
  const kembar = beres.length >= 4 && terbaca === 1;

  return (
    <main className="hasil">
      {kepala ?? <section className="dulu lanjutan">
        <KepalaIsi atas={kurang.length ? `Tinggal ${kurang.length === 1 ? 'satu' : kurang.length} baris lagi` : kembar ? 'Nama matkulnya sama semua' : 'Cek dulu sebelum disimpan'} kembali={kembali} />
        <Judul>{`${terbaca} matkul terbaca`}</Judul>
      </section>}
      <div className="pil-kelompok hanya-hp">
        {kurang.length > 0 && <button type="button" className="pil kaca" aria-pressed={aktif === 0} onClick={() => setPil(0)}>Belum lengkap<span className="lencana">{kurang.length}</span></button>}
        {hariAda.map(h => <button key={h} type="button" className="pil kaca" aria-pressed={aktif === h} onClick={() => setPil(h)}>{HARI[h]}<span className="lencana">{beres.filter(b => b.hari === h).length}</span></button>)}
      </div>
      <Seminggu kelas="hanya-laptop" pilih={h => setPil(kurang.some(b => b.hari === h) ? 0 : h)} hari={[1, 2, 3, 4, 5, 6].map(h => {
        const isi = beres.filter(b => b.hari === h), salah = kurang.some(b => b.hari === h);
        return { hari: h, bawah: jumlah(isi.length + kurang.filter(b => b.hari === h).length, 'kelas'), muka: tebakKesibukan(isi.reduce((n, b) => n + menitDari(b.selesai) - menitDari(b.mulai), 0)), dipilih: aktif === 0 ? satu.hari === h : aktif === h, salah };
      })} />
      {aktif === 0 ? <BelumLengkap key={satu.kunci} baris={satu} data={data} ganti={ganti} buang={() => buang(satu)} lengkapi={() => setUbahan(satu)} /> : (
        <div className="kartu putih kartu-hasil" key={aktif} data-todu-isi="Di atas putih">
          <p>{kepala && kembar ? 'Nama matkulnya sama semua. Cek dulu sebelum lanjut.' : ulang ? 'Tekan namanya kalau ada yang salah.' : terkunci ? 'Centang kelas yang ada pre-test.' : 'Centang kelas yang ada pre-test. Kalau ada yang salah baca, tekan namanya.'}</p>
          <ul>
            {beres.filter(b => b.hari === aktif).sort((a, b) => a.mulai.localeCompare(b.mulai)).map(b => (
              <li key={b.kunci} className="baris-hasil">
                <button type="button" disabled={terkunci} onClick={() => setUbahan(b)}>
                  <span className="jam-kelas"><strong>{b.mulai}</strong><small>{b.selesai}</small></span>
                  <span className="nama"><span>{b.nama}</span><small>{singkatRuang(b.ruang) || 'Ruang kosong'}</small></span>
                </button>
                {!ulang && b.pretest && <span className="hanya-laptop"><Tanda jenis="pre-test">Pre-test</Tanda></span>}
                {!ulang && <Centang nama={`Pre-test ${b.nama}`} nyala={!!b.pretest} tekan={() => setBaris(baris.map(x => (x.nama === b.nama ? { ...x, pretest: !b.pretest } : x)))} />}
              </li>
            ))}
          </ul>
        </div>
      )}
      {kepala ? null : kurang.length ? <Pemandu jenis="sedang" judul={`${satu.nama}: ${yangKurang(satu).toLowerCase()}`} isi="Lengkapi di kartu kanan" />
        : kembar ? <Pemandu jenis="padat" judul="Namanya sama semua" isi="Cek dulu sebelum disimpan" />
        : <Pemandu jenis="longgar" judul="Semua baris terbaca" isi={ulang ? 'Tinggal lihat yang berubah' : 'Tinggal cek pre-test tiap hari'} />}
      <AksiLayar teks={ulang ? 'Lihat yang berubah' : kepala ? 'Lanjut' : 'Simpan jadwal'} bisa={!kurang.length} tekan={lanjut} />
      {ubahan && <LembarBaris baris={ubahan} data={data} tutup={() => setUbahan(null)} buang={() => { buang(ubahan); setUbahan(null); }} simpan={b => { ganti(b); setUbahan(null); if (aktif !== 0 && b.hari) setPil(b.hari); }} />}
    </main>
  );
}

/** Isian satu baris jadwal beserta lembar kecilnya, dipakai langsung di kartu laptop dan di dalam lembar HP. */
function useIsian(b: Baris, ubah: (b: Baris) => void, data: DataJadwal, ubahNama: boolean) {
  const [sub, setSub] = useState<'nama' | 'jam' | 'hari' | 'ruang' | null>(null), tutup = () => setSub(null), pakai = (isi: Partial<Baris>) => { ubah({ ...b, ...isi }); tutup(); };
  const isian = (
    <>
      <BarisPilih ikon="jam" warna="oranye" judul="Jam" isi={jamnya(b) || 'Isi jam mulai dan selesai'} tekan={() => setSub('jam')} />
      <BarisPilih ikon="kalender" warna="oranye" judul="Hari" isi={b.hari ? HARI[b.hari] : 'Pilih hari'} tekan={() => setSub('hari')} />
      <BarisPilih ikon="lokasi" warna="biru" judul="Ruang" isi={b.ruang || 'Boleh dikosongkan'} tekan={() => setSub('ruang')} />
      {(ubahNama || !b.nama) && <BarisPilih ikon="kuliah" warna="biru" judul="Nama matkul" isi={b.nama || 'Isi nama matkul'} tekan={() => setSub('nama')} />}
    </>
  );
  const lembar = sub === 'jam' ? <LembarJam key="jam" judul={`Jam ${b.nama}`} awalan={b.hari ? HARI[b.hari] : undefined} mulai={b.mulai} selesai={b.selesai} simpan={(mulai, selesai) => pakai({ mulai, selesai })} tutup={tutup} />
    : sub === 'hari' ? <LembarHari key="hari" judul={`Hari ${b.nama}`} nilai={b.hari} simpan={hari => pakai({ hari })} tutup={tutup} />
    : sub === 'ruang' ? <LembarTeks key="ruang" judul={`Ruang ${b.nama}`} keterangan="Tulis ruangnya seperti di jadwal." label="Ruang" nilai={b.ruang} saran={ruangTerpakai(data, b.ruang).slice(0, 6)} maks={60} simpan={ruang => pakai({ ruang })} tutup={tutup} />
    : sub === 'nama' ? <LembarTeks key="nama" judul="Nama matkul" keterangan="Tulis nama lengkapnya. Singkatannya dibuat otomatis." label="Nama matkul" nilai={b.nama} maks={100} boleh={v => (v ? '' : 'Nama matkul wajib diisi.')} simpan={nama => pakai({ nama })} tutup={tutup} /> : null;
  return { isian, lembar };
}

function BelumLengkap({ baris, data, ganti, buang, lengkapi }: { baris: Baris; data: DataJadwal; ganti: (b: Baris) => void; buang: () => void; lengkapi: () => void }) {
  const { isian, lembar } = useIsian(baris, ganti, data, false);
  return (
    <>
      <div className="kartu putih kartu-lengkapi" data-todu-isi="Di atas putih">
        <div className="kepala-lengkapi">
          <h2>{baris.nama || 'Tanpa nama'}</h2>
          <Tanda jenis="telat" ikon="salah">{yangKurang(baris)}</Tanda>
          <p className="hanya-hp">{[baris.hari && HARI[baris.hari], baris.ruang].filter(Boolean).join(', ') || 'Hari dan ruang belum terbaca'}</p>
        </div>
        <div className="hanya-laptop isian-lembar">{isian}</div>
        <div className="teks-asli">
          <div><small>Dari teksmu</small><p>{baris.asal}</p></div>
          <button type="button" className="tombol hanya-laptop" onClick={buang}>Lewati</button>
        </div>
        <div className="aksi hanya-hp">
          <button type="button" className="tombol gelap" onClick={lengkapi}>Lengkapi</button>
          <button type="button" className="tombol" onClick={buang}>Lewati baris ini</button>
        </div>
      </div>
      {lembar}
    </>
  );
}

function LembarBaris({ baris, data, simpan, buang, tutup }: { baris: Baris; data: DataJadwal; simpan: (b: Baris) => void; buang: () => void; tutup: () => void }) {
  const [draf, setDraf] = useState(baris), { isian, lembar } = useIsian(draf, setDraf, data, true);
  if (lembar) return lembar;
  return (
    <Lembar judul={lengkap(baris) ? `Ubah ${draf.nama}` : `Lengkapi ${draf.nama}`} keterangan={lengkap(draf) ? 'Semua bagian yang wajib sudah terisi.' : `${yangKurang(draf)}.`} tutup={tutup}>
      <div className="isian-lembar">{isian}</div>
      <div className="aksi">
        <button type="button" className="tombol gelap" disabled={!lengkap(draf)} onClick={() => simpan(draf)}>Simpan</button>
        <button type="button" className="tombol" onClick={buang}>Buang baris</button>
      </div>
    </Lembar>
  );
}

const GAMBAR: Record<JenisPerubahan, [string, Warna]> = { hari: ['kalender', 'oranye'], jam: ['jam', 'oranye'], ruang: ['lokasi', 'biru'], baru: ['tambah', 'hijau'], hilang: ['hapus', 'oranye'] };

function YangBerubah({ kepala, data, baris, simpan, kembali }: { kepala: (judul: string) => ReactNode; data: DataJadwal; baris: BarisLengkap[]; simpan: (r: ReturnType<typeof susunRencana>) => void; kembali: () => void }) {
  const r = useMemo(() => susunRencana(data, baris), [data, baris]), ada = r.perubahan.length > 0, berubah = new Set(r.perubahan.flatMap(p => p.hari)), judul = ada ? `${r.perubahan.length} matkul berubah` : 'Tidak ada yang berubah', khusus = kepala(judul);
  return (
    <main className="hasil">
      {khusus ?? <section className="dulu lanjutan"><KepalaIsi atas="Dibanding jadwal lama" kembali={kembali} /><Judul>{judul}</Judul></section>}
      <Seminggu kelas="hanya-laptop" pilih={() => {}} hari={[1, 2, 3, 4, 5, 6].map(h => {
        const isi = baris.filter(b => b.hari === h);
        return { hari: h, bawah: jumlah(isi.length, 'kelas'), muka: tebakKesibukan(isi.reduce((n, b) => n + menitDari(b.selesai) - menitDari(b.mulai), 0)), dipilih: berubah.has(h) };
      })} />
      <div className="kartu putih kartu-berubah" data-todu-isi="Di atas putih">
        {ada && <ul>{r.perubahan.map(p => <li key={p.nama} className="baris-pilih"><Alas warna={GAMBAR[p.jenis][1]}><Ikon nama={GAMBAR[p.jenis][0]} ukuran={22} /></Alas><span className="isi-baris"><strong>{p.nama}</strong><small>{p.teks}</small></span></li>)}</ul>}
        <p>{!ada ? 'Tabel ini sama dengan jadwal yang sudah tersimpan.' : r.tetap ? `${jumlah(r.tetap, 'matkul')} lain dan tanda pre-test tetap.` : 'Jadwal lama diganti semua. Pre-test bisa ditandai lagi di Ubah matkul.'}</p>
      </div>
      {/* Daftar yang panjang memakai tempat gelembungnya. */}
      {!khusus && r.tetap > 0 && r.perubahan.length <= 3 && <Pemandu jenis="longgar" judul={`${jumlah(r.tetap, 'matkul')} tetap`} isi="Tanda pre-test tidak hilang" />}
      <AksiLayar teks={ada ? 'Simpan jadwal' : khusus ? 'Lanjut' : 'Kembali ke Kuliah'} tekan={() => (ada || khusus ? simpan(r) : (location.hash = '#/kuliah'))} batal={ada && !khusus ? () => { location.hash = '#/kuliah'; } : undefined} />
    </main>
  );
}
