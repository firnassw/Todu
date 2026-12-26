import type { JenisNotifikasi, Pengingat } from '../aturan/pengingat';
import { HARI, keTanggal, selisihHari } from '../aturan/waktu';
import { Ikon } from './Gambar';
import { Alas, type Warna } from './Kendali';

/** Gambar tiap jenis. Yang sama dipakai di kartu notifikasi HP, lihat drawable-nodpi/notif_*. */
export const NOTIFIKASI: Record<JenisNotifikasi, { nama: string; ket: string; ikon: string; warna: Warna }> = {
  pagi: { nama: 'Pagi', ket: 'Deadline hari ini', ikon: 'hari-ini', warna: 'kuning' },
  malam: { nama: 'Malam', ket: 'Deadline besok', ikon: 'lonceng', warna: 'hijau' },
  h3: { nama: 'H-3 projek', ket: 'Ikut notifikasi pagi', ikon: 'projek', warna: 'biru' },
  kelas: { nama: 'Kelas mulai', ket: 'Ruang dan absen SPADA', ikon: 'kuliah', warna: 'biru' },
  pretest: { nama: 'Pre-test', ket: '1 jam sebelum kelas', ikon: 'ubah', warna: 'kuning' },
  jam3: { nama: '3 jam sebelumnya', ket: 'Kalau belum selesai', ikon: 'jam', warna: 'oranye' },
  menit10: { nama: '10 menit sebelumnya', ket: 'Peringatan terakhir', ikon: 'peringatan', warna: 'oranye' },
};

type Isi = Pick<Pengingat, 'judul' | 'teks'> & { jenis: JenisNotifikasi };
const CONTOH: Partial<Record<JenisNotifikasi, Isi>> = {
  pagi: { jenis: 'pagi', judul: 'Hari ini: Kuis KAI 23.59', teks: 'Langkah projek: Gambar alur pemesanan.' },
  kelas: { jenis: 'kelas', judul: 'Jarkom mulai, Lab 2', teks: 'Jangan lupa absen di SPADA.' },
  jam3: { jenis: 'jam3', judul: 'Kuis KAI ditutup 3 jam lagi', teks: '' },
};

const dua = (n: number) => String(n).padStart(2, '0');

/** "19.00", "Besok 06.30", atau "Sen 06.30". */
function kapan(waktu: number, sekarang: Date) {
  const d = new Date(waktu), n = selisihHari(keTanggal(sekarang), keTanggal(d)), jam = `${dua(d.getHours())}.${dua(d.getMinutes())}`;
  return n === 0 ? jam : n === 1 ? `Besok ${jam}` : `${HARI[d.getDay()].slice(0, 3)} ${jam}`;
}

/** Notifikasi berikutnya dari jenis-jenis itu, persis seperti yang akan muncul di HP. Kalau belum ada, ditampilkan contohnya. */
export function KartuNotifikasi({ daftar, jenis, sekarang }: { daftar: Pengingat[]; jenis: JenisNotifikasi[]; sekarang: Date }) {
  const p = daftar.find(p => (jenis as string[]).includes(p.jenis)), isi: Isi = p ? { jenis: p.jenis as JenisNotifikasi, judul: p.judul, teks: p.teks } : CONTOH[jenis[0]]!, { ikon, warna } = NOTIFIKASI[isi.jenis];
  return (
    <section key={isi.judul} className="kartu-notif" aria-label={p ? 'Notifikasi berikutnya' : 'Contoh notifikasi'}>
      <Alas warna={warna}><Ikon nama={ikon} ukuran={22} /></Alas>
      <div><p className="notif-atas"><span>Todu</span><small>{p ? kapan(p.waktu, sekarang) : 'Contoh'}</small></p><strong>{isi.judul}</strong>{isi.teks && <p>{isi.teks}</p>}</div>
    </section>
  );
}
