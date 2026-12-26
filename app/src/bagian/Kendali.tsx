import { useRef, type ReactNode } from 'react';
import { NAMA_KESIBUKAN, POIN, type Kesibukan } from '../aturan/kelas';
import { HARI } from '../aturan/waktu';
import { Batu, BatuMini, Ikon, Karakter } from './Gambar';

export type Warna = 'biru' | 'hijau' | 'kuning' | 'oranye';

/** Ikon di atas batu berwarna. */
export const Alas = ({ warna, children }: { warna: Warna; children: ReactNode }) => <span className="alas-ikon"><BatuMini jenis={warna} />{children}</span>;

type PropsBaris = { ikon: string; warna: Warna; judul?: ReactNode; isi: ReactNode; tekan?: () => void; akhir?: ReactNode; /** Judulnya yang besar, isinya keterangan. */ terbalik?: boolean };

export function BarisPilih({ ikon, warna, judul, isi, tekan, akhir, terbalik }: PropsBaris) {
  const dalam = (
    <>
      <Alas warna={warna}><Ikon nama={ikon} ukuran={22} /></Alas>
      <span className="isi-baris">{!terbalik && judul && <small>{judul}</small>}<strong>{isi}</strong>{terbalik && <small>{judul}</small>}</span>
      {akhir ?? (tekan && !terbalik && <Ikon nama="lanjut" ukuran={20} />)}
    </>
  );
  return tekan ? <button type="button" className="baris-pilih" onClick={tekan}>{dalam}</button> : <div className="baris-pilih">{dalam}</div>;
}

export const Pemilih = <T extends string>({ nama, pilihan, nilai, pilih }: { nama: string; pilihan: [T, string][]; nilai: T; pilih: (v: T) => void }) => (
  <div className="pemilih" role="radiogroup" aria-label={nama}>
    {pilihan.map(([v, teks]) => <button key={v} type="button" role="radio" aria-checked={v === nilai} onClick={() => pilih(v)}>{teks}</button>)}
  </div>
);

/** Tersenyum saat nyala, tidur saat mati. */
export const Sakelar = ({ nama, nyala, ubah }: { nama: string; nyala: boolean; ubah: (v: boolean) => void }) => (
  <button type="button" className="sakelar" role="switch" aria-checked={nyala} aria-label={nama} onClick={() => ubah(!nyala)}>
    <svg viewBox="0 0 26 26" width="26" height="26" fill="none" stroke="#17231F" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      {nyala ? <><path d="M9 10.5v1.6M17 10.5v1.6" strokeWidth="2" /><path d="M9.5 15.5c1.6 2 5.4 2 7 0" /></> : <path d="M6.8 11.5c.8 1 2.6 1 3.4 0M15.8 11.5c.8 1 2.6 1 3.4 0M11.5 16h3" />}
    </svg>
  </button>
);

export const PilihKesibukan = ({ nilai, ubah }: { nilai: Kesibukan; ubah: (k: Kesibukan) => void }) => (
  <div className="pilih-kesibukan" role="radiogroup" aria-label="Kesibukan">
    {(Object.keys(NAMA_KESIBUKAN) as Kesibukan[]).map(k => (
      <button key={k} type="button" role="radio" aria-checked={k === nilai} onClick={() => ubah(k)}>
        <span className="lingkaran"><Batu jenis={k} /></span><strong>{NAMA_KESIBUKAN[k]}</strong><small>{POIN[k]} poin</small>
      </button>
    ))}
  </div>
);

/** Isian satu baris dengan label kecil di atasnya. */
export const IsianKotak = ({ label, ikon, nilai, ubah, maks, petunjuk }: { label: string; ikon: string; nilai: string; ubah: (v: string) => void; maks: number; petunjuk?: string }) => (
  <label className="isian-teks isian-kotak">
    <Ikon nama={ikon} ukuran={24} />
    <span><small>{label}</small><input value={nilai} onChange={e => ubah(e.target.value)} placeholder={petunjuk} maxLength={maks} autoComplete="off" /></span>
  </label>
);

