import { useMemo, useState, type ReactNode } from 'react';
import { susunPengingat } from '../aturan/pengingat';
import { keDate, BULAN, HARI, tambahHari, type Tanggal } from '../aturan/waktu';
import { rapikanLink } from '../aturan/tugas';
import { KartuNotifikasi } from '../bagian/BagianNotifikasi';
import { EnamHari, IsianAlamat } from '../bagian/BagianPengaturan';
import { Ikon, Karakter } from '../bagian/Gambar';
import { BatuKecil } from '../bagian/BagianProjek';
import { GantiDeadline } from '../bagian/GantiDeadline';
import { JalanBatu } from '../bagian/JalanBatu';
import { Judul } from '../bagian/Judul';
import { Kalender } from '../bagian/Kalender';
import { AksiLayar, TigaLangkah } from '../bagian/Kendali';
import { useLaptop, type IsiPesan } from '../bagian/Rangka';
import type { DbTodu, SemuaData } from '../data/db';
import { catatIzin, diHp, hp, sudahIzin } from '../data/hp';
import { catatPanduan, simpanSemester, simpanSpada } from '../data/pengaturan';
import { KartuKunci, useKunci } from './ApiKey';
import { KartuIzin, useIzin } from './IzinNotifikasi';
import { CekPretest, JUDUL_PRETEST, TempelJadwal } from './TempelJadwal';

/** Langkah yang mengisi data, jadi cukup dilewati sekali di perangkat mana pun. */
const ISI = ['Tanggal semester', 'Tempel jadwal', 'Cek jadwal dan pre-test', 'Kesibukan per hari', 'Alamat SPADA', 'API key Gemini'];
/** Izin notifikasi milik tiap HP, jadi langkahnya hanya ada di HP dan tidak ikut tersinkron. */
export const LANGKAH_PANDUAN = diHp ? [...ISI, 'Izin notifikasi'] : ISI;
const JUMLAH = LANGKAH_PANDUAN.length;
export const LANGKAH_NOTIFIKASI = ISI.length + 1;

/** Langkah yang sudah terisi, dilihat dari datanya. Dipakai di daftar panduan. */
export const panduanTerisi = (d: SemuaData) => {
  const lewat = d.panduan?.selesai ? ISI.length : d.panduan?.langkah ?? 0;
  return [!!d.kalender.mulai && !!d.kalender.akhir, d.jadwal.length > 0, d.jadwal.length > 0 && (lewat >= 3 || d.matkul.some(m => m.pretest)), lewat >= 4 || d.kesibukan.some(k => k.id.startsWith('hari-')), !!d.spada, !!d.kunciAi, ...(diHp ? [sudahIzin()] : [])];
};

/** Alamat langkah yang belum dilewati, atau null kalau panduannya sudah selesai. */
export const lanjutPanduan = (d: SemuaData) => (d.panduan?.selesai ? null : `#/panduan/${Math.min((d.panduan?.langkah ?? 0) + 1, ISI.length)}`);

type Props = { ke: number; data: SemuaData; db: DbTodu; hariIni: Tanggal; sekarang: Date; pesan: (p: IsiPesan) => void };

