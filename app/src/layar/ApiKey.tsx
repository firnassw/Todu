import { useState, type ReactNode } from 'react';
import { Ikon, Karakter, Tanda } from '../bagian/Gambar';
import { Judul } from '../bagian/Judul';
import { AksiLayar, BarisPilih, KepalaIsi, TigaLangkah } from '../bagian/Kendali';
import type { IsiPesan } from '../bagian/Rangka';
import { GalatAi, hapusKunci, pulihkanKunci, simpanKunci, type JenisGalat } from '../data/ai';
import type { DbTodu, SemuaData } from '../data/db';
import { bacaPapanKlip } from '../data/hp';
import { catatKunci } from '../data/pengaturan';

const GALAT: Partial<Record<JenisGalat, [string, string]>> = {
  'key-salah': ['Key ditolak Gemini', 'Salin ulang dari AI Studio, lalu tempel lagi. Key baru kadang butuh satu menit.'],
  offline: ['Tidak terhubung', 'Cek internetmu, lalu coba lagi.'],
  sesi: ['Sesimu berakhir', 'Keluar dari Todu, lalu masuk lagi.'],
};

/** Isian key dan tesnya, dipakai di Pengaturan dan di Panduan awal. */
export function useKunci(db: DbTodu, lolos: () => void) {
  const [teks, setTeks] = useState(''), [galat, setGalat] = useState<JenisGalat | null>(null), [sedang, setSedang] = useState(false);
  return {
    teks, galat, sedang, bisa: panjang(teks) && !sedang,
    ubah: (v: string) => { setTeks(v.replace(/\s+/g, '')); setGalat(null); },
    simpan: async () => {
      setSedang(true);
      try { await catatKunci(db, await simpanKunci(teks)); setTeks(''); lolos(); } catch (e) { setGalat(e instanceof GalatAi ? e.jenis : 'rusak'); }
      setSedang(false);
    },
  };
}
type Isian = ReturnType<typeof useKunci>;

const panjang = (k: string) => k.length >= 20;
const samaran = (k: string) => `${k.slice(0, 4)}${'•'.repeat(11)}${k.slice(-4)}`;

const PETUNJUK = [<a key="studio" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Buka Google AI Studio<Ikon nama="tautan" ukuran={20} /></a>, 'Tekan Create API key, lalu salin'];

/** Tiga petunjuk, kotak tempel, dan hasil tesnya. */
export function KartuKunci({ isian: { teks, galat, sedang, ubah }, ket }: { isian: Isian; ket: string }) {
  const [judul, saran] = galat ? GALAT[galat] ?? ['Belum bisa dites', 'Gemini sedang ramai. Coba lagi sebentar.'] : [];
  return (
    <>
      <TigaLangkah kelas="hanya-laptop langkah-kiri" isi={[...PETUNJUK, 'Tempel di kotak kanan']} />
      <div className="kartu putih kartu-tempel" data-todu-isi="Di atas putih">
        <TigaLangkah kelas="hanya-hp" isi={[...PETUNJUK, 'Tempel di kotak ini']} />
        <div className="isian-teks">
          {panjang(teks) ? <output aria-label="API key yang ditempel">{samaran(teks)}</output>
            : <input className="rahasia" value={teks} onChange={e => ubah(e.target.value)} aria-label="API key Gemini" placeholder="Tempel API key" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={300} />}
          {teks ? <button type="button" aria-label="Kosongkan" disabled={sedang} onClick={() => ubah('')}><Ikon nama="tutup" ukuran={20} /></button>
            : 'clipboard' in navigator && <button type="button" aria-label="Tempel" onClick={async () => { const k = await bacaPapanKlip(); if (k) ubah(k.teks); }}><Ikon nama="tempel" ukuran={22} /></button>}
        </div>
        <div className="ket-alamat" role="status">
          {sedang ? <p>Mengetes key ke Gemini.</p> : galat ? <><Tanda jenis="telat" ikon="salah">{judul}</Tanda><p>{saran}</p></> : <p>{ket}</p>}
        </div>
      </div>
    </>
  );
}

type Props = { data: SemuaData; db: DbTodu; kembali: () => void; pesan: (p: IsiPesan) => void };

export function ApiKey({ data, db, kembali, pesan }: Props) {
  const [mengganti, setMengganti] = useState(false), [baru, setBaru] = useState(false), isian = useKunci(db, () => { setMengganti(false); setBaru(true); });
  const kepala = (atas: string, judul: string, isi?: ReactNode, mundur = kembali) => <section className="dulu lanjutan"><KepalaIsi atas={atas} kembali={mundur} /><Judul>{judul}</Judul>{isi}</section>;

  if (baru && data.kunciAi) return (
    <main className="atur siap-dipakai kabar-ai">
      {kepala('Sudah dites ke Gemini', 'Key berfungsi')}
      <Karakter jenis="longgar" />
      <div className="kartu kaca susu kartu-ket" data-todu-isi="Di atas putih">
        <p>Gemini siap menyusun projekmu. Key ini cukup diisi sekali.</p>
        <div className="aksi"><button type="button" className="tombol gelap" onClick={() => location.replace('#/projek/baru')}>Susun projek</button><button type="button" className="tombol" onClick={kembali}>Selesai</button></div>
      </div>
    </main>
  );

  const hapus = async () => {
    try { await hapusKunci(); } catch (e) { return pesan({ teks: e instanceof GalatAi && e.jenis === 'offline' ? 'Belum terhapus, cek internetmu' : 'Belum terhapus, coba lagi' }); }
    await catatKunci(db, '');
    pesan({ teks: 'API key dihapus', batal: () => { pulihkanKunci().then(akhir => catatKunci(db, akhir)).catch(() => pesan({ teks: 'Key-nya sudah terhapus, tempel lagi' })); } });
  };

  if (data.kunciAi && !mengganti) return (
    <main className="atur layar-kunci">
      {kepala('Dipakai untuk menyusun projek', 'API key Gemini', <p className="asal status-projek"><Tanda jenis="selesai">Key berfungsi</Tanda><span>•••• {data.kunciAi}</span></p>)}
      <div className="kartu kaca susu kartu-izin kartu-kunci" data-todu-isi="Di atas putih">
        <BarisPilih terbalik ikon="ulang" warna="hijau" isi="Ganti key" judul="Key lama dipakai sampai yang baru lolos" tekan={() => setMengganti(true)} />
        <BarisPilih terbalik ikon="hapus" warna="oranye" isi="Hapus key" judul="Projek baru disusun dari template" tekan={hapus} />
      </div>
    </main>
  );

  return (
    <main className="atur layar-kunci langkah-spada">
      {kepala('Dipakai untuk menyusun projek', 'API key Gemini', undefined, mengganti ? () => setMengganti(false) : kembali)}
      <KartuKunci isian={isian} ket="Disimpan terenkripsi di server. Di app hanya tampil 4 karakter terakhir." />
      <AksiLayar teks={isian.sedang ? 'Mengetes' : 'Simpan dan tes'} bisa={isian.bisa} tekan={isian.simpan} />
    </main>
  );
}
