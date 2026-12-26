import { useEffect, useRef, type ReactNode } from 'react';

/** Lembar dari bawah di HP, kartu di tengah di laptop. Esc atau menekan area gelap menutupnya tanpa menyimpan. */
export function Lembar({ judul, keterangan, tanpaFokus, tutup, children }: { judul: string; keterangan?: string; /** Kolom tulisnya tidak langsung dipilih, supaya papan ketik HP tidak menutupi isinya. */ tanpaFokus?: boolean; tutup: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    // Lembar yang berisi kolom tulis langsung bisa diketik.
    ((!tanpaFokus && d.querySelector<HTMLElement>('input, textarea')) || d.querySelector('h2')!).focus();
    return () => d.close();
  }, [tanpaFokus]);
  return (
    <dialog ref={ref} className="lembar" data-todu-isi="Di atas putih" aria-label={judul}
      onCancel={e => { e.preventDefault(); tutup(); }} onClick={e => { if (e.target === e.currentTarget) tutup(); }}>
      <div className="lembar-isi">
        <i className="pegangan" />
        <h2 tabIndex={-1}>{judul}</h2>
        {keterangan && <p className="keterangan-lembar">{keterangan}</p>}
        {children}
      </div>
    </dialog>
  );
}