export function Panduan({ ke, data, db, hariIni, sekarang, pesan }: Props) {
  const selesai = !!data.panduan?.selesai, daftar = '#/pengaturan/panduan', [izinPertama] = useState(() => !sudahIzin());
  // Tanpa jadwal tidak ada yang bisa dicek, jadi langkah 3 kembali ke langkah 2.
  const n = Math.min(JUMLAH, Math.max(1, ke)) === 3 && !data.jadwal.length ? 2 : Math.min(JUMLAH, Math.max(1, ke));
  const buka = (x: number) => { location.hash = `#/panduan/${x}`; };

  const maju = async (sampai: number) => {
    // Langkah yang dibuka lagi dari Pengaturan kembali ke daftarnya.
    if (selesai) return location.replace(daftar);
    await catatPanduan(db, { langkah: Math.max(data.panduan?.langkah ?? 0, sampai), selesai: sampai >= ISI.length });
    if (sampai < ISI.length || (diHp && izinPertama)) return buka(sampai + 1);
    location.replace('#/hari-ini');
    pesan({ teks: 'Todu siap dipakai' });
  };
  const mundur = selesai ? () => location.replace(daftar) : n > 1 ? () => buka(n === 4 && !data.jadwal.length ? 2 : n - 1) : undefined;
  const lewati = () => maju(n === 2 && !data.jadwal.length ? 3 : n);
  const izinBeres = () => { catatIzin(); location.replace(izinPertama ? '#/hari-ini' : daftar); };

  const kepala = (nomor: number, judul: string, kembali: (() => void) | null = mundur ?? null, lewat: (() => void) | null = nomor > 1 && !selesai ? lewati : null, cemas = false): ReactNode => (
    <>
      <section className="dulu lanjutan">
        <header className="kepala-isi kepala-panduan">
          {kembali ? <button type="button" className="tombol-ikon kaca" aria-label="Kembali" onClick={kembali}><Ikon nama="kembali" /></button> : <a className="tombol-ikon kaca hanya-hp" aria-label="Tutup panduan" href="#/hari-ini"><Ikon nama="tutup" /></a>}
          <span className="jalur-kecil hanya-hp" aria-hidden="true">{LANGKAH_PANDUAN.map((l, i) => <BatuKecil key={l} jenis={i + 1 < nomor ? 'beres' : i + 1 === nomor ? 'kini' : 'belum'} />)}</span>
          {lewat ? <button type="button" className="chip-lewati kaca" onClick={lewat}>Lewati</button> : <span className="ganjal hanya-hp" />}
          <p className="atas-judul">Langkah {nomor} dari {JUMLAH}</p>
        </header>
        <Judul>{judul}</Judul>
      </section>
      <JalanBatu jumlah={JUMLAH} kini={nomor - 1} cemas={cemas} />
    </>
  );

  if (n === 1) return <LangkahSemester kepala={kepala(1, 'Tanggal semester')} awal={data.kalender} hariIni={hariIni} lanjut={async isi => { await simpanSemester(db, isi); await maju(1); }} />;
  if (n === 2) return <TempelJadwal data={data} db={db} pesan={pesan} panduan={{ kepala, selesai: () => maju(3) }} />;
  if (n === 3) return <CekPretest data={data} db={db} kepala={kepala(3, JUDUL_PRETEST)} lanjut={() => maju(3)} />;
  if (n === 4) return (
    <main className="atur panduan">
      {kepala(4, 'Sesibuk apa harimu?')}
      <EnamHari data={data} db={db} />
      <div className="kartu kaca susu kartu-ket" data-todu-isi="Di atas putih">
        <h2 className="hanya-laptop">{data.jadwal.length ? 'Ini tebakan dari jam kuliahmu' : 'Belum ada jadwal kuliah'}</h2>
        <p>{data.jadwal.length ? <><span className="hanya-hp">Ini tebakan dari jam kuliahmu. </span>Tekan hari yang tidak cocok untuk mengubahnya.</> : 'Semua hari dianggap longgar. Tekan hari yang sibuk untuk mengubahnya.'}<span className="hanya-laptop"> Makin longgar harinya, makin banyak langkah projek yang ditaruh di situ.</span></p>
      </div>
      <AksiLayar teks="Lanjut" tekan={() => maju(4)} />
    </main>
  );
  if (n === LANGKAH_NOTIFIKASI) return <LangkahNotifikasi kepala={kepala(n, 'Izinkan notifikasi', izinPertama ? null : () => location.replace(daftar), izinPertama ? izinBeres : null)} data={data} db={db} sekarang={sekarang} selesai={izinBeres} />;
  if (n === 6) return <LangkahKunci kepala={cemas => kepala(6, 'API key Gemini', undefined, undefined, cemas)} db={db} lanjut={() => maju(6)} />;
  return <LangkahSpada kepala={kepala(5, 'Alamat SPADA')} awal={data.spada} lanjut={async alamat => { await simpanSpada(db, alamat); await maju(5); }} />;
}

