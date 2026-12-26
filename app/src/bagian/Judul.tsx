import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// [ukuran, tinggi baris, jarak huruf, paling banyak baris], dari yang terbesar.
const HP = [[68, 66, -4.5, 2], [54, 54, -4, 2], [38, 40, -3.5, 3]];
const LAPTOP = [[112, 108, -4.8, 1], [88, 88, -4.5, 1], [76, 80, -4.2, 2]];

function paskan(el: HTMLElement, potong: boolean) {
  const laptop = innerWidth >= 1024, skala = laptop ? Math.min(1.15, Math.max(0.72, innerWidth / 1440)) : 1;
  // Di laptop, nama yang lebih dari 14 huruf langsung memakai ukuran kedua.
  for (const [ukuran, tinggi, jarak, baris] of laptop ? LAPTOP.slice(el.textContent!.length > 14 ? 1 : 0) : HP) {
    // Tinggi minimum dari CSS tidak ikut diukur, karena bisa membuat nama yang muat dikira kepanjangan.
    el.style.cssText = `font-size:${ukuran * skala}px;line-height:${tinggi * skala}px;letter-spacing:${jarak / 100}em;display:block;min-height:0`;
    // Lebar yang mengikuti isi dibulatkan browser, jadi bisa berselisih satu piksel.
    if (el.scrollWidth <= el.clientWidth + 1 && el.offsetHeight <= tinggi * skala * baris + 2) break;
    // Nama yang tetap tidak muat di ukuran terkecil dipotong dengan titik-titik.
    if (potong) el.style.cssText += `;display:-webkit-box;overflow:hidden;-webkit-line-clamp:${baris}`;
  }
  el.style.minHeight = '';
}

function useUkuran(isi: string, potong = true) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const pas = () => { if (ref.current) paskan(ref.current, potong); };
    pas();
    document.fonts.ready.then(pas);
    addEventListener('resize', pas);
    return () => removeEventListener('resize', pas);
  }, [isi, potong]);
  return ref;
}

/** Judul besar yang turun ukurannya sampai namanya muat. */
export const Judul = ({ children, ke }: { children: string; /** Alamat yang dibuka kalau judulnya ditekan. */ ke?: string }) => <h1 ref={useUkuran(children)} className="judul">{ke ? <a href={ke}>{children}</a> : children}</h1>;

/** Judul yang bisa langsung diketik di tempat. */
type PropsUbah = { nama: string; nilai: string; ubah: (v: string) => void; /** Dipanggil setelah selesai mengetik, hasilnya menggantikan isi judul. */ rapikan?: () => string; fokus?: boolean };

export function JudulUbah({ nama, nilai, ubah, rapikan, fokus }: PropsUbah) {
  const [awal] = useState(nilai), [isi, setIsi] = useState(nilai), ref = useUkuran(isi, false);
  useEffect(() => { if (fokus) ref.current!.focus(); }, [fokus, ref]);
  return (
    <h1 ref={ref} className="judul judul-ubah" data-kosong={nama} contentEditable="plaintext-only" suppressContentEditableWarning role="textbox" aria-label={nama} spellCheck={false}
      onInput={e => {
        const v = e.currentTarget.textContent!.replace(/\s+/g, ' ');
        // Browser menyisakan baris kosong setelah huruf terakhir dihapus, sehingga petunjuknya tidak muncul.
        if (!v.trim()) e.currentTarget.textContent = '';
        setIsi(v); ubah(v);
      }}
      onBlur={e => { const v = rapikan?.() ?? isi; if (v !== isi) { e.currentTarget.textContent = v; setIsi(v); } }}
      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}>{awal}</h1>
  );
}
