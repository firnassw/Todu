import { useMemo, useState } from 'react';
import { bacaAnggota, bagiLangkah, jarakHari, ketLangkah, tahapan, type DataProjek } from '../aturan/projek';
import { TEMPLATE, type JenisTemplate } from '../aturan/template';
import { keDate, selisihHari, tanggalPendek, type Tanggal } from '../aturan/waktu';
import { Cincin, LembarLangkah, PilTahap, type IsianLangkah } from '../bagian/BagianProjek';
import { Ikon, Tanda, TumpukanBatu } from '../bagian/Gambar';
import { GantiDeadline } from '../bagian/GantiDeadline';
import { JalanBatu } from '../bagian/JalanBatu';
import { Judul, JudulUbah } from '../bagian/Judul';
import { AksiLayar, BarisPilih, KepalaIsi } from '../bagian/Kendali';
import { LembarTeks } from '../bagian/LembarIsian';
import type { IsiPesan } from '../bagian/Rangka';
import type { DbTodu } from '../data/db';
import { simpanProjek } from '../data/projek';

/** tanggal hanya terisi kalau dipilih pengguna. Sisanya dihitung ulang tiap kali drafnya berubah. */
type LangkahDraf = IsianLangkah & { kunci: number; tahap: string };
type Props = { data: DataProjek; db: DbTodu; hariIni: Tanggal; adaDeadline: Set<Tanggal>; pesan: (p: IsiPesan) => void };

const dariTemplate = (jenis: JenisTemplate): LangkahDraf[] => TEMPLATE[jenis].langkah.map((l, kunci) => ({ ...l, kunci, anggota: null, tanggal: null }));

export function BuatProjek({ data, db, hariIni, adaDeadline, pesan }: Props) {
  const [nama, setNama] = useState(''), [deadline, setDeadline] = useState<Tanggal | null>(null), [anggota, setAnggota] = useState<string[]>([]), [jenis, setJenis] = useState<JenisTemplate>('umum');
  const [draf, setDraf] = useState<{ jenis: JenisTemplate; langkah: LangkahDraf[] } | null>(null), [cek, setCek] = useState(false);
  const [sub, setSub] = useState<'deadline' | 'anggota' | null>(null), tutupSub = () => setSub(null);

  const susun = () => {
    // Draf yang sudah diubah tetap dipakai kalau pengguna hanya kembali untuk mengganti nama, deadline, atau anggota.
    if (draf?.jenis !== jenis) setDraf({ jenis, langkah: dariTemplate(jenis) });
    else setDraf({ jenis, langkah: draf.langkah.map(l => ({ ...l, anggota: l.anggota && anggota.includes(l.anggota) ? l.anggota : null, tanggal: l.tanggal && l.tanggal <= deadline! ? l.tanggal : null })) });
    setCek(true);
  };

  if (cek && draf && deadline) return <CekDraf nama={nama.trim()} deadline={deadline} anggota={anggota} jenis={jenis} langkah={draf.langkah} ubah={langkah => setDraf({ jenis, langkah })} data={data} hariIni={hariIni} adaDeadline={adaDeadline} pesan={pesan} kembali={() => setCek(false)}
    simpan={async langkah => {
      const { id, batal } = await simpanProjek(db, { nama: nama.trim(), deadline, anggota }, langkah);
      location.replace(`#/projek/${id}`);
      pesan({ teks: 'Projek disimpan', batal: () => { batal(); location.replace('#/projek'); } });
    }} />;

  return (
    <main className="ubah-tugas buat-projek">
      <section className="dulu lanjutan">
        <KepalaIsi atas="Projek baru" batal kembali={() => location.replace('#/projek')} />
        <JudulUbah nama="Nama projek" nilai={nama} fokus={!nama} ubah={setNama} />
      </section>
      <div className="deadline" role="group" aria-label="Jenis projek">
        {(['aplikasi', 'makalah', 'survei'] as const).map(j => (
          <button key={j} type="button" className="pilih-deadline" aria-pressed={j === jenis} onClick={() => setJenis(j === jenis ? 'umum' : j)}>
            <span className="bulatan-deadline kaca"><Ikon nama={TEMPLATE[j].ikon} ukuran={46} /></span><span>{TEMPLATE[j].nama}</span>
          </button>
        ))}
      </div>
      <div className="kartu putih kartu-isian" data-todu-isi="Di atas putih">
        {deadline ? <BarisPilih ikon="kalender" warna="oranye" judul="Deadline" isi={`${tanggalPendek(keDate(deadline))}, ${jarakHari(deadline, hariIni)}`} tekan={() => setSub('deadline')} />
          : <BarisPilih ikon="kalender" warna="oranye" isi={<span className="belum">Deadline</span>} akhir={<Ikon nama="tambah" ukuran={20} />} tekan={() => setSub('deadline')} />}
        <BarisPilih ikon="orang" warna="biru" judul="Anggota" isi={anggota.length ? anggota.join(', ') : 'Dikerjakan sendiri'} tekan={() => setSub('anggota')} />
        <BarisPilih ikon="susun" warna="kuning" judul="Langkah awal" isi={`${TEMPLATE[jenis].nama}, ${TEMPLATE[jenis].langkah.length} langkah`} />
      </div>
      <AksiLayar teks="Pakai template" bisa={!!nama.trim() && !!deadline} tekan={susun} batal={() => location.replace('#/projek')} />

      {sub === 'deadline' && <GantiDeadline judul="Deadline projek" keterangan="Langkah terakhirnya selesai sehari sebelumnya." awal={deadline ?? undefined} hariIni={hariIni} adaDeadline={adaDeadline} pakai={t => { setDeadline(t); tutupSub(); }} tutup={tutupSub} />}
      {sub === 'anggota' && <LembarTeks judul="Anggota" keterangan="Tulis nama temanmu, pisahkan dengan koma. Kosongkan kalau sendiri." label="Anggota" nilai={anggota.join(', ')} maks={200} simpan={v => { setAnggota(bacaAnggota(v)); tutupSub(); }} tutup={tutupSub} />}
    </main>
  );
}

