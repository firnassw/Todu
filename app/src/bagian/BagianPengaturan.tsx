import { useEffect, useState } from 'react';
import pagi from '../aset/latar/mini-pagi.webp?inline';
import malam from '../aset/latar/mini-malam.webp?inline';
import { kesibukanHari, NAMA_KESIBUKAN, tebakanHari, type DataJadwal, type Kesibukan } from '../aturan/kelas';
import { rapikanLink } from '../aturan/tugas';
import { HARI, tambahHari, type Suasana, type Tanggal } from '../aturan/waktu';
import type { DbTodu, HariLibur } from '../data/db';
import { bacaPapanKlip } from '../data/hp';
import { cobaAlamat, simpanKesibukanHari, type HasilCoba, type IsiLibur } from '../data/pengaturan';
import { Batu, Ikon, Tanda } from './Gambar';
import { Kalender } from './Kalender';
import { IsianKotak, Pemilih, PilihKesibukan } from './Kendali';
import { Lembar } from './Lembar';
import type { IsiPesan } from './Rangka';

export const SUASANA: [Suasana, string, string][] = [['pagi', 'Pagi', 'Selalu terang'], ['malam', 'Malam', 'Selalu gelap'], ['otomatis', 'Otomatis', 'Ikut jam']];

/** Pilihannya langsung berlaku begitu ditekan. */
export const PilihanSuasana = ({ suasana, pilih }: { suasana: Suasana; pilih: (s: Suasana) => void }) => (
  <div className="suasana" role="group" aria-label="Suasana">
    {SUASANA.map(([nilai, nama, arti]) => (
      <button key={nilai} type="button" aria-pressed={suasana === nilai} onClick={() => pilih(nilai)}>
        <span className="bulatan">
          {nilai !== 'malam' && <img src={pagi} alt="" />}
          {nilai !== 'pagi' && <img src={malam} alt="" className={nilai === 'otomatis' ? 'separuh' : ''} />}
        </span>
        <strong>{nama}</strong>
        <small>{arti}</small>
      </button>
    ))}
  </div>
);

/** Kesibukan Senin sampai Sabtu untuk tiap minggu. Menekan satu hari membuka lembar pilihannya. */
export function EnamHari({ data, db, pesan }: { data: DataJadwal; db: DbTodu; pesan?: (p: IsiPesan) => void }) {
  const [buka, setBuka] = useState<number | null>(null);
  return (
    <>
      <div className="enam-hari" role="group" aria-label="Kesibukan tiap hari">
        {[1, 2, 3, 4, 5, 6].map(h => {
          const k = kesibukanHari(data, h);
          return <button key={h} type="button" className="pilih-deadline" onClick={() => setBuka(h)}><span className="bulatan-deadline kaca"><Batu jenis={k} /></span><span>{HARI[h]}, {NAMA_KESIBUKAN[k]}</span></button>;
        })}
      </div>
      {buka !== null && <LembarKesibukanHari hari={buka} nilai={kesibukanHari(data, buka)} tutup={() => setBuka(null)} simpan={async nilai => {
        const hari = buka;
        setBuka(null);
        // Pilihan yang sama dengan tebakan tidak dikunci, supaya tetap ikut kalau jadwalnya berubah.
        const batal = await simpanKesibukanHari(db, hari, nilai === tebakanHari(data, hari) ? null : nilai);
        pesan?.({ teks: `${HARI[hari]} jadi ${NAMA_KESIBUKAN[nilai]}`, batal });
      }} />}
    </>
  );
}

function LembarKesibukanHari({ hari, nilai: awal, simpan, tutup }: { hari: number; nilai: Kesibukan; simpan: (k: Kesibukan) => void; tutup: () => void }) {
  const [nilai, setNilai] = useState(awal);
  return (
    <Lembar judul={`Kesibukan ${HARI[hari]}`} keterangan={`Berlaku tiap ${HARI[hari]}. Untuk satu tanggal saja, ubah lewat Kuliah.`} tutup={tutup}>
      <PilihKesibukan nilai={nilai} ubah={setNilai} />
      <div className="aksi"><button type="button" className="tombol gelap" onClick={() => simpan(nilai)}>Simpan</button><button type="button" className="tombol" onClick={tutup}>Batal</button></div>
    </Lembar>
  );
}

type PropsLibur = { libur?: HariLibur; hariIni: Tanggal; mulai: Tanggal | null; akhir: Tanggal | null; simpan: (isi: IsiLibur) => void; hapus: () => void; tutup: () => void };

