import { useState } from 'react';
import { kesibukanHari } from '../aturan/kelas';
import { mingguKe, namaSemester, teksLibur, urutLibur } from '../aturan/semester';
import { rapikanLink } from '../aturan/tugas';
import { keDate, tanggalPendek, type Suasana, type Tanggal } from '../aturan/waktu';
import { EnamHari, LembarLibur, PilihanSuasana, SUASANA } from '../bagian/BagianPengaturan';
import { BatuKecil } from '../bagian/BagianProjek';
import { Batu, Ikon } from '../bagian/Gambar';
import { Judul } from '../bagian/Judul';
import { Alas, BarisPilih, KepalaIsi } from '../bagian/Kendali';
import { Lembar } from '../bagian/Lembar';
import { LembarTeks } from '../bagian/LembarIsian';
import { useLaptop, type IsiPesan } from '../bagian/Rangka';
import type { DbTodu, HariLibur, SemuaData } from '../data/db';
import { diHp } from '../data/hp';
import { hapusLibur, isiCadangan, simpanLibur, simpanSemester, simpanSpada, unduh } from '../data/pengaturan';
import { ApiKey } from './ApiKey';
import { IzinNotifikasi } from './IzinNotifikasi';
import { jumlahNyala, Notifikasi } from './Notifikasi';
import { BulatanTanggal, LANGKAH_PANDUAN, LembarSemester, lanjutPanduan, panduanTerisi } from './Panduan';

type Props = { bagian?: string; /** Layar di dalam bagian itu. */ rinci?: string; data: SemuaData; db: DbTodu; hariIni: Tanggal; sekarang: Date; email: string; /** Keadaan sinkron. */ keadaan: string; pilihSuasana: (s: Suasana) => void; keluar: () => void; pesan: (p: IsiPesan) => void };

const keUtama = () => { location.hash = '#/pengaturan'; };

export function Pengaturan(p: Props) {
  if (p.bagian === 'semester') return <Semester {...p} />;
  if (p.bagian === 'kesibukan') return (
    <main className="atur">
      <section className="dulu lanjutan"><KepalaIsi atas="Berlaku tiap minggu" kembali={keUtama} /><Judul>Kesibukan</Judul></section>
      <EnamHari data={p.data} db={p.db} pesan={p.pesan} />
      <div className="kartu kaca susu kartu-ket" data-todu-isi="Di atas putih"><h2>{p.data.jadwal.length ? 'Ditebak dari jam kuliah' : 'Belum ada jadwal kuliah'}</h2><p>Tekan satu hari kalau tidak cocok. Minggu selalu libur, dan untuk satu tanggal saja, ubah lewat Kuliah.</p></div>
    </main>
  );
  if (p.bagian === 'notifikasi') return p.rinci === 'izin' && diHp
    ? <IzinNotifikasi uji={p.data.uji} db={p.db} sekarang={p.sekarang} kembali={() => { location.hash = '#/pengaturan/notifikasi'; }} pesan={p.pesan} />
    : <Notifikasi data={p.data} db={p.db} sekarang={p.sekarang} kembali={keUtama} pesan={p.pesan} />;
  if (p.bagian === 'api-key') return <ApiKey data={p.data} db={p.db} kembali={keUtama} pesan={p.pesan} />;
  if (p.bagian === 'panduan') return <DaftarPanduan data={p.data} />;
  return <Utama {...p} />;
}