/** Petunjuk bernomor untuk layar yang meminta menyalin sesuatu. */
export const TigaLangkah = ({ kelas, isi }: { kelas: string; isi: ReactNode[] }) => (
  <ol className={`langkah ${kelas}`}>{isi.map((l, n) => <li key={n} className="kaca"><span className="nomor"><BatuMini jenis="kuning" /><span>{n + 1}</span></span>{l}</li>)}</ol>
);

export type HariPilihan = { hari: number; muka: Kesibukan; bawah?: string; dipilih: boolean; ini?: boolean; salah?: boolean };

export const Seminggu = ({ hari, pilih, kelas = '' }: { hari: HariPilihan[]; pilih: (hari: number) => void; kelas?: string }) => (
  <div className={`seminggu ${kelas}`} role="group" aria-label="Pilih hari">
    {hari.map(h => (
      <button key={h.hari} type="button" className={`hari kaca ${h.ini ? 'ini' : ''}`} aria-pressed={h.dipilih} onClick={() => pilih(h.hari)}
        aria-label={[HARI[h.hari], h.bawah, h.muka, h.salah && 'perlu dicek'].filter(Boolean).join(', ')}>
        {h.salah && <span className="tanda-seru"><BatuMini jenis="telat" /></span>}
        <span>{HARI[h.hari].slice(0, 3)}</span>
        <Batu jenis={h.muka} />
        {h.bawah && <small>{h.bawah}</small>}
      </button>
    ))}
  </div>
);

/** Bagian atas layar yang dibuka dari layar lain: tombol kembali, keterangan, dan tombol tambahan. */
export const KepalaIsi = ({ atas, batal, kembali, children }: { atas: string; batal?: boolean; kembali: () => void; children?: ReactNode }) => (
  <header className="kepala-isi">
    <button type="button" className="tombol-ikon kaca" aria-label={batal ? 'Batal' : 'Kembali'} onClick={kembali}><Ikon nama={batal ? 'tutup' : 'kembali'} /></button>
    {children}
    <p className="atas-judul">{atas}</p>
  </header>
);

/** Tombol utama layar: menempel di bawah pada HP, di kiri bawah pada laptop. */
export const AksiLayar = ({ teks, bisa = true, tekan, batal, lain }: { teks: string; bisa?: boolean; tekan: () => void; batal?: () => void; /** Tombol kedua. */ lain?: { teks: string; tekan: () => void } }) => (
  <div className="aksi-layar">
    <button type="button" className="tombol-putih" disabled={!bisa} onClick={tekan}>{teks}</button>
    {batal && <button type="button" className="tombol-kaca kaca" onClick={batal}>Batal</button>}
    {lain && <button type="button" className="tombol-kaca kaca" onClick={lain.tekan}>{lain.teks}</button>}
  </div>
);

/** Pemilih file yang tersembunyi, dan cara membukanya. */
export function usePemilih(terima: (f: File[]) => void): [ReactNode, (jenis: 'pdf' | 'foto', banyak?: boolean) => void] {
  const ref = useRef<HTMLInputElement>(null);
  return [
    <input ref={ref} type="file" hidden onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) terima(f); }} />,
    (jenis, banyak = jenis === 'foto') => { const e = ref.current!; e.accept = jenis === 'pdf' ? 'application/pdf,.pdf' : 'image/*'; e.multiple = banyak; e.click(); },
  ];
}

/** Karakter kecil dengan keterangan di awal jalan batu, hanya di laptop. */
export const Pemandu = ({ jenis, judul, isi }: { jenis: Kesibukan; judul: string; isi: string }) => (
  <div className="pemandu hanya-laptop"><Karakter jenis={jenis} /><p className="kaca"><strong>{judul}</strong><small>{isi}</small></p></div>
);