/** Izinnya langsung dites dengan notifikasi percobaan, supaya ketahuan kalau ada yang belum nyala. */
function LangkahNotifikasi({ kepala, data, db, sekarang, selesai }: { kepala: ReactNode; data: SemuaData; db: DbTodu; sekarang: Date; selesai: () => void }) {
  const { k, siap, cek, izinkan } = useIzin(db), [terkirim, setTerkirim] = useState(false), daftar = useMemo(() => susunPengingat({ ...data, uji: null }, sekarang), [data, sekarang]);
  if (!k) return null;
  const kirim = async () => { await hp.percobaan(); setTerkirim(true); };
  if (terkirim) return (
    <main className="atur panduan siap-dipakai">
      <section className="dulu lanjutan"><Judul>Siap dipakai</Judul></section>
      <Karakter jenis="longgar" />
      <div className="kartu kaca susu kartu-ket" data-todu-isi="Di atas putih">
        <p>Tunggu 5 detik. Notifikasi percobaannya sudah muncul? Kalau belum, cek izin di HP lalu kirim lagi.</p>
        <div className="aksi"><button type="button" className="tombol gelap" onClick={selesai}>Mulai</button><button type="button" className="tombol" onClick={() => { cek(); if (siap) kirim(); else setTerkirim(false); }}>Kirim lagi</button></div>
      </div>
    </main>
  );
  return (
    <main className="atur panduan langkah-notif">
      {kepala}
      <div className="tempat-notif"><KartuNotifikasi daftar={daftar} jenis={['kelas']} sekarang={sekarang} /></div>
      <KartuIzin k={k} cek={cek} />
      <AksiLayar teks={siap ? 'Kirim percobaan' : 'Izinkan'} tekan={siap ? kirim : izinkan} />
    </main>
  );
}

type PropsSemester = { kepala: ReactNode; awal: { mulai: Tanggal | null; akhir: Tanggal | null }; hariIni: Tanggal; lanjut: (isi: { mulai: Tanggal; akhir: Tanggal }) => void };

function LangkahSemester({ kepala, awal, hariIni, lanjut }: PropsSemester) {
  const laptop = useLaptop(), [mulai, setMulai] = useState(awal.mulai), [akhir, setAkhir] = useState(awal.akhir), [aktif, setAktif] = useState<'mulai' | 'akhir'>('mulai'), [buka, setBuka] = useState(false);
  const batas = mulai ? tambahHari(mulai, 1) : '2000-01-01', nilai = aktif === 'mulai' ? mulai : akhir, sah = !!mulai && !!akhir && akhir > mulai;
  const pilih = (t: Tanggal) => {
    if (aktif === 'akhir') return setAkhir(t);
    setMulai(t);
    if (akhir && akhir <= t) setAkhir(null);
    // Setelah tanggal mulai dipilih, yang diisi berikutnya tanggal berakhir.
    if (laptop) setAktif('akhir');
  };
  return (
    <main className="atur panduan langkah-semester">
      {kepala}
      <div className="deadline" role="group" aria-label="Tanggal semester">
        {([['mulai', 'Mulai', mulai], ['akhir', 'Berakhir', akhir]] as const).map(([k, label, t]) => <BulatanTanggal key={k} label={label} tanggal={t} dipilih={laptop ? aktif === k : !!t} tekan={() => { setAktif(k); if (!laptop) setBuka(true); }} />)}
      </div>
      <div className="kartu putih kartu-kalender hanya-laptop" data-todu-isi="Di atas putih"><Kalender key={aktif} hariIni={hariIni} dari={aktif === 'mulai' ? '2000-01-01' : batas} pilih={nilai} ubah={pilih} adaDeadline={new Set()} /></div>
      <p className="kartu putih kartu-ket hanya-hp" data-todu-isi="Di atas putih">Dipakai untuk pengingat kelas dan tugas mingguan. Libur dan minggu ujian bisa ditambah nanti di Pengaturan.</p>
      <AksiLayar teks="Lanjut" bisa={sah} tekan={() => lanjut({ mulai: mulai!, akhir: akhir! })} />
      {buka && !laptop && <LembarSemester jenis={aktif} awal={nilai} mulai={mulai} hariIni={hariIni} pakai={t => { pilih(t); setBuka(false); }} tutup={() => setBuka(false)} />}
    </main>
  );
}

