import { useState } from 'react';
import { awalMinggu, jamDari, kelasTanggal, kesibukanTanggal, lama, menitDari, menitKuliah, NAMA_KESIBUKAN, type DataJadwal } from '../aturan/kelas';
import { HARI, tambahHari, type Tanggal } from '../aturan/waktu';
import { Ikon } from '../bagian/Gambar';
import { JudulUbah } from '../bagian/Judul';
import { AksiLayar, BarisPilih, KepalaIsi, Pemandu, Sakelar, Seminggu } from '../bagian/Kendali';
import { LembarJam, LembarSatuJam, LembarTeks } from '../bagian/LembarIsian';
import type { IsiPesan } from '../bagian/Rangka';
import { ubah, type DbTodu, type Jadwal, type Matkul } from '../data/db';
import { bisaBatal } from '../data/jadwal';
import { ruangTerpakai } from './Kuliah';

type Props = { data: DataJadwal; jadwal: Jadwal; matkul: Matkul; db: DbTodu; hariIni: Tanggal; pesan: (p: IsiPesan) => void };

/** Perubahan di sini selalu berlaku seterusnya. Perubahan untuk satu minggu dilakukan dari Kuliah. */
export function UbahMatkul({ data, jadwal, matkul, db, hariIni, pesan }: Props) {
  const [m, setM] = useState({ nama: matkul.nama, singkatan: matkul.singkatan, pretest: matkul.pretest, ingatkan: matkul.ingatkan ?? 0 });
  const [j, setJ] = useState({ hari: jadwal.hari, mulai: jadwal.mulai, selesai: jadwal.selesai, ruang: jadwal.ruang });
  const [sub, setSub] = useState<'singkatan' | 'jam' | 'ruang' | 'absen' | null>(null);
  const tutup = () => setSub(null), senin = awalMinggu(hariIni), tanggal = tambahHari(senin, j.hari - 1);
  // Dilihat sebagai minggu biasa, jadi libur dan ujian minggu ini tidak ikut dihitung.
  const nanti: DataJadwal = { ...data, kalender: undefined, jadwal: data.jadwal.map(x => (x.id === jadwal.id ? { ...x, ...j } : x)) };
  const kelas = kelasTanggal(nanti, tanggal), kesibukan = kesibukanTanggal(nanti, tanggal), kelasIni = kelas.find(k => k.jadwal.id === jadwal.id);
  const absen = jamDari(Math.min(menitDari(j.mulai) + m.ingatkan, 1435));

  const simpan = async () => {
    const batal = await bisaBatal(db, [db.matkul, db.jadwal], async () => {
      await ubah(db.matkul, matkul.id, { ...m, nama: m.nama.trim() });
      await ubah(db.jadwal, jadwal.id, j);
    });
    location.hash = `#/kuliah/${tanggal}`;
    pesan({ teks: j.hari === jadwal.hari ? `${m.singkatan} disimpan` : `${m.singkatan} pindah ke ${HARI[j.hari]}`, batal });
  };

  return (
    <main className="ubah-matkul">
      <section className="dulu lanjutan">
        <KepalaIsi atas="Ubah matkul untuk seterusnya" batal kembali={() => history.back()}>
          <button type="button" className="chip-singkatan kaca" onClick={() => setSub('singkatan')}>Singkatan: {m.singkatan}<Ikon nama="ubah" ukuran={18} /></button>
        </KepalaIsi>
        <JudulUbah nama="Nama matkul" nilai={matkul.nama} ubah={nama => setM(l => ({ ...l, nama }))} />
      </section>
      <Seminggu pilih={hari => setJ({ ...j, hari })} hari={[1, 2, 3, 4, 5, 6].map(hari => ({ hari, muka: kesibukanTanggal(nanti, tambahHari(senin, hari - 1)), dipilih: hari === j.hari }))} />
      <div className="kartu putih kartu-isian" data-todu-isi="Di atas putih">
        <BarisPilih ikon="jam" warna="oranye" judul="Jam" isi={`${j.mulai}-${j.selesai}`} tekan={() => setSub('jam')} />
        <BarisPilih ikon="lokasi" warna="biru" judul="Ruang" isi={j.ruang || 'Belum diisi'} tekan={() => setSub('ruang')} />
        <BarisPilih terbalik ikon="ubah" warna="kuning" judul={m.pretest ? 'Diingatkan dua kali' : 'Tidak ada'} isi="Pre-test" akhir={<Sakelar nama="Pre-test" nyala={m.pretest} ubah={pretest => setM({ ...m, pretest })} />} />
        <BarisPilih ikon="lonceng" warna="hijau" judul="Pengingat absen" isi={m.ingatkan ? `${m.ingatkan} menit setelah mulai, ${absen}` : `Saat kelas mulai, ${absen}`} tekan={() => setSub('absen')} />
      </div>
      <Pemandu jenis={kesibukan} judul={kelasIni?.bentrok.length ? `Bentrok dengan ${kelasIni.bentrok.join(' dan ')}` : `${HARI[j.hari]} jadi ${NAMA_KESIBUKAN[kesibukan]}`} isi={`${kelas.length} kelas, ${lama(menitKuliah(kelas))}`} />
      <AksiLayar teks="Simpan" bisa={!!m.nama.trim()} tekan={simpan} batal={() => history.back()} />

      {sub === 'singkatan' && <LembarTeks judul={`Singkatan ${matkul.singkatan}`} keterangan="Dipakai di jadwal, dan untuk mengenali matkul di nama tugas." label="Singkatan" nilai={m.singkatan} maks={16}
        boleh={v => (!v ? 'Singkatan wajib diisi.' : data.matkul.some(x => x.id !== matkul.id && x.singkatan.toLowerCase() === v.toLowerCase()) ? 'Sudah dipakai matkul lain.' : '')} simpan={singkatan => { setM({ ...m, singkatan }); tutup(); }} tutup={tutup} />}
      {sub === 'jam' && <LembarJam judul={`Jam ${m.singkatan}`} awalan={HARI[j.hari]} mulai={j.mulai} selesai={j.selesai} simpan={(mulai, selesai) => { setJ({ ...j, mulai, selesai }); tutup(); }} tutup={tutup} />}
      {sub === 'ruang' && <LembarTeks judul={`Ruang ${m.singkatan}`} keterangan="Berlaku untuk seterusnya." label="Ruang" nilai={j.ruang} saran={ruangTerpakai(data, j.ruang).slice(0, 8)} maks={60} simpan={ruang => { setJ({ ...j, ruang }); tutup(); }} tutup={tutup} />}
      {sub === 'absen' && <LembarSatuJam judul="Pengingat absen" keterangan="Absen SPADA biasanya ditutup 30 menit setelah kelas mulai. Kalau jam kelasnya berubah, pengingatnya ikut bergeser." nilai={absen} cepat={[['Saat kelas mulai', j.mulai]]} simpan={v => { setM({ ...m, ingatkan: Math.max(0, menitDari(v) - menitDari(j.mulai)) }); tutup(); }} tutup={tutup} />}
    </main>
  );
}
