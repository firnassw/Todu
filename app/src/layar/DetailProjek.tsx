import { useState } from 'react';
import { jarakHari, keadaanProjek, ketDeadline, ketLangkah, tahapan, tanggalLangkahBaru } from '../aturan/projek';
import { tanggalPendek, keDate, type Tanggal } from '../aturan/waktu';
import { LembarPecah } from '../bagian/BagianAi';
import { Cincin, JalurBatu, LembarLangkah, LembarUbahProjek, NAMA_UKURAN, PilAksi, PilTahap, StatusProjek, type IsianLangkah } from '../bagian/BagianProjek';
import { Centang, Ikon, Tanda, TumpukanBatu } from '../bagian/Gambar';
import { senangkan } from '../bagian/gerak';
import { JalanBatu } from '../bagian/JalanBatu';
import { Judul } from '../bagian/Judul';
import { BarisPilih, KepalaIsi } from '../bagian/Kendali';
import { Lembar } from '../bagian/Lembar';
import type { IsiPesan } from '../bagian/Rangka';
import type { DbTodu, Langkah, Projek, SemuaData } from '../data/db';
import { bagiUlang, hapusLangkah, hapusProjek, pecahLangkah, tambahLangkah, tandaiSelesai, ubahLangkah, ubahProjek } from '../data/projek';

type Props = { data: SemuaData; db: DbTodu; projek: Projek; hariIni: Tanggal; sekarang: () => Date; adaDeadline: Set<Tanggal>; pesan: (p: IsiPesan | null) => void };
type Buka = { jenis: 'menu' | 'ubah' | 'tambah' } | { jenis: 'pilihan' | 'ubah-langkah' | 'pecah'; langkah: Langkah };

const TAHAP_BARU = 'Langkah';

