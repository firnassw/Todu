import { useState } from 'react';
import { masuk, type Akun } from '../data/akun';
import { Ikon, Karakter, Merek, Tanda } from '../bagian/Gambar';
import { arahkan } from '../bagian/gerak';
import { Judul } from '../bagian/Judul';

export function Masuk({ catatan, berhasil }: { catatan: string; berhasil: (a: Akun) => void }) {
  const [email, setEmail] = useState('');
  const [sandi, setSandi] = useState('');
  const [lihat, setLihat] = useState(false);
  const [salah, setSalah] = useState(catatan);
  const [proses, setProses] = useState(false);
  const ganti = (atur: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => { atur(e.target.value); setSalah(''); };

  // Batunya memperhatikan isiannya, tetapi berpaling selama kata sandi diketik.
  const intip = () => { if (innerWidth >= 1024) arahkan(34, -8, 60_000); else arahkan(0, -12, 60_000); }, berpaling = () => arahkan(-52, 12, 60_000), bebas = () => arahkan(0, 0, 600);

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !sandi || proses) return;
    setProses(true);
    const hasil = await masuk(email, sandi);
    setProses(false);
    if ('akun' in hasil) berhasil(hasil.akun);
    else setSalah(hasil.salah);
  };

  return (
    <main className="masuk">
      <Merek />
      <p className="atas-judul">Tugas, projek, dan kuliah</p>
      <Judul>Masuk ke Todu</Judul>
      <Karakter jenis={salah ? 'padat' : 'longgar'} />
      <form onSubmit={kirim}>
        <div className="kolom-masuk">
          <label className="kolom">
            <Ikon nama="orang" />
            <input type="email" name="email" autoComplete="username" placeholder=" " value={email} onChange={ganti(setEmail)} onFocus={intip} onBlur={bebas} aria-invalid={!!salah} required />
            <span>Email</span>
          </label>
          <label className="kolom">
            <Ikon nama="kunci" />
            <input type={lihat ? 'text' : 'password'} name="sandi" autoComplete="current-password" aria-label="Kata sandi" placeholder=" " value={sandi} onChange={ganti(setSandi)} onFocus={berpaling} onBlur={bebas} aria-invalid={!!salah} required />
            <span>Kata sandi</span>
            {sandi && <button type="button" aria-label="Lihat kata sandi" aria-pressed={lihat} onClick={() => setLihat(!lihat)}><Ikon nama="lihat" ukuran={22} /></button>}
          </label>
          {salah && <p role="alert"><Tanda jenis="telat" ikon="salah">{salah}</Tanda></p>}
        </div>
        <div className="bawah-masuk"><button className="tombol-putih" disabled={!email.trim() || !sandi || proses}>Masuk</button></div>
      </form>
    </main>
  );
}
