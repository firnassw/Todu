import { useSyncExternalStore } from 'react';
import type { Kesibukan } from '../aturan/kelas';
import { gambarJalan, Karakter } from './Gambar';

// Batu di gambar latar laptop, dari yang terdekat: kiri, atas, lebar, tinggi di bingkai desain 1440 x 900.
const BATU = [[526, 784, 207, 56], [536, 743.5, 165, 50], [530.5, 705, 166, 41], [541, 677, 137, 28.5], [539, 651, 143, 27], [546, 630, 118, 25], [541, 608, 133, 24], [557, 590, 120, 20], [582, 573, 87, 17]];
/** Besar karakter di tiap batu, makin jauh makin kecil. */
const BESAR = [128, 124, 120, 104, 96, 88, 80, 70, 60];

const ukuranLayar = (ubah: () => void) => { addEventListener('resize', ubah); return () => removeEventListener('resize', ubah); };
/** Di jendela yang pendek, batu terdekat ada di luar layar, jadi jalannya mulai dari batu pertama yang utuh. */
const batuPertama = () => { const u = Math.max(innerWidth / 1440, innerHeight / 900), n = BATU.findIndex(([, y, , t]) => (y + t) * u < innerHeight - 6); return n < 0 ? BATU.length - 1 : n; };

const letak = (x: number, y: number, lebar: number, tinggi: number) => ({ left: `calc(50% + ${x - 720} * var(--u))`, top: `calc(${y} * var(--u))`, width: `calc(${lebar} * var(--u))`, height: `calc(${tinggi} * var(--u))` });

type Props = { jumlah: number; /** Urutan langkah yang sedang dikerjakan, mulai dari 0. */ kini: number; selesai?: boolean; /** Langkah sekarang telat: batunya oranye. */ cemas?: boolean; muka?: Kesibukan; judul?: string; isi?: string; /** Kartu di kanannya panjang, jadi tidak ada ruang untuk keterangan di batu yang dekat. */ ramai?: boolean };

/** Langkah projek di jalan batu, hanya di laptop. Batu hijau sudah selesai, dan karakternya berdiri di langkah sekarang. */
export function JalanBatu({ jumlah, kini, selesai, cemas, muka = cemas ? 'padat' : 'longgar', judul, isi, ramai }: Props) {
  const awal = useSyncExternalStore(ukuranLayar, batuPertama), jalan = BATU.slice(awal), muat = jalan.length;
  // Kalau langkahnya lebih banyak dari batunya, posisinya dibagi rata sampai batu terjauh.
  const batuKe = (n: number) => (jumlah <= muat ? n : Math.round((n * (muat - 1)) / (jumlah - 1)));
  const sini = Math.max(0, Math.min(muat - 1, batuKe(Math.min(kini, jumlah - 1)))), [x, y, lebar, tinggi] = jalan[sini], besar = BESAR[awal + sini], kaki = y + tinggi / 2;
  // Batu yang jauh sejajar dengan kartu, jadi keterangannya dipendekkan sampai tepi kartu.
  const jauh = awal + sini > 2, kiri = x + lebar / 2 + besar / 2 + 16 - 720;
  return (
    <div className="jalan hanya-laptop" aria-hidden="true">
      {jalan.map(([bx, by, bl, bt], n) => (n < sini || (n === sini && (cemas || selesai))) && (
        <i key={by} className="batu-jalan" style={{ ...letak(bx, by, bl, bt), ...gambarJalan(n < sini ? 'hijau' : cemas ? 'oranye' : 'hijau-polos') }} />
      ))}
      <Karakter jenis={muka} style={letak(x + lebar / 2 - besar / 2, kaki - besar * 0.84, besar, besar)} />
      {judul && (jauh || !ramai) && <p className={`kaca ket-jalan ${jauh ? 'sempit' : ''}`} style={{ left: `calc(50% + ${kiri} * var(--u))`, maxWidth: jauh ? `calc(50% - ${kiri} * var(--u) - var(--kanan) - var(--tepi) - 14px)` : undefined, top: `calc(${kaki - besar * 0.5} * var(--u))` }}><strong>{judul}</strong><small>{isi}</small></p>}
    </div>
  );
}
