import { useEffect, useRef, useState } from 'react';
import { Ikon } from './Gambar';

type Props = { /** Matkul dan tanggal yang terbaca dari tulisannya. */ baca: (teks: string) => string[]; simpan: (teks: string) => Promise<void>; lengkap: (teks: string) => void; melayang?: boolean; tutup?: () => void };

/** Selalu terlihat di laptop. Di HP dibuka dari tombol tambah, tepat di atas papan ketik. */
export function InputCepat({ baca, simpan, lengkap, melayang, tutup }: Props) {
  const [teks, setTeks] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  // Dialog yang baru dibuka memilih tombol pertamanya, jadi kolom tulisnya difokuskan sesudah itu.
  useEffect(() => { const d = dialog.current; d?.showModal(); d?.querySelector('input')!.focus(); return () => d?.close(); }, []);
  const terbaca = teks.trim() ? baca(teks) : [];

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teks.trim()) return;
    await simpan(teks);
    setTeks('');
    tutup?.();
  };

  const isi = (
    <div className={melayang ? 'tulis' : 'tulis hanya-laptop'}>
      {(melayang || teks.trim()) && <button type="button" className="tombol-putih isi-lengkap" onClick={() => { tutup?.(); setTeks(''); lengkap(teks); }}>Isi lengkap</button>}
      <form className={`input-cepat ${melayang ? '' : 'kaca'} ${terbaca.length ? 'ada-terbaca' : ''}`} onSubmit={kirim} data-todu-isi={melayang ? 'Di atas putih' : undefined}>
        <label>
          <span className={melayang ? 'tersembunyi' : 'petunjuk'}>Tulis tugas baru</span>
          <input value={teks} onChange={e => setTeks(e.target.value)} placeholder={melayang ? 'Tulis tugas baru' : 'Misalnya "laporan jarkom minggu depan"'} maxLength={200} autoComplete="off" enterKeyHint="done" />
          <span className="terbaca" role="status">{terbaca.map(t => <span key={t}>{t}</span>)}</span>
        </label>
        <button type="submit" aria-label="Tambah tugas"><Ikon nama="tambah" ukuran={26} /></button>
      </form>
    </div>
  );
  if (!melayang) return isi;
  return <dialog ref={dialog} className="menulis" aria-label="Tugas baru" onCancel={e => { e.preventDefault(); tutup!(); }} onClick={e => { if (e.target === e.currentTarget) tutup!(); }}>{isi}</dialog>;
}
