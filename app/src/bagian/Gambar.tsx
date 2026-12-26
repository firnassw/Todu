import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Kesibukan } from '../aturan/kelas';
import hp from '../aset/latar/hp.webp';
import hpMalam from '../aset/latar/hp-malam.webp';
import laptop from '../aset/latar/laptop.webp';
import laptopMalam from '../aset/latar/laptop-malam.webp';
import { Aktor, muat3d, pasangkan, siap3d } from './batu3d';
import { diam, kaget, masihSenang, senangi } from './gerak';

const muat = (berkas: Record<string, string>) => Object.fromEntries(Object.entries(berkas).map(([p, isi]) => [p.split('/').at(-1)!.replace('.svg', ''), isi]));
const ikon = muat(import.meta.glob<string>('../aset/ikon/*.svg', { query: '?raw', import: 'default', eager: true }));
const menu = muat(import.meta.glob<string>('../aset/menu/*.svg', { query: '?raw', import: 'default', eager: true }));
const mungil = muat(import.meta.glob<string>('../aset/mungil/*.svg', { query: '?raw', import: 'default', eager: true }));

const Svg = ({ isi, ukuran, kelas = '' }: { isi: string; ukuran?: number; kelas?: string }) => (
  <span className={`ikon ${kelas}`} style={{ width: ukuran, height: ukuran }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: isi }} />
);

/** Ikon dua lapis. Warnanya mengikuti warna teks di sekitarnya. */
export const Ikon = ({ nama, ukuran = 24 }: { nama: string; ukuran?: number }) => <Svg isi={ikon[nama]} ukuran={ukuran} />;
export const IkonMenu = ({ nama, aktif }: { nama: string; aktif: boolean }) => <Svg isi={(aktif ? menu : ikon)[nama]} />;

const batu3d = Object.fromEntries(Object.entries(import.meta.glob<string>('../aset/batu3d/*.webp', { import: 'default', eager: true })).map(([p, u]) => [p.split('/').at(-1)!.replace('.webp', ''), u]));
const alamat = (nama: string) => `url("${batu3d[nama]}")`;

/** Gambar tiap raut sebagai variabel CSS. Yang dipakai (besar, malam, atau kecil) dipilih di app.css, jadi browser hanya mengunduh yang tampil. */
const RAUT = Object.fromEntries((['longgar', 'sedang', 'padat', 'libur'] as Kesibukan[]).map(k => [k, Object.fromEntries(['badan', 'mata', 'mulut', 'senang'].flatMap(l =>
  [['', ''], ['malam-', '-malam'], ['kecil-', '-kecil']].filter(([awal]) => batu3d[`${awal}${k}-${l}`]).map(([awal, akhir]) => [`--${l}${akhir}`, alamat(`${awal}${k}-${l}`)])))])) as unknown as Record<Kesibukan, CSSProperties>;

/** Badan, mulut, mata, dan raut senang yang biasanya tersembunyi. Batu yang tidur (libur) tidak punya mata untuk dikedipkan. */
const Lapisan = ({ jenis }: { jenis: Kesibukan }) => <><i className="lapis badan" /><i className="lapis mulut" />{jenis !== 'libur' && <><i className="lapis mata" /><i className="lapis raut-senang" /></>}</>;

/** Karakter batu kesibukan ukuran kecil: gambar 3D yang berlapis, selalu tampak depan supaya rautnya terbaca. */
export const Batu = ({ jenis }: { jenis: Kesibukan }) => <span className="batu" data-jenis={jenis} style={RAUT[jenis]} aria-hidden="true"><Lapisan jenis={jenis} /></span>;