export const LembarSemester = ({ jenis, awal, mulai, hariIni, pakai, tutup }: { jenis: 'mulai' | 'akhir'; awal: Tanggal | null; mulai: Tanggal | null; hariIni: Tanggal; pakai: (t: Tanggal) => void; tutup: () => void }) => (
  <GantiDeadline judul={jenis === 'mulai' ? 'Semester mulai' : 'Semester berakhir'} keterangan={jenis === 'mulai' ? 'Nomor minggu dihitung dari tanggal ini.' : 'Setelah tanggal ini, kelas dan tugas mingguan berhenti.'}
    awal={awal ?? hariIni} dari={jenis === 'mulai' || !mulai ? '2000-01-01' : tambahHari(mulai, 1)} hariIni={hariIni} adaDeadline={new Set()} pakai={pakai} tutup={tutup} />
);

export const BulatanTanggal = ({ label, tanggal, dipilih, tekan }: { label: string; tanggal: Tanggal | null; dipilih?: boolean; tekan: () => void }) => {
  const d = tanggal ? keDate(tanggal) : null;
  return (
    <button type="button" className="pilih-deadline" aria-pressed={dipilih} aria-label={d ? `${label}, ${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}` : `${label}, belum diisi`} onClick={tekan}>
      <span className="bulatan-deadline kaca">{d ? <><small>{HARI[d.getDay()].slice(0, 3)}</small><strong>{d.getDate()}</strong><small>{BULAN[d.getMonth()]}</small></> : <Ikon nama="kalender" />}</span><span>{label}</span>
    </button>
  );
};

function LangkahKunci({ kepala, db, lanjut }: { kepala: (cemas: boolean) => ReactNode; db: DbTodu; lanjut: () => void }) {
  const isian = useKunci(db, lanjut);
  return (
    <main className="atur panduan langkah-spada">
      {kepala(!!isian.galat)}
      <KartuKunci isian={isian} ket="Dipakai untuk menyusun projek. Tanpa key, projek tetap bisa disusun dari template." />
      <AksiLayar teks={isian.sedang ? 'Mengetes' : 'Simpan dan tes'} bisa={isian.bisa} tekan={isian.simpan} />
    </main>
  );
}

function LangkahSpada({ kepala, awal, lanjut }: { kepala: ReactNode; awal: string; lanjut: (alamat: string) => void }) {
  const [teks, setTeks] = useState(awal.replace(/^https:\/\//, '')), url = rapikanLink(teks), isi = ['Buka halaman login SPADA', 'Salin alamatnya'];
  return (
    <main className="atur panduan langkah-spada">
      {kepala}
      <TigaLangkah kelas="hanya-laptop langkah-kiri" isi={[...isi, 'Tempel di kotak kanan']} />
      <div className="kartu putih kartu-tempel" data-todu-isi="Di atas putih">
        <TigaLangkah kelas="hanya-hp" isi={[...isi, 'Tempel di kotak ini']} />
        <IsianAlamat teks={teks} ubah={setTeks} />
      </div>
      <AksiLayar teks="Lanjut" bisa={!!url} tekan={() => lanjut(url!)} />
    </main>
  );
}