export function DetailProjek({ data, db, projek: p, hariIni, sekarang, adaDeadline, pesan }: Props) {
  const k = keadaanProjek(p, data.langkah, hariIni), tahap = k.langkah.length ? tahapan(k.langkah) : [TAHAP_BARU], anggota = p.anggota ?? [], b = k.berikutnya;
  const [pilihan, setPilihan] = useState<string | null>(null), [buka, setBuka] = useState<Buka | null>(null);
  const aktif = pilihan && tahap.includes(pilihan) ? pilihan : b?.tahap ?? tahap.at(-1)!, isi = k.langkah.filter(l => l.tahap === aktif);
  const tutup = () => setBuka(null), lewat = !k.selesai && k.sisaHari <= 0;

  const centang = async (l: Langkah) => {
    // Tahapnya tidak ikut pindah begitu langkah terakhirnya dicentang, supaya salah tekan mudah dibetulkan.
    setPilihan(aktif);
    const batal = await ubahLangkah(db, l.id, { selesaiPada: l.selesaiPada ? null : sekarang().getTime() });
    if (!l.selesaiPada) senangkan();
    pesan(l.selesaiPada ? null : { teks: `${l.nama} selesai`, batal });
  };
  const kurangnya = (n: number) => (n ? `, kurang ${n} poin` : '');

  const bagi = async () => {
    // Setelah deadline lewat tidak ada hari yang bisa dibagi, jadi deadline-nya dulu yang diganti.
    if (lewat) return setBuka({ jenis: 'ubah' });
    const { jumlah, kurang, batal } = await bagiUlang(db, data, p, hariIni);
    pesan({ teks: `${jumlah} tanggal dihitung ulang${kurangnya(kurang)}`, batal });
  };

  const sesudah = (t: string) => { const n = k.langkah.findLastIndex(l => l.tahap === t); return (n < 0 ? k.langkah.at(-1) : k.langkah[n])?.tanggal ?? null; };
  const lembar = { anggota, hariIni, deadline: p.deadline, adaDeadline, tutup };
  const keTeman = anggota.length > 1 ? `${anggota.slice(0, -1).join(', ')} dan ${anggota.at(-1)}` : anggota[0];

  return (
    <main className="detail-projek">
      <section className="dulu lanjutan">
        <KepalaIsi atas={keTeman ? `Berkelompok dengan ${keTeman}` : 'Dikerjakan sendiri'} kembali={() => { location.hash = '#/projek'; }}>
          <button type="button" className="tombol-ikon kaca" aria-label="Menu projek" onClick={() => setBuka({ jenis: 'menu' })}><Ikon nama="lagi" /></button>
        </KepalaIsi>
        <Judul>{p.nama}</Judul>
        <StatusProjek keadaan={k}>{ketDeadline(p, k, hariIni)}</StatusProjek>
      </section>
      <div className="hanya-hp"><JalurBatu keadaan={k} /></div>
      <div className="deretan hanya-laptop">
        <Cincin besar={`${k.persen}%`} kecil="selesai" label="Progres" isi={k.persen} warna={k.bermasalah ? 'oranye' : 'hijau'} />
        <Cincin besar={`${k.waktu}%`} kecil="berjalan" label="Waktu" isi={k.waktu} warna="putih" />
        <Cincin besar={String(Math.abs(k.sisaHari))} kecil={k.sisaHari < 0 ? 'hari lewat' : 'hari lagi'} label="Deadline" />
      </div>
      {k.langkah.length > 0 && <JalanBatu jumlah={k.langkah.length} kini={b ? k.langkah.indexOf(b) : k.langkah.length - 1} selesai={k.selesai} cemas={k.telat.length > 0}
        ramai={isi.length > 2} judul={b ? b.nama : 'Semua selesai'} isi={!b ? `${k.langkah.length} langkah` : k.telat.includes(b) ? `${b.anggota ?? 'Kamu'}, ${jarakHari(b.tanggal!, hariIni)}` : `Langkah ${k.langkah.indexOf(b) + 1} dari ${k.langkah.length}${b.tanggal ? `, ${jarakHari(b.tanggal, hariIni)}` : ''}`} />}
      <section className="tugas" aria-label="Langkah">
        <PilTahap tahap={tahap} aktif={aktif} pilih={setPilihan} isi={t => { const l = k.langkah.filter(l => l.tahap === t); return `${l.filter(x => x.selesaiPada).length}/${l.length}`; }} />
        {isi.length ? (
          <ul className="kartu putih daftar" key={aktif} data-todu-isi="Di atas putih">
            {isi.map(l => (
              <li key={l.id} className={l.selesaiPada ? 'baris beres' : 'baris'}>
                <Centang nama={l.nama} nyala={!!l.selesaiPada} tekan={() => centang(l)} />
                <div className="isi-langkah">
                  <button type="button" className="nama" onClick={() => setBuka({ jenis: 'pilihan', langkah: l })}><span>{l.nama}</span><small>{ketLangkah(l, hariIni)}</small></button>
                  {k.telat.includes(l) && <Tanda jenis="telat">{`T${jarakHari(l.tanggal!, hariIni).slice(1)}`}</Tanda>}
                </div>
                <TumpukanBatu ukuran={l.ukuran} />
              </li>
            ))}
          </ul>
        ) : <p className="kartu kaca kosong">Belum ada langkah. Tambah satu supaya projek ini muncul di Hari ini.</p>}
      </section>

      {k.bermasalah ? (
        <div className="aksi-layar">
          <button type="button" className="tombol-putih" onClick={bagi}>{lewat ? 'Ganti deadline' : 'Bagi ulang tanggal'}</button>
          <button type="button" className="tombol-tambah hanya-hp" aria-label="Tambah langkah" onClick={() => setBuka({ jenis: 'tambah' })}><Ikon nama="tambah" ukuran={28} /></button>
          <button type="button" className="tombol-kaca kaca hanya-laptop" onClick={() => setBuka({ jenis: 'tambah' })}>Tambah langkah</button>
        </div>
      ) : (
        <>
          <div className="aksi-layar hanya-hp"><button type="button" className="tombol-putih" onClick={() => setBuka({ jenis: 'tambah' })}>Tambah langkah</button></div>
          <PilAksi judul="Tambah langkah" isi="Tanggalnya dihitung Todu" tekan={() => setBuka({ jenis: 'tambah' })} />
        </>
      )}

      {buka?.jenis === 'menu' && (
        <Lembar judul={p.nama} keterangan={`${k.langkah.length} langkah, ${k.poin} poin.`} tutup={tutup}>
          <div className="pilihan-lembar">
            <BarisPilih terbalik ikon="ubah" warna="kuning" isi="Ubah projek" judul="Nama, deadline, dan anggota" tekan={() => setBuka({ jenis: 'ubah' })} />
            {!k.selesai && !k.bermasalah && k.langkah.length > 0 && <BarisPilih terbalik ikon="ulang" warna="biru" isi="Bagi ulang tanggal" judul="Dihitung lagi dari besok, mengikuti libur dan kesibukan" tekan={() => { tutup(); bagi(); }} />}
            {!k.selesai && k.langkah.length > 0 && <BarisPilih terbalik ikon="centang" warna="hijau" isi="Tandai selesai" judul="Sisa langkahnya ikut ditandai selesai" tekan={async () => { tutup(); pesan({ teks: 'Projek ditandai selesai', batal: await tandaiSelesai(db, k.langkah, sekarang().getTime()) }); }} />}
            <BarisPilih terbalik ikon="hapus" warna="oranye" isi="Hapus projek" judul={k.langkah.length ? `${k.langkah.length} langkahnya ikut terhapus` : 'Bisa dibatalkan'} tekan={async () => { const batal = await hapusProjek(db, p.id, data.langkah); location.replace('#/projek'); pesan({ teks: `${p.nama} dihapus`, batal }); }} />
          </div>
        </Lembar>
      )}
      {buka?.jenis === 'ubah' && <LembarUbahProjek projek={p} keadaan={k} hariIni={hariIni} adaDeadline={adaDeadline} tutup={tutup} simpan={async isi => {
        tutup();
        const { kurang, batal } = await ubahProjek(db, data, p, isi, hariIni);
        pesan({ teks: `Projek disimpan${kurangnya(kurang)}`, batal });
      }} />}
      {buka?.jenis === 'pilihan' && (
        <Lembar judul={buka.langkah.nama} keterangan={`${NAMA_UKURAN[buka.langkah.ukuran][0]}, ${buka.langkah.ukuran} poin. ${ketLangkah(buka.langkah, hariIni)}.`} tutup={tutup}>
          <div className="pilihan-lembar">
            {buka.langkah.ukuran > 1 && !buka.langkah.selesaiPada && <BarisPilih terbalik ikon="pecah" warna="biru" isi="Pecah lagi" judul="Dibagi jadi 3 sampai 5 langkah, kamu cek dulu" tekan={() => setBuka({ jenis: 'pecah', langkah: buka.langkah })} />}
            <BarisPilih terbalik ikon="ubah" warna="kuning" isi="Ubah langkah" judul={anggota.length ? 'Nama, ukuran, tanggal, dan anggota' : 'Nama, ukuran, dan tanggal'} tekan={() => setBuka({ jenis: 'ubah-langkah', langkah: buka.langkah })} />
            <BarisPilih terbalik ikon="hapus" warna="oranye" isi="Hapus langkah" judul="Bisa dibatalkan" tekan={async () => { tutup(); pesan({ teks: 'Langkah dihapus', batal: await hapusLangkah(db, buka.langkah.id) }); }} />
          </div>
        </Lembar>
      )}
      {buka?.jenis === 'pecah' && <LembarPecah data={data} projek={p} langkah={buka.langkah} adaKunci={!!data.kunciAi} hariIni={hariIni} adaDeadline={adaDeadline} tutup={tutup}
        simpan={async baru => { tutup(); setPilihan(buka.langkah.tahap); pesan({ teks: `Jadi ${baru.length} langkah`, batal: await pecahLangkah(db, data.langkah, buka.langkah, baru) }); }} />}
      {buka?.jenis === 'ubah-langkah' && <LembarLangkah {...lembar} judul="Ubah langkah" keterangan={`${p.nama}, tahap ${buka.langkah.tahap}.`} tombol="Simpan" awal={buka.langkah} hitung={() => buka.langkah.tanggal ?? hariIni}
        simpan={async (isi: IsianLangkah) => { tutup(); pesan({ teks: 'Langkah disimpan', batal: await ubahLangkah(db, buka.langkah.id, { nama: isi.nama, ukuran: isi.ukuran, anggota: isi.anggota, tanggal: isi.tanggal ?? undefined }) }); }} />}
      {buka?.jenis === 'tambah' && (() => {
        const hitung = (isi: IsianLangkah) => tanggalLangkahBaru(data, isi, sesudah(aktif), p.deadline, hariIni);
        return <LembarLangkah {...lembar} judul="Tambah langkah" keterangan={`${p.nama}, tahap ${aktif}.`} tombol="Tambah" awal={{ nama: '', ukuran: 1, anggota: null, tanggal: null }} hitung={hitung}
          simpan={async isi => {
            tutup();
            setPilihan(aktif);
            const tanggal = isi.tanggal ?? hitung(isi);
            pesan({ teks: `Langkah ditambah, ${tanggalPendek(keDate(tanggal))}`, batal: await tambahLangkah(db, p.id, data.langkah, { ...isi, tahap: aktif, tanggal }) });
          }} />;
      })()}
    </main>
  );
}
