import { useSyncExternalStore } from 'react';
import type { Kesibukan } from '../aturan/kelas';
import { tanggalPanjang, tanggalPendek } from '../aturan/waktu';
import { Batu, Ikon, IkonMenu, Merek } from './Gambar';
import { gantiLayar } from './gerak';

export const HALAMAN = { 'hari-ini': 'Hari ini', projek: 'Projek', kuliah: 'Kuliah' } as const;
type DiMenu = keyof typeof HALAMAN;
export type Halaman = DiMenu | 'pengaturan' | 'panduan';

/** Alamat yang sedang ditampilkan. Baru ikut location.hash saat peralihannya mulai, supaya layar lama sempat memudar. */
let alamat = '';
const gulir = new Map<string, number>();
/** Hari lain di Kuliah tetap layar yang sama, jadi tidak perlu peralihan. */
const layarDari = (a: string) => (a.length < 3 ? '#/hari-ini' : a.replace(/\/\d{4}-\d\d-\d\d$/, ''));

function pantauAlamat(ubah: () => void) {
  const pindah = () => {
    const lama = layarDari(alamat), baru = layarDari(location.hash);
    if (lama === baru) { alamat = location.hash; return ubah(); }
    gulir.set(lama, scrollY);
    // Layar yang dibuka mulai dari atas. Kalau mundur, posisinya kembali seperti saat ditinggal.
    gantiLayar(() => { alamat = location.hash; ubah(); }, () => scrollTo(0, lama.startsWith(baru) ? gulir.get(baru) ?? 0 : 0));
  };
  alamat = location.hash;
  addEventListener('hashchange', pindah);
  return () => removeEventListener('hashchange', pindah);
}

/** Halaman disimpan di alamat (#/kuliah/tempel), jadi tombol kembali di HP dan browser tetap berfungsi. */
export function useAlamat(): { halaman: Halaman; sisa: string[] } {
  const hash = useSyncExternalStore(pantauAlamat, () => alamat);
  const [halaman, ...sisa] = hash.slice(2).split('/');
  return halaman in HALAMAN || halaman === 'pengaturan' || halaman === 'panduan' ? { halaman: halaman as Halaman, sisa } : { halaman: 'hari-ini', sisa: [] };
}

const layarLebar = typeof matchMedia === 'undefined' ? null : matchMedia('(min-width: 1024px)');
/** Lebar layar laptop, sama dengan batas di CSS. */
export const useLaptop = () => useSyncExternalStore(ubah => { layarLebar?.addEventListener('change', ubah); return () => layarLebar?.removeEventListener('change', ubah); }, () => !!layarLebar?.matches);

const useOnline = () => useSyncExternalStore(
  ubah => { addEventListener('online', ubah); addEventListener('offline', ubah); return () => { removeEventListener('online', ubah); removeEventListener('offline', ubah); }; },
  () => navigator.onLine,
);

export function Kepala({ sekarang, kesibukan }: { sekarang: Date; kesibukan: Kesibukan }) {
  const online = useOnline();
  return (
    <header className="kepala">
      <Merek />
      <a className={`chip-hari kaca ${online ? '' : 'ringkas'}`} href="#/kuliah" aria-label={`${tanggalPanjang(sekarang)}, kesibukan ${kesibukan}. Buka Kuliah`}>
        <span className="muka"><Batu jenis={kesibukan} /></span>
        <span className="panjang">{tanggalPanjang(sekarang)}</span>
        <span className="pendek">{tanggalPendek(sekarang).replace(' ', ', ')}</span>
      </a>
      {!online && <span className="offline" role="status"><Ikon nama="offline" ukuran={22} />Offline</span>}
      <a className="tombol-ikon kaca" aria-label="Pengaturan" href="#/pengaturan"><Ikon nama="pengaturan" /></a>
    </header>
  );
}

export function Menu({ halaman, tambah }: { halaman: Halaman; tambah: () => void }) {
  return (
    <nav className="menu" aria-label="Menu utama">
      {(Object.keys(HALAMAN) as DiMenu[]).map(h => (
        <a key={h} href={`#/${h}`} aria-current={h === halaman ? 'page' : undefined}>
          <IkonMenu nama={h} aktif={h === halaman} />
          <span>{HALAMAN[h]}</span>
        </a>
      ))}
      <button type="button" className="tombol-tambah" aria-label="Tambah tugas" onClick={tambah}><Ikon nama="tambah" ukuran={28} /></button>
    </nav>
  );
}

export type IsiPesan = { teks: string; batal?: () => void };

export const Pesan = ({ pesan, tutup }: { pesan: IsiPesan | null; tutup: () => void }) => (
  <div className="tempat-pesan" role="status">
    {pesan && (
      <div className="pesan">
        <span>{pesan.teks}</span>
        {pesan.batal && <button type="button" onClick={() => { pesan.batal!(); tutup(); }}>Batalkan</button>}
      </div>
    )}
  </div>
);
