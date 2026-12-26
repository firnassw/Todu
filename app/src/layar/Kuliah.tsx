import { useState } from 'react';
import { awalMinggu, bertabrakan, hariTutup, idKesibukan, idPertemuan, kelasTanggal, kesibukanTanggal, lama, menitKuliah, NAMA_KESIBUKAN, singkatRuang, tebakKesibukan, type DataJadwal, type Kelas, type Kesibukan } from '../aturan/kelas';
import { artiMinggu } from '../aturan/semester';
import { BULAN, HARI, keDate, rentangTanggal, tambahHari, type Tanggal } from '../aturan/waktu';
import { Ikon, Karakter, Tanda } from '../bagian/Gambar';
import { Judul } from '../bagian/Judul';
import { BarisPilih, Pemilih, PilihKesibukan, Seminggu } from '../bagian/Kendali';
import { Lembar } from '../bagian/Lembar';
import { LembarJam, LembarTeks } from '../bagian/LembarIsian';
import type { IsiPesan } from '../bagian/Rangka';
import { taruh, ubah, type DbTodu } from '../data/db';
import { bisaBatal } from '../data/jadwal';

const tanggalBulan = (t: Tanggal) => { const d = keDate(t); return `${d.getDate()} ${BULAN[d.getMonth()]}`; };

const namaMinggu = (senin: Tanggal) => rentangTanggal(senin, tambahHari(senin, 5));

export const ruangTerpakai = (data: DataJadwal, kecuali = '') => [...new Set(data.jadwal.map(j => j.ruang).filter(r => r && r !== kecuali))].sort();

type Buka = { jenis: 'kelas' | 'ubah'; kelas: Kelas } | { jenis: 'kesibukan' | 'minggu' };
type Props = { data: DataJadwal; db: DbTodu; hariIni: Tanggal; tanggal: Tanggal; pesan: (p: IsiPesan) => void };

