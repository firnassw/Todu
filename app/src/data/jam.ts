import { useEffect, useState } from 'react';

// Hanya saat pengembangan: ?waktu=2027-01-04T06:40 mengganti jam app, untuk mencoba hari dan suasana lain.
const contoh = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('waktu') : null;
const geser = contoh ? new Date(contoh).getTime() - Date.now() : 0;

export const sekarang = () => new Date(Date.now() + geser);

/** Jam yang ikut berjalan: diperbarui tiap ganti menit dan setiap app dibuka lagi. */
export function useSekarang() {
  const [waktu, setWaktu] = useState(sekarang);
  useEffect(() => {
    let tunda = 0;
    const perbarui = () => {
      clearTimeout(tunda);
      setWaktu(sekarang());
      tunda = window.setTimeout(perbarui, 60_000 - (sekarang().getTime() % 60_000) + 50);
    };
    const terlihat = () => { if (!document.hidden) perbarui(); };
    perbarui();
    document.addEventListener('visibilitychange', terlihat);
    return () => { clearTimeout(tunda); document.removeEventListener('visibilitychange', terlihat); };
  }, []);
  return waktu;
}