/** Karakter besar yang bisa menoleh. Gambar diamnya tampil dulu sampai model 3D-nya siap, atau seterusnya kalau perangkatnya tidak mendukung. */
function BatuBesar({ jenis }: { jenis: Kesibukan }) {
  const batu = useRef<HTMLSpanElement>(null), kanvas = useRef<HTMLCanvasElement>(null), aktor = useRef<Aktor | null>(null), [hidup, setHidup] = useState(siap3d);
  useLayoutEffect(() => {
    let lepas = false;
    // Saat diam pun sedikit menyerong: di laptop ke arah daftar di kanan, di HP ke arah judul di kiri.
    const a = new Aktor(kanvas.current!, jenis, innerWidth >= 1024 ? 13 : -13, () => setHidup(false));
    aktor.current = a;
    pasangkan(batu.current!, a);
    if (siap3d()) a.gambar();
    else muat3d().then(bisa => { if (bisa && !lepas) { a.gambar(); setHidup(true); } });
    return () => { lepas = true; a.lepas(); };
    // Rautnya diurus efek di bawah, jadi batunya tidak dibuat ulang tiap berganti raut.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => { aktor.current!.ganti(jenis, diam()); }, [jenis]);
  return <span ref={batu} className={hidup ? 'batu hidup' : 'batu'} data-jenis={jenis} style={RAUT[jenis]} aria-hidden="true">{!hidup && <Lapisan jenis={jenis} />}<canvas ref={kanvas} /></span>;
}

/** Batu 3D di jalan laptop, siang dan malam. */
export const gambarJalan = (nama: 'hijau' | 'hijau-polos' | 'oranye') => ({ '--siang': alamat(`jalan-${nama}`), '--malam': alamat(`malam-jalan-${nama}`) }) as CSSProperties;

const sudahDimuat = new Set<string>();
/** Raut besar lainnya diunduh lebih awal, supaya batunya tidak kosong sesaat waktu berganti raut. */
function muatRaut() {
  if (siap3d()) return;
  const awal = document.documentElement.dataset.todu === 'Malam' ? 'malam-' : '';
  for (const [nama, u] of Object.entries(batu3d)) if (new RegExp(`^${awal}(longgar|sedang|padat|libur)-`).test(nama) && !sudahDimuat.has(u)) { sudahDimuat.add(u); new Image().src = u; }
}

/** Tumpukan batu: satu untuk langkah kecil, dua sedang, tiga besar. */
export const TumpukanBatu = ({ ukuran }: { ukuran: 1 | 2 | 3 }) => <i className="tumpukan" style={{ backgroundImage: alamat(`tumpuk-${ukuran}`) }} aria-hidden="true" />;

/** Batu kecil 3D yang meregang mengikuti kotaknya. Polos (hijau, kuning, oranye, biru), bertanda, atau cekungan kosong. */
/** Di kartu terang bibir cekungannya lebih gelap, supaya tetap terlihat kosong dan bukan batu abu-abu. */
const KOSONG = { '--kaca': alamat('mini-kosong'), '--terang': alamat('mini-kosong-terang') } as CSSProperties;
export type JenisMini = 'hijau' | 'kuning' | 'oranye' | 'biru' | 'beres' | 'telat' | 'kini' | 'kosong' | 'tanda';
export const BatuMini = ({ jenis }: { jenis: JenisMini }) => <i className={`batu-mini mini-${jenis}`} style={jenis === 'kosong' ? KOSONG : { backgroundImage: alamat(`mini-${jenis}`) }} aria-hidden="true" />;

/** Tombol centang besar: alas putih yang berubah hijau, centang, dan percikannya. */
export const TandaiBesar = () => <>{(['putih', 'hijau', 'centang', 'percik'] as const).map(l => <i key={l} className={`tandai-${l}`} style={{ backgroundImage: alamat(`tandai-${l}`) }} aria-hidden="true" />)}</>;

/** Kotak centang: cekungan kosong yang terisi batu hijau. Centangnya lapisan sendiri supaya bisa digoreskan. */
export const Centang = ({ nama, nyala, tekan }: { nama: string; nyala: boolean; tekan: () => void }) => (
  <button type="button" className="centang" role="checkbox" aria-checked={nyala} aria-label={nama} onClick={tekan}>
    <BatuMini jenis="kosong" />
    {nyala && <><BatuMini jenis="hijau" /><BatuMini jenis="tanda" /></>}
  </button>
);

/** Karakter besar yang berdiri di samping jalan batu. Kalau ditekan, batunya melompat senang. */
export function Karakter({ jenis, style }: { jenis: Kesibukan; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null), lama = useRef(jenis);
  useEffect(() => { if (masihSenang()) senangi(ref.current!.firstElementChild!); const t = setTimeout(muatRaut, 1200); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (lama.current === jenis) return;
    lama.current = jenis;
    kaget(ref.current!.firstElementChild!, jenis === 'padat');
  }, [jenis]);
  return <div className="karakter" ref={ref} style={style} onClick={() => senangi(ref.current!.firstElementChild!)}><BatuBesar jenis={jenis} /><i className="sentuh" /></div>;
}

export const Tanda = ({ jenis, ikon: gambar = jenis, children }: { jenis: 'telat' | 'hari-ini' | 'selesai' | 'pre-test'; ikon?: string; children: React.ReactNode }) => (
  <span className={`tanda tanda-${jenis}`}><Svg isi={mungil[gambar]} ukuran={14} />{children}</span>
);

const Pemandangan = ({ kecil, lebar, tampil }: { kecil: string; lebar: string; tampil: boolean }) => (
  <picture className={tampil ? 'tampil' : ''}>
    <source media="(min-width: 1024px)" srcSet={lebar} />
    <img src={kecil} alt="" />
  </picture>
);

/** Pagi dan malam ditumpuk supaya bergantinya halus. Yang belum pernah dipakai tidak diunduh. */
export function Latar({ malam }: { malam: boolean }) {
  const [pernah, setPernah] = useState({ pagi: !malam, malam });
  if (!pernah[malam ? 'malam' : 'pagi']) setPernah({ pagi: true, malam: true });
  return (
    <div className="latar" aria-hidden="true">
      {pernah.pagi && <Pemandangan kecil={hp} lebar={laptop} tampil={!malam} />}
      {pernah.malam && <Pemandangan kecil={hpMalam} lebar={laptopMalam} tampil={malam} />}
    </div>
  );
}

export const Merek = () => <div className="merek"><img src="/ikon-192.png" alt="" /><span>Todu</span></div>;