export function Kuliah({ data, db, hariIni, tanggal, pesan }: Props) {
  const [buka, setBuka] = useState<Buka | null>(null);
  const tutup = () => setBuka(null);
  const pilih = (t: Tanggal) => location.replace(`#/kuliah/${t}`);

  if (!data.jadwal.length) return (
    <main className="hari-ini kuliah-kosong">
      <section className="dulu"><p className="atas-judul">Kuliah</p><Judul>Belum ada jadwal</Judul></section>
      <Karakter jenis="libur" />
      <section className="tugas">
        <div className="kartu kaca susu kosong" data-todu-isi="Di atas putih">
          <p>Tempel tabel jadwal dari web kampus. Kelas, ruang, dan kesibukan tiap hari langsung terisi.</p>
          <a className="tombol gelap" href="#/kuliah/tempel">Tempel jadwal</a>
        </div>
      </section>
    </main>
  );

  const senin = awalMinggu(tanggal), hari = keDate(tanggal).getDay(), kelas = kelasTanggal(data, tanggal), masuk = kelas.filter(k => !k.libur);
  const kesibukan = kesibukanTanggal(data, tanggal), bentrok = masuk.filter(k => k.bentrok.length).length, alasan = hariTutup(data, tanggal);
  const jalankan = async (teks: string, kerja: () => Promise<unknown>) => {
    tutup();
    const batal = await bisaBatal(db, [db.jadwal, db.pertemuan, db.kesibukan], kerja);
    pesan({ teks, batal });
  };

  return (
    <main className="kuliah">
      <div className="alat-kuliah">
        <button type="button" className="chip-alat kaca" onClick={() => setBuka({ jenis: 'minggu' })}><Ikon nama="kalender" ukuran={22} />{namaMinggu(senin)}</button>
        <a className="chip-alat kaca" href="#/kuliah/tempel"><Ikon nama="tempel" ukuran={22} />Tempel jadwal</a>
      </div>
      <section className="dulu">
        <p className="atas-judul">{tanggal === hariIni && 'Hari ini, '}{tanggalBulan(tanggal)}</p>
        <Judul>{HARI[hari]}</Judul>
        <p className="kesibukan">
          <button type="button" aria-label={`Kesibukan ${NAMA_KESIBUKAN[kesibukan]}, ubah`} onClick={() => setBuka({ jenis: 'kesibukan' })}>{NAMA_KESIBUKAN[kesibukan]}<Ikon nama="ubah" ukuran={18} /></button>
          <span>{alasan ? alasan.nama : bentrok ? `${bentrok} kelas bentrok` : masuk.length ? `${masuk.length} kelas, ${lama(menitKuliah(kelas))}` : 'Tidak ada kelas'}</span>
        </p>
      </section>
      <Karakter jenis={kesibukan} />
      <Seminggu pilih={h => pilih(tambahHari(senin, h - 1))} hari={[0, 1, 2, 3, 4, 5].map(n => {
        const t = tambahHari(senin, n);
        return { hari: n + 1, muka: kesibukanTanggal(data, t), bawah: String(keDate(t).getDate()), dipilih: t === tanggal, ini: t === hariIni, salah: kelasTanggal(data, t).some(k => k.bentrok.length) };
      })} />
      {kelas.length > 0 && (
        <ul className="kartu kaca susu daftar-kelas" key={tanggal} data-todu-isi="Di atas putih">
          {kelas.map(k => (
            <li key={k.jadwal.id}>
              <button type="button" className={k.libur ? 'baris-kelas redup' : 'baris-kelas'} onClick={() => setBuka({ jenis: 'kelas', kelas: k })}>
                <span className="jam-kelas"><strong>{k.mulai}</strong><small>{k.selesai}</small></span>
                <span className="nama"><span>{k.matkul.singkatan}</span><small>{singkatRuang(k.ruang)}</small></span>
                {k.libur ? <span className="tanda tanda-biasa">{alasan ? { libur: 'Libur', ujian: 'Ujian', semester: 'Libur' }[alasan.jenis] : 'Diliburkan'}</span> : k.bentrok.length ? <Tanda jenis="telat" ikon="salah">Bentrok</Tanda> : k.matkul.pretest && <Tanda jenis="pre-test">Pre-test</Tanda>}
                <Ikon nama="lagi" ukuran={20} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {buka?.jenis === 'kelas' && <PilihanKelas kelas={buka.kelas} tanggal={tanggal} tutupSemua={!!alasan} tutup={tutup} ubahJam={() => setBuka({ jenis: 'ubah', kelas: buka.kelas })}
        liburkan={() => {
          const { jadwal, matkul, libur } = buka.kelas, id = idPertemuan(jadwal.id, tanggal), lama = data.pertemuan.find(p => p.id === id);
          jalankan(libur ? `${matkul.singkatan} tidak jadi libur` : `${matkul.singkatan} diliburkan minggu ini`, () => taruh(db.pertemuan, id, { mulai: lama?.mulai ?? null, selesai: lama?.selesai ?? null, ruang: lama?.ruang ?? null, libur: !libur }));
        }} />}
      {buka?.jenis === 'ubah' && <UbahKelas kelas={buka.kelas} data={data} tanggal={tanggal} tutup={tutup} simpan={(isi, seterusnya) => {
        const { jadwal, matkul, mulai, selesai } = buka.kelas, id = idPertemuan(jadwal.id, tanggal);
        const jamBeda = isi.mulai !== mulai || isi.selesai !== selesai;
        jalankan(jamBeda ? `${matkul.singkatan} jadi ${isi.mulai}-${isi.selesai}` : `Ruang ${matkul.singkatan} jadi ${isi.ruang}`, async () => {
          if (!seterusnya) return taruh(db.pertemuan, id, { ...isi, libur: false });
          await ubah(db.jadwal, jadwal.id, isi);
          // Perubahan khusus minggu ini tidak berlaku lagi, karena jadwalnya sendiri yang diganti.
          if (data.pertemuan.some(p => p.id === id)) await ubah(db.pertemuan, id, { dihapus: Date.now() });
        });
      }} />}
      {buka?.jenis === 'kesibukan' && <UbahKesibukan data={data} tanggal={tanggal} sekarang={kesibukan} tutup={tutup} simpan={(nilai, berlaku) => {
        jalankan(`${berlaku === 'hari' ? HARI[hari] : tanggalBulan(tanggal)} jadi ${NAMA_KESIBUKAN[nilai]}`, async () => {
          await taruh(db.kesibukan, idKesibukan(berlaku === 'hari' ? hari : tanggal), { nilai });
          if (berlaku === 'hari' && data.kesibukan.some(k => k.id === tanggal)) await ubah(db.kesibukan, tanggal, { dihapus: Date.now() });
        });
      }} />}
      {buka?.jenis === 'minggu' && (
        <Lembar judul="Pilih minggu" keterangan='Perubahan "Hanya minggu ini" ikut minggu yang dibuka.' tutup={tutup}>
          <div className="daftar-minggu">
            {[-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => {
              const s = tambahHari(awalMinggu(hariIni), n * 7), arti = n === 0 ? 'Minggu ini' : artiMinggu(data.kalender, s) || (n === -1 ? 'Minggu lalu' : n === 1 ? 'Minggu depan' : n > 0 ? `${n} minggu lagi` : `${-n} minggu lalu`);
              return <button key={s} type="button" aria-pressed={s === senin} ref={s === senin ? el => { el?.scrollIntoView({ block: 'nearest' }); } : undefined} onClick={() => { tutup(); pilih(n === 0 && keDate(hariIni).getDay() ? hariIni : s); }}><strong>{namaMinggu(s)}</strong><span>{arti}</span></button>;
            })}
          </div>
        </Lembar>
      )}
    </main>
  );
}

const rincian = (k: Pick<Kelas, 'mulai' | 'selesai' | 'ruang'>) => `${k.mulai}-${k.selesai}${k.ruang && `. ${k.ruang}`}`;

const PilihanKelas = ({ kelas, tanggal, tutupSemua, ubahJam, liburkan, tutup }: { kelas: Kelas; tanggal: Tanggal; /** Hari itu memang tidak ada kelas, jadi tidak perlu diliburkan. */ tutupSemua: boolean; ubahJam: () => void; liburkan: () => void; tutup: () => void }) => (
  <Lembar judul={kelas.matkul.singkatan} keterangan={`${HARI[kelas.jadwal.hari]}, ${rincian(kelas)}`} tutup={tutup}>
    <div className="pilihan-lembar">
      <BarisPilih terbalik ikon="ubah" warna="kuning" judul="Hanya minggu ini atau seterusnya" isi="Ubah jam atau ruang" tekan={ubahJam} />
      {!tutupSemua && <BarisPilih terbalik ikon="kalender" warna="oranye" judul={kelas.libur ? `Kelas ${tanggalBulan(tanggal)} kembali seperti biasa` : `Hanya untuk ${tanggalBulan(tanggal)}`} isi={kelas.libur ? 'Batalkan libur' : 'Liburkan minggu ini'} tekan={liburkan} />}
      <BarisPilih terbalik ikon="kuliah" warna="biru" judul="Nama, hari, pre-test, dan pengingat absen" isi="Ubah matkul" tekan={() => { location.hash = `#/kuliah/matkul/${kelas.jadwal.id}`; }} />
    </div>
  </Lembar>
);

type IsiUbah = { mulai: string; selesai: string; ruang: string };

function UbahKelas({ kelas, data, tanggal, simpan, tutup }: { kelas: Kelas; data: DataJadwal; tanggal: Tanggal; simpan: (isi: IsiUbah, seterusnya: boolean) => void; tutup: () => void }) {
  const { jadwal, matkul } = kelas;
  const [isi, setIsi] = useState<IsiUbah>({ mulai: kelas.mulai, selesai: kelas.selesai, ruang: kelas.ruang });
  const [berlaku, setBerlaku] = useState<'minggu' | 'seterusnya'>('minggu');
  const [sub, setSub] = useState<'jam' | 'ruang' | null>(null);
  const nama = matkul.singkatan, kembali = () => setSub(null);

  if (sub === 'jam') return <LembarJam key="jam" judul={`Jam ${nama}`} awalan={HARI[jadwal.hari]} mulai={isi.mulai} selesai={isi.selesai} simpan={(mulai, selesai) => { setIsi({ ...isi, mulai, selesai }); kembali(); }} tutup={kembali} />;
  if (sub === 'ruang') return <LembarTeks key="ruang" judul={`Ruang ${nama}`} keterangan="Tulis ruangnya, atau tekan yang sudah ada." label="Ruang" nilai={isi.ruang} saran={ruangTerpakai(data, isi.ruang)} maks={60} simpan={ruang => { setIsi({ ...isi, ruang }); kembali(); }} tutup={kembali} />;

  const tabrakan = kelasTanggal(data, tanggal).filter(k => k.jadwal.id !== jadwal.id && !k.libur && bertabrakan(k, isi));
  const sama = isi.mulai === kelas.mulai && isi.selesai === kelas.selesai && isi.ruang === kelas.ruang;
  return (
    <Lembar key="ubah" judul={`Ubah ${nama}`} keterangan={`Biasanya ${HARI[jadwal.hari]}, ${rincian(jadwal)}`} tutup={tutup}>
      <div className="isian-lembar">
        <BarisPilih ikon="jam" warna="kuning" judul="Jam" isi={`${isi.mulai}-${isi.selesai}`} tekan={() => setSub('jam')} />
        <BarisPilih ikon="lokasi" warna="biru" judul="Ruang" isi={isi.ruang || 'Belum diisi'} tekan={() => setSub('ruang')} />
      </div>
      <Pemilih nama="Berlaku" pilihan={[['minggu', 'Hanya minggu ini'], ['seterusnya', 'Seterusnya']]} nilai={berlaku} pilih={setBerlaku} />
      {tabrakan.length > 0 && <div className="peringatan"><Tanda jenis="telat" ikon="salah">Bentrok dengan {tabrakan.map(k => k.matkul.singkatan).join(' dan ')}</Tanda><p>Tetap bisa disimpan. Kedua kelas akan diberi tanda.</p></div>}
      <div className="aksi">
        <button type="button" className="tombol gelap" disabled={sama && berlaku === 'minggu'} onClick={() => simpan(isi, berlaku === 'seterusnya')}>Simpan</button>
        <button type="button" className="tombol" onClick={tutup}>Batal</button>
      </div>
    </Lembar>
  );
}

function UbahKesibukan({ data, tanggal, sekarang, simpan, tutup }: { data: DataJadwal; tanggal: Tanggal; sekarang: Kesibukan; simpan: (nilai: Kesibukan, berlaku: 'hari' | 'tanggal') => void; tutup: () => void }) {
  const hari = HARI[keDate(tanggal).getDay()], menit = menitKuliah(kelasTanggal(data, tanggal));
  const [nilai, setNilai] = useState(sekarang);
  const [berlaku, setBerlaku] = useState<'hari' | 'tanggal'>(data.kesibukan.some(k => k.id === tanggal) ? 'tanggal' : 'hari');
  return (
    <Lembar judul={`Kesibukan ${hari}`} keterangan={`Tebakan app: ${NAMA_KESIBUKAN[tebakKesibukan(menit)]}, ${menit ? `dari ${lama(menit)} kuliah` : 'karena tidak ada kelas'}. Poin adalah jatah langkah projek hari itu.`} tutup={tutup}>
      <PilihKesibukan nilai={nilai} ubah={setNilai} />
      <Pemilih nama="Berlaku" pilihan={[['hari', `Setiap ${hari}`], ['tanggal', `Hanya ${tanggalBulan(tanggal)}`]]} nilai={berlaku} pilih={setBerlaku} />
      <div className="aksi">
        <button type="button" className="tombol gelap" onClick={() => simpan(nilai, berlaku)}>Simpan</button>
        <button type="button" className="tombol" onClick={tutup}>Batal</button>
      </div>
    </Lembar>
  );
}