type PropsDraf = Omit<Props, 'db'> & {
  nama: string; deadline: Tanggal; anggota: string[]; jenis: JenisTemplate; langkah: LangkahDraf[];
  ubah: (l: LangkahDraf[]) => void; kembali: () => void; simpan: (l: (Omit<LangkahDraf, 'tanggal' | 'kunci'> & { tanggal: Tanggal })[]) => void;
};

function CekDraf({ nama, deadline, anggota, jenis, langkah, ubah, data, hariIni, adaDeadline, pesan, kembali, simpan }: PropsDraf) {
  const [pilihan, setPilihan] = useState<string | null>(null), [buka, setBuka] = useState<LangkahDraf | 'tambah' | null>(null), [menyimpan, setMenyimpan] = useState(false);
  const bagi = (l: LangkahDraf[]) => bagiLangkah(data, l, deadline, hariIni), hasil = useMemo(() => bagi(langkah), [data, langkah, deadline, hariIni]);
  const tahap = langkah.length ? tahapan(langkah) : ['Rencana'], aktif = pilihan && tahap.includes(pilihan) ? pilihan : tahap[0], kurang = Math.max(0, hasil.butuh - hasil.tersedia);
  const jadi = langkah.map((l, n) => ({ ...l, tanggal: hasil.tanggal[n] })), sisaHari = selisihHari(hariIni, deadline);
  const saran = anggota.length ? `Undur deadline atau beri sebagian ke ${anggota[0]}.` : 'Undur deadline atau kecilkan langkahnya.', butuh = `Bagianmu butuh ${hasil.butuh} poin, tersedia ${hasil.tersedia} poin`;
  const tutup = () => setBuka(null);

  /** Langkah baru masuk di akhir tahap yang sedang dibuka. */
  const dengan = (isi: IsianLangkah) => {
    const n = langkah.findLastIndex(l => l.tahap === aktif) + 1 || langkah.length;
    return [langkah.toSpliced(n, 0, { ...isi, tahap: aktif, kunci: Math.max(-1, ...langkah.map(l => l.kunci)) + 1 }), n] as const;
  };
  const diganti = (l: LangkahDraf, isi: IsianLangkah) => langkah.map(x => (x.kunci === l.kunci ? { ...x, ...isi } : x));
  const lembar = { anggota, hariIni, deadline, adaDeadline, tutup };

  return (
    <main className="detail-projek cek-draf">
      <section className="dulu lanjutan">
        <KepalaIsi atas="Draf, belum disimpan" kembali={kembali} />
        <Judul>{nama}</Judul>
        <div className="kapasitas">
          <Tanda jenis={kurang ? 'telat' : 'selesai'} ikon={kurang ? 'salah' : undefined}>{kurang ? `Kurang ${kurang} poin` : 'Waktunya cukup'}</Tanda>
          <p>{butuh}</p>
          <div className={`bilah hanya-hp ${kurang ? 'kurang' : ''}`} aria-hidden="true"><i style={{ width: `${kurang ? (hasil.tersedia / hasil.butuh) * 100 : (hasil.butuh / (hasil.tersedia || 1)) * 100}%` }} /></div>
          {kurang > 0 && <small className="hanya-hp">{saran}</small>}
        </div>
      </section>
      <div className="deretan hanya-laptop">
        <Cincin besar={String(hasil.butuh)} kecil={`dari ${hasil.tersedia} poin`} label="Kapasitasmu" isi={kurang ? 100 : (hasil.butuh / (hasil.tersedia || 1)) * 100} warna={kurang ? 'oranye' : 'hijau'} />
        <Cincin besar={String(langkah.length)} kecil="langkah" label="Langkah" />
        <Cincin besar={String(sisaHari)} kecil="hari lagi" label="Deadline" />
      </div>
      <JalanBatu jumlah={1} kini={0} judul={kurang ? 'Belum muat' : 'Siap mulai'} isi={kurang ? saran.replace(/\.$/, '') : langkah.length ? `Langkah pertama ${tanggalPendek(keDate(hasil.tanggal[0]))}` : 'Belum ada langkah'} muka={kurang ? 'padat' : 'longgar'} />
      <section className="tugas" aria-label="Langkah">
        <PilTahap tahap={tahap} aktif={aktif} pilih={setPilihan} isi={t => String(langkah.filter(l => l.tahap === t).length)} />
        <ul className="kartu putih daftar" key={aktif} data-todu-isi="Di atas putih">
          {jadi.map((l, n) => l.tahap === aktif && (
            <li key={l.kunci}>
              <button type="button" className="baris-draf" onClick={() => setBuka(langkah[n])}><TumpukanBatu ukuran={l.ukuran} /><span className="nama"><span>{l.nama}</span><small>{ketLangkah(l, hariIni)}</small></span><Ikon nama="ubah" ukuran={22} /></button>
            </li>
          ))}
          <li><button type="button" className="baris-draf" onClick={() => setBuka('tambah')}><Ikon nama="tambah" ukuran={32} /><span className="nama"><span>Tambah langkah</span></span></button></li>
        </ul>
      </section>
      <div className="aksi-layar">
        <button type="button" className="tombol-putih" disabled={!langkah.length || menyimpan} onClick={() => { setMenyimpan(true); simpan(jadi.map(({ kunci: _, ...l }) => l)); }}>Simpan projek</button>
        <button type="button" className="tombol-kaca kaca" onClick={() => { const lama = langkah; ubah(dariTemplate(jenis)); setPilihan(null); pesan({ teks: 'Draf kembali ke template', batal: () => ubah(lama) }); }}>Susun ulang</button>
      </div>

      {buka === 'tambah' && <LembarLangkah {...lembar} judul="Tambah langkah" keterangan={`${nama}, tahap ${aktif}.`} tombol="Tambah" awal={{ nama: '', ukuran: 1, anggota: null, tanggal: null }} hitung={isi => { const [l, n] = dengan(isi); return bagi(l).tanggal[n]; }}
        simpan={isi => { ubah(dengan(isi)[0]); setPilihan(aktif); tutup(); }} />}
      {buka && buka !== 'tambah' && <LembarLangkah {...lembar} judul="Ubah langkah" keterangan={`${nama}, tahap ${buka.tahap}.`} tombol="Simpan" awal={buka} hitung={isi => bagi(diganti(buka, isi)).tanggal[langkah.findIndex(l => l.kunci === buka.kunci)]}
        simpan={isi => { ubah(diganti(buka, isi)); tutup(); }}
        hapus={() => { const lama = langkah; ubah(langkah.filter(l => l.kunci !== buka.kunci)); tutup(); pesan({ teks: 'Langkah dihapus', batal: () => ubah(lama) }); }} />}
    </main>
  );
}
