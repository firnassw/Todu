import { useEffect, useMemo, useState } from 'react';
import { JENIS_NOTIFIKASI, susunPengingat, type JenisNotifikasi } from '../aturan/pengingat';
import { KartuNotifikasi, NOTIFIKASI } from '../bagian/BagianNotifikasi';
import { Ikon } from '../bagian/Gambar';
import { Judul } from '../bagian/Judul';
import { Alas, BarisPilih, KepalaIsi, Sakelar } from '../bagian/Kendali';
import { LembarSatuJam } from '../bagian/LembarIsian';
import type { IsiPesan } from '../bagian/Rangka';
import type { DbTodu, SemuaData } from '../data/db';
import { diHp, hp } from '../data/hp';
import { nyalakanNotifikasi, simpanJamNotifikasi } from '../data/pengaturan';

type Props = { data: SemuaData; db: DbTodu; sekarang: Date; kembali: () => void; pesan: (p: IsiPesan) => void };

const BAGIAN: [string, JenisNotifikasi[]][] = [['Harian', ['pagi', 'malam', 'h3']], ['Kuliah', ['kelas', 'pretest']], ['Deadline', ['jam3', 'menit10']]];
const ISI_LEMBAR = { pagi: 'Berisi deadline hari ini dan satu langkah projek.', malam: 'Berisi deadline dan pre-test besok.' };

export const jumlahNyala = (d: Pick<SemuaData, 'notifikasi'>) => JENIS_NOTIFIKASI.filter(j => !d.notifikasi.mati.includes(j)).length;

/** Jenis dan jam notifikasi. Bisa diatur dari laptop juga, notifikasinya tetap muncul di HP. */
export function Notifikasi({ data, db, sekarang, kembali, pesan }: Props) {
  const [aktif, setAktif] = useState(0), [jam, setJam] = useState<'pagi' | 'malam' | null>(null), [izin, setIzin] = useState(true), { mati } = data.notifikasi, jenis = BAGIAN[aktif][1];
  // Notifikasi uji tidak ditampilkan di sini, supaya contohnya selalu isi yang sebenarnya.
  const daftar = useMemo(() => susunPengingat({ ...data, uji: null }, sekarang), [data, sekarang]);
  useEffect(() => {
    if (!diHp) return;
    const cek = () => { if (!document.hidden) hp.keadaan().then(k => setIzin(k.notifikasi && k.baterai)); };
    cek();
    document.addEventListener('visibilitychange', cek);
    return () => document.removeEventListener('visibilitychange', cek);
  }, []);
  const keIzin = () => { location.hash = '#/pengaturan/notifikasi/izin'; };

  return (
    <main className="atur layar-notifikasi">
      <section className="dulu lanjutan">
        <KepalaIsi atas={`${jumlahNyala(data)} dari ${JENIS_NOTIFIKASI.length} nyala${diHp ? '' : ', muncul di HP'}`} kembali={kembali}>{diHp && izin && <button type="button" className="chip-singkatan kaca" onClick={keIzin}>Izin HP<Ikon nama="lanjut" ukuran={18} /></button>}</KepalaIsi>
        <Judul>Notifikasi</Judul>
      </section>
      <div className="isi-notif">
        <div className="tempat-notif">
          {izin ? <KartuNotifikasi daftar={daftar} jenis={jenis} sekarang={sekarang} />
            : <div className="kartu putih" data-todu-isi="Di atas putih"><BarisPilih ikon="peringatan" warna="oranye" judul="Notifikasi belum bisa muncul" isi="Lengkapi izin HP" tekan={keIzin} /></div>}
        </div>
        <div className="pil-kelompok" role="group" aria-label="Jenis notifikasi">
          {BAGIAN.map(([nama, isi], n) => <button key={nama} type="button" className="pil kaca" aria-pressed={n === aktif} onClick={() => setAktif(n)}>{nama}<span className="lencana">{isi.length}</span></button>)}
        </div>
        <div key={aktif} className="kartu putih kartu-jenis" data-todu-isi="Di atas putih">
          {jenis.map(j => {
            const { nama, ket, ikon, warna } = NOTIFIKASI[j], nyala = !mati.includes(j);
            return (
              <div key={j} className="baris-pilih">
                <Alas warna={warna}><Ikon nama={ikon} ukuran={22} /></Alas>
                <span className="isi-baris"><strong>{nama}</strong><small>{j === 'kelas' && !data.spada ? 'Alamat SPADA belum diisi' : ket}</small></span>
                {(j === 'pagi' || j === 'malam') && nyala && <button type="button" className="chip-jam" aria-label={`Jam notifikasi ${nama.toLowerCase()}, ${data.notifikasi[j]}`} onClick={() => setJam(j)}>{data.notifikasi[j]}</button>}
                <Sakelar nama={nama} nyala={nyala} ubah={v => { nyalakanNotifikasi(db, j, v); }} />
              </div>
            );
          })}
        </div>
      </div>
      {jam && <LembarSatuJam judul={`Notifikasi ${jam}`} keterangan={ISI_LEMBAR[jam]} nilai={data.notifikasi[jam]} tutup={() => setJam(null)}
        simpan={async v => { const j = jam; setJam(null); if (v !== data.notifikasi[j]) pesan({ teks: `Notifikasi ${j} jadi ${v}`, batal: await simpanJamNotifikasi(db, { [j]: v }) }); }} />}
    </main>
  );
}
