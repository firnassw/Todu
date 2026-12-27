import { useCallback, useEffect, useState } from 'react';
import { JAM_HARIAN, lamaTelat, nilaiUji, type NilaiUji, type Uji } from '../aturan/pengingat';
import { keDate, tanggalPendek } from '../aturan/waktu';
import { BatuKecil } from '../bagian/BagianProjek';
import { Ikon } from '../bagian/Gambar';
import { Judul } from '../bagian/Judul';
import { Alas, AksiLayar, KepalaIsi, Sakelar } from '../bagian/Kendali';
import type { IsiPesan } from '../bagian/Rangka';
import type { DbTodu } from '../data/db';
import { hp, type KeadaanHp } from '../data/hp';
import { mulaiUji, simpanCatatanUji } from '../data/uji';

type Props = { uji: Uji | null; db: DbTodu; sekarang: Date; kembali: () => void; pesan: (p: IsiPesan) => void };

/** Keadaan izin di HP ini, dilihat lagi tiap app dibuka kembali. */
export function useIzin(db: DbTodu) {
  const [k, setK] = useState<KeadaanHp | null>(null);
  const cek = useCallback(async () => {
    setK(await hp.keadaan());
    await simpanCatatanUji(db, await hp.catatan());
  }, [db]);
  useEffect(() => {
    // Izinnya diubah di layar milik HP, jadi keadaannya dilihat lagi begitu app dibuka kembali.
    const lihat = () => { if (!document.hidden) cek(); };
    lihat();
    document.addEventListener('visibilitychange', lihat);
    return () => document.removeEventListener('visibilitychange', lihat);
  }, [cek]);
  const siap = !!k && k.notifikasi && k.baterai;
  /** Meminta izin yang belum ada, satu per satu. */
  const izinkan = async () => {
    if (!k) return;
    if (!k.notifikasi) {
      const baru = await hp.mintaNotifikasi();
      setK(baru);
      if (!baru.notifikasi) return;
    }
    if (!k.baterai) { await hp.bukaBaterai(); cek(); }
  };
  return { k, siap, cek, izinkan };
}

export const KartuIzin = ({ k, cek }: { k: KeadaanHp; cek: () => void }) => (
  <div className="kartu kaca susu kartu-izin" data-todu-isi="Di atas putih">
    <Izin ikon="lonceng" warna="hijau" nama="Notifikasi" ket="Deadline, kelas, pre-test" nyala={k.notifikasi} ubah={hp.mintaNotifikasi} selesai={cek} />
    <Izin ikon="jam" warna="oranye" nama="Tepat waktu" ket="Tetap muncul saat layar mati" nyala={k.baterai && k.alarm} ubah={hp.bukaBaterai} selesai={cek} />
    {k.xiaomi && <button type="button" className="baris-pilih" onClick={() => hp.bukaMulaiOtomatis()}><Alas warna="biru"><Ikon nama="ulang" ukuran={22} /></Alas><span className="isi-baris"><strong>Mulai otomatis</strong><small>Cari Todu di daftar, lalu nyalakan</small></span><Ikon nama="lanjut" ukuran={20} /></button>}
  </div>
);

/** Izin notifikasi di HP ini, percobaan, dan uji 3 hari. */
export function IzinNotifikasi({ uji, db, sekarang, kembali, pesan }: Props) {
  const { k, siap, cek, izinkan } = useIzin(db), nilai = uji && nilaiUji(uji, sekarang), sisa = nilai?.filter(n => n.keadaan === 'menunggu').length ?? 0;
  if (!k) return null;
  const mulai = (teks: string) => <div className="aksi"><button type="button" className="tombol gelap" onClick={async () => { await mulaiUji(db, sekarang.getTime()); pesan({ teks: 'Uji 3 hari dimulai' }); }}>{teks}</button></div>;

  return (
    <main className="atur layar-notifikasi">
      <section className="dulu lanjutan"><KepalaIsi atas={!siap ? 'Izin belum lengkap' : !nilai ? 'Izin sudah lengkap' : sisa ? 'Sedang diuji 3 hari' : 'Uji selesai'} kembali={kembali} /><Judul>Izin HP</Judul></section>
      <KartuIzin k={k} cek={cek} />
      {siap && (
        <div className="kartu putih kartu-uji" data-todu-isi="Di atas putih">
          {nilai ? <><HasilUji nilai={nilai} uji={uji!} />{nilai.some(n => n.keadaan === 'telat' || n.keadaan === 'hilang') && mulai('Ulangi uji')}</> : (
            <>
              <h2>Uji 3 hari</h2>
              <p>Todu mengirim notifikasi pukul {JAM_HARIAN.pagi}, {JAM_HARIAN.siang}, dan {JAM_HARIAN.malam}, lalu mencatat apakah muncul tepat waktu.</p>
              {mulai('Mulai uji')}
            </>
          )}
        </div>
      )}
      <AksiLayar teks={siap ? 'Kirim percobaan' : 'Izinkan'} tekan={siap ? async () => { await hp.percobaan(); pesan({ teks: 'Notifikasi percobaan muncul 5 detik lagi' }); } : izinkan} />
    </main>
  );
}

const Izin = ({ ikon, warna, nama, ket, nyala, ubah, selesai }: { ikon: string; warna: 'hijau' | 'oranye'; nama: string; ket: string; nyala: boolean; ubah: () => Promise<unknown>; selesai: () => void }) => (
  <div className="baris-pilih">
    <Alas warna={warna}><Ikon nama={ikon} ukuran={22} /></Alas>
    <span className="isi-baris"><strong>{nama}</strong><small>{ket}</small></span>
    {/* Izin yang sudah diberikan hanya bisa dicabut dari pengaturan HP. */}
    <Sakelar nama={nama} nyala={nyala} ubah={async () => { if (!nyala) { await ubah(); selesai(); } }} />
  </div>
);

const ARTI: Record<NilaiUji['keadaan'], string> = { tepat: 'tepat waktu', telat: 'telat', hilang: 'tidak muncul', menunggu: 'belum waktunya' };

function HasilUji({ nilai, uji }: { nilai: NilaiUji[]; uji: Uji }) {
  const hari = [...new Set(nilai.map(n => n.tanggal))], ada = nilai.filter(n => n.telat !== null), hilang = nilai.filter(n => n.keadaan === 'hilang').length, terakhir = uji.sinkron.filter(s => s.hasil === 'ok').at(-1);
  return (
    <>
      <table className="hasil-uji">
        <thead><tr><td />{Object.values(JAM_HARIAN).map(j => <th key={j} scope="col">{j}</th>)}</tr></thead>
        <tbody>
          {hari.map(t => (
            <tr key={t}>
              <th scope="row">{tanggalPendek(keDate(t))}</th>
              {Object.keys(JAM_HARIAN).map(j => {
                const n = nilai.find(n => n.tanggal === t && n.jenis === j);
                return <td key={j}>{n && <><BatuKecil jenis={n.keadaan === 'tepat' ? 'beres' : n.keadaan === 'menunggu' ? 'belum' : 'telat'} /><span className="tersembunyi">{ARTI[n.keadaan]}</span></>}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {ada.length ? `${ada.length} dari ${nilai.length} sudah muncul, paling lambat ${lamaTelat(Math.max(...ada.map(n => n.telat!)))}.` : 'Belum ada yang muncul.'}
        {hilang > 0 && ` ${hilang} tidak muncul.`}
        {terakhir && ` Data terakhir diambil di latar ${tanggalPendek(new Date(terakhir.waktu))}, ${jamTeks(terakhir.waktu)}.`}
      </p>
    </>
  );
}

const jamTeks = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`; };