function Utama({ data, db, hariIni, email, keadaan, pilihSuasana, keluar, pesan }: Props) {
  const [buka, setBuka] = useState<'suasana' | 'spada' | 'cadangan' | 'keluar' | null>(null), tutup = () => setBuka(null), alat = useLaptop() ? 'laptop' : 'HP';
  const padat = [1, 2, 3, 4, 5, 6].filter(h => kesibukanHari(data, h) === 'padat').length, { akhir } = data.kalender;

  return (
    <main className="atur">
      <section className="dulu">
        <a className="tombol-ikon kaca hanya-hp" href="#/hari-ini" aria-label="Kembali"><Ikon nama="kembali" /></a>
        <p className="atas-judul">Masuk sebagai {email}</p>
        <Judul>Pengaturan</Judul>
      </section>
      <div className="enam-hari bulatan-atur">
        <a className="pilih-deadline" href="#/pengaturan/notifikasi"><span className="bulatan-deadline kaca"><Alas warna="hijau"><Ikon nama="lonceng" ukuran={22} /></Alas><small>{jumlahNyala(data)} nyala</small></span><span>Notifikasi</span></a>
        <a className="pilih-deadline" href="#/pengaturan/semester"><span className="bulatan-deadline kaca"><Alas warna="oranye"><Ikon nama="kalender" ukuran={22} /></Alas><small>{akhir ? `Sampai ${tanggalPendek(keDate(akhir)).slice(4)}` : 'Belum diisi'}</small></span><span>Semester</span></a>
        <a className="pilih-deadline" href="#/pengaturan/kesibukan"><span className="bulatan-deadline kaca"><Batu jenis={padat > 2 ? 'padat' : padat ? 'sedang' : 'longgar'} /><small>{padat} hari padat</small></span><span>Kesibukan</span></a>
        <button type="button" className="pilih-deadline" onClick={() => setBuka('spada')}><span className="bulatan-deadline kaca"><Alas warna="biru"><Ikon nama="tautan" ukuran={22} /></Alas><small>{data.spada ? 'Terisi' : 'Belum diisi'}</small></span><span>Alamat SPADA</span></button>
        <a className="pilih-deadline" href="#/pengaturan/api-key"><span className="bulatan-deadline kaca"><Alas warna="kuning"><Ikon nama="kunci" ukuran={22} /></Alas><small>{data.kunciAi ? `•••• ${data.kunciAi}` : 'Belum diisi'}</small></span><span>API key Gemini</span></a>
        <button type="button" className="pilih-deadline" onClick={() => setBuka('cadangan')}><span className="bulatan-deadline kaca"><Alas warna="oranye"><Ikon nama="unduh" ukuran={22} /></Alas><small>Unduh</small></span><span>Cadangan data</span></button>
      </div>
      <div className="kartu kaca kartu-atur">
        <div className="hanya-laptop suasana-atur"><h2>Suasana</h2><small>Otomatis: malam dari 18.00 sampai 05.00.</small><PilihanSuasana suasana={data.suasana} pilih={pilihSuasana} /></div>
        <div className="hanya-hp"><BarisPilih ikon="bulan" warna="biru" judul="Suasana" isi={SUASANA.find(s => s[0] === data.suasana)![1]} tekan={() => setBuka('suasana')} /></div>
        <BarisPilih ikon="info" warna="kuning" judul="Panduan awal" isi={data.panduan?.selesai ? 'Buka lagi panduan' : 'Lanjutkan panduan'} tekan={() => { location.hash = data.panduan?.selesai ? '#/pengaturan/panduan' : lanjutPanduan(data)!; }} />
        <BarisPilih ikon="orang" warna="biru" judul={keadaan} isi={`Keluar dari ${alat} ini`} tekan={() => setBuka('keluar')} />
      </div>

      {buka === 'suasana' && <Lembar judul="Suasana" keterangan="Otomatis: malam dari 18.00 sampai 05.00." tutup={tutup}><PilihanSuasana suasana={data.suasana} pilih={pilihSuasana} /><div className="aksi"><button type="button" className="tombol gelap" onClick={tutup}>Selesai</button></div></Lembar>}
      {buka === 'spada' && <LembarTeks judul="Alamat SPADA" keterangan="Dibuka dari notifikasi saat kelas mulai. Kata sandinya tidak disimpan." label="Alamat SPADA" nilai={data.spada.replace(/^https:\/\//, '')} maks={500} boleh={v => (rapikanLink(v) === null ? 'Alamat belum benar. Contohnya spada.kampus.ac.id/login.' : '')}
        bawah={data.spada && <a className="tombol buka-link" href={data.spada} target="_blank" rel="noreferrer">Coba buka</a>} tutup={tutup}
        simpan={async v => { tutup(); pesan({ teks: v ? 'Alamat SPADA disimpan' : 'Alamat SPADA dihapus', batal: await simpanSpada(db, rapikanLink(v)!) }); }} />}
      {buka === 'cadangan' && (
        <Lembar judul="Unduh cadangan" keterangan={`Tugas, projek, dan jadwalmu jadi satu berkas di ${alat} ini.`} tutup={tutup}>
          <div className="aksi">
            <button type="button" className="tombol gelap" onClick={async () => {
              tutup();
              try { await unduh(`todu-${hariIni}.json`, await isiCadangan(db, new Date())); pesan({ teks: 'Cadangan tersimpan di Unduhan' }); } catch { pesan({ teks: 'Cadangan gagal disimpan' }); }
            }}>Unduh</button>
            <button type="button" className="tombol" onClick={tutup}>Batal</button>
          </div>
        </Lembar>
      )}
      {buka === 'keluar' && (
        <Lembar judul="Keluar dari Todu?" keterangan="Tugasmu tetap tersimpan di perangkat ini, dan muncul lagi setelah kamu masuk dengan akun yang sama." tutup={tutup}>
          <div className="aksi"><button type="button" className="tombol gelap" onClick={keluar}>Keluar</button><button type="button" className="tombol" onClick={tutup}>Batal</button></div>
        </Lembar>
      )}
    </main>
  );
}

function Semester({ data, db, hariIni, pesan }: Props) {
  const { mulai, akhir, libur } = data.kalender, [tanggal, setTanggal] = useState<'mulai' | 'akhir' | null>(null), [buka, setBuka] = useState<HariLibur | 'baru' | null>(null);
  const n = mingguKe(mulai, hariIni), total = akhir && mingguKe(mulai, akhir), diLuar = (akhir && hariIni > akhir) || (mulai && hariIni < mulai), tutup = () => setBuka(null);
  // Libur baru bisa jatuh di tanggal yang sudah punya langkah projek, jadi pengguna diberi tahu.
  const kena = (dari: Tanggal, sampai: Tanggal) => { const projek = new Set(data.projek.map(p => p.id)); return data.langkah.filter(l => projek.has(l.projekId) && !l.selesaiPada && l.tanggal && l.tanggal > hariIni && l.tanggal >= dari && l.tanggal <= sampai).length; };

  return (
    <main className="atur halaman-semester">
      <section className="dulu lanjutan"><KepalaIsi atas={mulai ? namaSemester(mulai) : 'Belum diisi'} kembali={keUtama} /><Judul>Semester</Judul></section>
      <div className="deadline" role="group" aria-label="Tanggal semester">
        <BulatanTanggal label="Mulai" tanggal={mulai} tekan={() => setTanggal('mulai')} />
        {mulai && <div className="pilih-deadline minggu-ini"><span className="bulatan-deadline">{diLuar || !n ? <><small>Di luar</small><small>semester</small></> : <><small>Minggu ke</small><strong>{n}</strong>{total && <small>dari {total}</small>}</>}</span><span>Minggu ini</span></div>}
        <BulatanTanggal label="Berakhir" tanggal={akhir} tekan={() => setTanggal('akhir')} />
      </div>
      <div className="kartu putih kartu-isian" data-todu-isi="Di atas putih">
        {urutLibur(libur).map(l => <BarisPilih key={l.id} ikon={l.jenis === 'ujian' ? 'catatan' : 'kalender'} warna={l.jenis === 'ujian' ? 'kuning' : 'oranye'} judul={l.jenis === 'ujian' ? 'Minggu ujian' : 'Libur'} isi={teksLibur(l)} tekan={() => setBuka(l)} />)}
        <BarisPilih ikon="tambah" warna="hijau" isi={<span className="belum">Tambah libur atau ujian</span>} akhir={<Ikon nama="tambah" ukuran={20} />} tekan={() => setBuka('baru')} />
      </div>

      {tanggal && <LembarSemester jenis={tanggal} awal={tanggal === 'mulai' ? mulai : akhir} mulai={mulai} hariIni={hariIni} tutup={() => setTanggal(null)} pakai={async t => {
        setTanggal(null);
        pesan({ teks: tanggal === 'mulai' ? `Semester mulai ${tanggalPendek(keDate(t))}` : `Semester berakhir ${tanggalPendek(keDate(t))}`, batal: await simpanSemester(db, tanggal === 'mulai' ? { mulai: t } : { akhir: t }) });
      }} />}
      {buka && <LembarLibur libur={buka === 'baru' ? undefined : buka} hariIni={hariIni} mulai={mulai} akhir={akhir} tutup={tutup}
        simpan={async isi => {
          const lama = buka === 'baru' ? undefined : buka, langkah = kena(isi.dari, isi.sampai), nama = isi.nama || (isi.jenis === 'ujian' ? 'Minggu ujian' : 'Libur');
          tutup();
          pesan({ teks: `${nama} ${lama ? 'disimpan' : 'ditambah'}${langkah ? `, ada ${langkah} langkah projek di situ` : ''}`, batal: await simpanLibur(db, isi, lama?.id) });
        }}
        hapus={async () => { const l = buka as HariLibur; tutup(); pesan({ teks: `${l.nama || (l.jenis === 'ujian' ? 'Minggu ujian' : 'Libur')} dihapus`, batal: await hapusLibur(db, l.id) }); }} />}
    </main>
  );
}

function DaftarPanduan({ data }: { data: SemuaData }) {
  const terisi = panduanTerisi(data);
  return (
    <main className="atur">
      <section className="dulu lanjutan"><KepalaIsi atas={`${terisi.filter(Boolean).length} dari ${terisi.length} terisi`} kembali={keUtama} /><Judul>Panduan awal</Judul></section>
      <ul className="kartu kaca susu daftar-panduan" data-todu-isi="Di atas putih">
        {LANGKAH_PANDUAN.map((l, n) => <li key={l}><a href={`#/panduan/${n + 1}`}><BatuKecil jenis={terisi[n] ? 'beres' : 'belum'} /><span>{l}<span className="tersembunyi">{terisi[n] ? ', sudah terisi' : ', belum terisi'}</span></span><Ikon nama="lanjut" ukuran={20} /></a></li>)}
      </ul>
    </main>
  );
}