/** Libur memilih satu tanggal, minggu ujian memilih rentang: tekan hari pertama, lalu hari terakhir. */
export function LembarLibur({ libur, hariIni, mulai, akhir, simpan, hapus, tutup }: PropsLibur) {
  const [jenis, setJenis] = useState<'libur' | 'ujian'>(libur?.jenis ?? 'libur'), [nama, setNama] = useState(libur?.nama ?? '');
  const [dari, setDari] = useState<Tanggal | null>(libur?.dari ?? null), [sampai, setSampai] = useState<Tanggal | null>(libur?.sampai ?? null);
  const ujian = jenis === 'ujian', lengkap = !!dari && (!ujian || (!!sampai && sampai > dari));
  const tekan = (t: Tanggal) => {
    if (!ujian) { setDari(t); setSampai(t); } else if (!dari || (sampai && sampai > dari) || t <= dari) { setDari(t); setSampai(null); } else setSampai(t);
  };
  return (
    <Lembar judul={!libur ? 'Tambah libur atau ujian' : ujian ? 'Ubah minggu ujian' : 'Ubah libur'} tanpaFokus tutup={tutup}
      keterangan={!ujian ? 'Kelas dan langkah projek dilewati di tanggal ini.' : lengkap ? 'Kelas dan langkah projek berhenti di minggu ini.' : dari ? 'Sekarang tekan hari terakhir ujian.' : 'Tekan hari pertama, lalu hari terakhir ujian.'}>
      <Pemilih nama="Jenis" pilihan={[['libur', 'Libur'], ['ujian', 'Minggu ujian']]} nilai={jenis} pilih={j => { setJenis(j); if (j === 'libur') setSampai(dari); }} />
      <IsianKotak label="Nama" ikon="ubah" nilai={nama} ubah={setNama} maks={60} petunjuk={ujian ? 'Misalnya Ujian akhir semester' : 'Misalnya Dies natalis'} />
      <Kalender hariIni={hariIni} dari={mulai ?? tambahHari(hariIni, -365)} sampai={akhir ?? undefined} pilih={dari} rentang={ujian && dari && sampai ? [dari, sampai] : undefined} ubah={tekan} adaDeadline={new Set()} />
      <div className="aksi">
        <button type="button" className="tombol gelap" disabled={!lengkap} onClick={() => simpan({ jenis, nama: nama.trim(), dari: dari!, sampai: ujian ? sampai! : dari! })}>{libur ? 'Simpan' : 'Tambah'}</button>
        <button type="button" className="tombol" onClick={libur ? hapus : tutup}>{libur ? 'Hapus' : 'Batal'}</button>
      </div>
    </Lembar>
  );
}

/** Kotak alamat yang langsung dicoba begitu isinya lengkap. */
export function IsianAlamat({ teks, ubah }: { teks: string; ubah: (v: string) => void }) {
  const url = rapikanLink(teks), [coba, setCoba] = useState<{ url: string; hasil: HasilCoba } | null>(null), hasil = coba && coba.url === url ? coba.hasil : null;
  useEffect(() => {
    if (!url) return;
    let batal = false;
    const t = setTimeout(async () => { const hasil = await cobaAlamat(url); if (!batal) setCoba({ url, hasil }); }, 600);
    return () => { batal = true; clearTimeout(t); };
  }, [url]);
  return (
    <>
      <div className="isian-teks">
        <input value={teks} onChange={e => ubah(e.target.value)} aria-label="Alamat SPADA" placeholder="Tempel alamat" inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={500} />
        {teks ? <button type="button" aria-label="Kosongkan" onClick={() => ubah('')}><Ikon nama="tutup" ukuran={20} /></button>
          : 'clipboard' in navigator && <button type="button" aria-label="Tempel" onClick={async () => { const k = await bacaPapanKlip(); if (k) ubah(k.teks.trim()); }}><Ikon nama="tempel" ukuran={22} /></button>}
      </div>
      <div className="ket-alamat" role="status">
        {url === null ? <><Tanda jenis="telat" ikon="salah">Alamat belum benar</Tanda><p>Contohnya spada.kampus.ac.id/login.</p></>
          : !url ? <p>Kata sandi SPADA tidak disimpan.</p>
          : hasil === 'bisa' ? <><Tanda jenis="selesai">Alamat bisa dibuka</Tanda><p>Notifikasi kelas nanti membuka halaman ini.</p></>
          : hasil === 'gagal' ? <><Tanda jenis="telat" ikon="salah">Alamat tidak bisa dibuka</Tanda><p>Cek lagi tulisannya. Kalau sudah benar, tetap bisa dipakai.</p></>
          : hasil === 'offline' ? <p>Belum bisa dicoba tanpa internet. Alamatnya tetap bisa disimpan.</p>
          : <p>Mencoba membuka alamatnya.</p>}
      </div>
    </>
  );
}
