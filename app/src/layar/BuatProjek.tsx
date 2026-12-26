import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import type { Pertanyaan } from '../../supabase/functions/ai/pecah.ts';
import { drafDariAi, kebiasaan, samarkan } from '../aturan/ai';
import { bagiLangkah, jarakHari, ketLangkah, tahapan, type DataProjek } from '../aturan/projek';
import { TEMPLATE, type JenisTemplate } from '../aturan/template';
import { keDate, selisihHari, tanggalPendek, type Tanggal } from '../aturan/waktu';
import { Gagal, LembarTemplate, Menyusun, Tanya, TANPA_JAWABAN, type JawabanTanya } from '../bagian/BagianAi';
import { Cincin, LembarLangkah, PilTahap, type IsianLangkah } from '../bagian/BagianProjek';
import { Ikon, Tanda, TumpukanBatu } from '../bagian/Gambar';
import { GantiDeadline } from '../bagian/GantiDeadline';
import { JalanBatu } from '../bagian/JalanBatu';
import { Judul, JudulUbah } from '../bagian/Judul';
import { BarisPilih, KepalaIsi } from '../bagian/Kendali';
import { Lembar } from '../bagian/Lembar';
import { useLaptop, type IsiPesan } from '../bagian/Rangka';
import { apakahFoto, apakahPdf, bacaSoal, GalatAi, hapusBerkas, lupakanBerkas, PALING_BESAR, siapkanFoto, susunLangkah, unggah, type JenisGalat } from '../data/ai';
import type { DbTodu, SemuaData } from '../data/db';
import { catatKunci } from '../data/pengaturan';
import { simpanProjek } from '../data/projek';

/** tanggal hanya terisi kalau dipilih pengguna. Sisanya dihitung ulang tiap kali drafnya berubah. */
type LangkahDraf = IsianLangkah & { kunci: number; tahap: string };
type Props = { data: SemuaData; db: DbTodu; hariIni: Tanggal; adaDeadline: Set<Tanggal>; pesan: (p: IsiPesan) => void };

type Isian = { nama: string; deadline: Tanggal | null; anggota: string[]; pdf: File | null; foto: File[]; /** null berarti kotak ceritanya tertutup. */ cerita: string | null };
/** soal: tanda soal yang dipakai AI, supaya draf yang soalnya sama tidak disusun dua kali. */
type Draf = { asal: JenisTemplate; langkah: LangkahDraf[] } | { asal: 'ai'; langkah: LangkahDraf[]; soal: string; jawaban: JawabanTanya };
type Layar = { di: 'isi' | 'cek' } | { di: 'proses'; ke: number } | { di: 'tanya'; daftar: Pertanyaan[] } | { di: 'gagal'; jenis: JenisGalat; ulang?: () => void };

const KOSONG: Isian = { nama: '', deadline: null, anggota: [], pdf: null, foto: [], cerita: null };
/** Disimpan di luar layarnya, supaya isian tidak hilang waktu pengguna pergi mengisi API key dulu. */
let simpanan: { db: DbTodu; isian: Isian; draf: Draf | null } | null = null;

const dariTemplate = (jenis: JenisTemplate): LangkahDraf[] => TEMPLATE[jenis].langkah.map((l, kunci) => ({ ...l, kunci, anggota: null, tanggal: null }));
const besarnya = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1).replace('.', ',').replace(',0', '')} MB`);

export function BuatProjek({ data, db, hariIni, adaDeadline, pesan }: Props) {
  const lama = simpanan?.db === db ? simpanan : null, laptop = useLaptop();
  const [isian, setIsian] = useState(lama?.isian ?? KOSONG), [draf, setDraf] = useState(lama?.draf ?? null), [layar, setLayar] = useState<Layar>({ di: 'isi' }), [sub, setSub] = useState<'deadline' | 'pdf' | 'foto' | 'template' | null>(null);
  const { deadline, anggota, pdf, foto, cerita } = isian, nama = isian.nama.trim(), tutupSub = () => setSub(null), ubah = (x: Partial<Isian>) => setIsian(i => ({ ...i, ...x }));
  const henti = useRef<AbortController>(null), pulang = useRef<'isi' | 'cek'>('isi');
  useEffect(() => { simpanan = { db, isian, draf }; }, [db, isian, draf]);
  useEffect(() => () => henti.current?.abort(), []);

  const selesai = () => { simpanan = null; hapusBerkas(); };
  const batal = () => { location.replace('#/projek'); selesai(); };
  const kembali = () => { henti.current?.abort(); setLayar({ di: pulang.current }); };

  /* Draf dari AI */

  const jalankan = async (kerja: (signal: AbortSignal) => Promise<void>) => {
    henti.current?.abort();
    const { signal } = (henti.current = new AbortController());
    try { await kerja(signal); } catch (e) {
      if (signal.aborted) return;
      const jenis = e instanceof GalatAi ? e.jenis : 'rusak';
      if (jenis === 'berkas') lupakanBerkas();
      if (jenis === 'key-kosong') await catatKunci(db, '');
      setLayar({ di: 'gagal', jenis, ulang: () => jalankan(kerja) });
    }
  };
  const berkas = [...(pdf ? [pdf] : []), ...foto], soal = JSON.stringify([nama, cerita?.trim() ?? '', ...berkas.map(f => [f.name, f.size, f.lastModified])]);

  const susun = async (jawaban: JawabanTanya, signal: AbortSignal) => {
    setLayar({ di: 'proses', ke: berkas.length ? 0 : 1 });
    const kiriman = await unggah(berkas, signal), s = samarkan(jawaban.anggota ?? []), { progres, beres, bagianku, dikumpulkan } = jawaban;
    setLayar({ di: 'proses', ke: 1 });
    const hasil = await susunLangkah({
      nama: s.tutup(nama), soal: s.tutup(cerita ?? ''), berkas: kiriman, poin: bagiLangkah(data, [], deadline!, hariIni).tersedia, kebiasaan: kebiasaan(await db.langkah.toArray(), await db.projek.toArray()),
      jawaban: { progres: beres ? `${progres}. Yang sudah beres: ${s.tutup(beres)}` : progres, teman: jawaban.anggota ? s.nama : undefined, bagianku: s.tutup(bagianku), dikumpulkan },
    }, signal);
    signal.throwIfAborted();
    setDraf({ asal: 'ai', soal, jawaban, langkah: drafDariAi(hasil, s) });
    ubah({ anggota: jawaban.anggota ?? [] });
    setLayar({ di: 'cek' });
  };

  const susunAi = () => {
    pulang.current = 'isi';
    if (!data.kunciAi) return setLayar({ di: 'gagal', jenis: 'key-kosong' });
    // Soalnya masih sama, misalnya pengguna hanya kembali untuk mengganti deadline.
    if (draf?.asal === 'ai' && draf.soal === soal) { setDraf({ ...draf, langkah: sesuaikan(draf.langkah, anggota) }); return setLayar({ di: 'cek' }); }
    jalankan(async signal => {
      // Tanpa soal tidak ada yang perlu dibaca, jadi semuanya langsung ditanyakan.
      if (!berkas.length && !cerita?.trim()) return setLayar({ di: 'tanya', daftar: ['progres', 'kelompok', 'dikumpulkan'] });
      setLayar({ di: 'proses', ke: 0 });
      const { belumJelas } = await bacaSoal({ nama, soal: cerita ?? '', berkas: await unggah(berkas, signal) }, signal);
      if (belumJelas.length) setLayar({ di: 'tanya', daftar: belumJelas }); else await susun(TANPA_JAWABAN, signal);
    });
  };

  /* Draf dari template */

  const sesuaikan = (langkah: LangkahDraf[], anggota: string[]) => langkah.map(l => ({ ...l, anggota: l.anggota && anggota.includes(l.anggota) ? l.anggota : null, tanggal: l.tanggal && l.tanggal <= deadline! ? l.tanggal : null }));
  const pakaiTemplate = (asal: JenisTemplate, anggota: string[]) => {
    // Draf yang sudah diubah tetap dipakai kalau pengguna hanya kembali untuk mengganti nama, deadline, atau anggota.
    setDraf({ asal, langkah: draf?.asal === asal ? sesuaikan(draf.langkah, anggota) : dariTemplate(asal) });
    ubah({ anggota });
    tutupSub();
    setLayar({ di: 'cek' });
  };

  const susunUlang = () => {
    const d = draf!, kembalikan = () => { setDraf(d); setLayar({ di: 'cek' }); };
    if (d.asal !== 'ai') { setDraf({ asal: d.asal, langkah: dariTemplate(d.asal) }); return pesan({ teks: 'Draf kembali ke template', batal: kembalikan }); }
    pulang.current = 'cek';
    jalankan(async signal => { await susun(d.jawaban, signal); pesan({ teks: 'Draf disusun ulang', batal: kembalikan }); });
  };

  /* Soal */

  const terima = async (semua: File[]) => {
    const baru = semua.find(apakahPdf), gambar = semua.filter(apakahFoto).slice(0, 5);
    tutupSub();
    if (!baru && !gambar.length) return pesan({ teks: 'Hanya PDF dan foto yang bisa dibaca' });
    if (baru && baru.size > PALING_BESAR) return pesan({ teks: 'PDF-nya lebih dari 50 MB' });
    const siap = await Promise.all(gambar.map(siapkanFoto));
    setIsian(i => ({ ...i, pdf: baru ?? i.pdf, foto: siap.length ? siap : i.foto }));
  };
  const [pemilih, bukaPemilih] = usePemilih(terima), pilih = (jenis: 'pdf' | 'foto') => (laptop ? bukaPemilih(jenis) : setSub(jenis));
  const lepas = (x: Partial<Isian>, teks: string) => { const awal = { pdf, foto, cerita }; ubah(x); pesan({ teks, batal: () => ubah(awal) }); };
  const jatuh = { onDragOver: (e: DragEvent) => e.preventDefault(), onDrop: (e: DragEvent) => { e.preventDefault(); terima([...e.dataTransfer.files]); } };
  const namaSoal = berkas.length > 1 ? `${berkas.length} file` : berkas[0]?.name, ukuranSoal = besarnya(berkas.reduce((n, f) => n + f.size, 0));

  const template = sub === 'template' && <LembarTemplate anggota={anggota} pakai={pakaiTemplate} tutup={tutupSub} />;
  if (layar.di === 'proses') return <Menyusun ke={layar.ke} tutup={kembali} />;
  if (layar.di === 'tanya') return <Tanya daftar={layar.daftar} tutup={kembali} selesai={j => jalankan(signal => susun(j, signal))} />;
  if (layar.di === 'gagal') return <><Gagal jenis={layar.jenis} ulang={layar.ulang} tutup={kembali} ubahSoal={() => setLayar({ di: 'isi' })} template={() => setSub('template')} />{template}</>;
  if (layar.di === 'cek' && draf && deadline) return <CekDraf nama={nama} deadline={deadline} anggota={anggota} langkah={draf.langkah} ubah={langkah => setDraf({ ...draf, langkah })} data={data} hariIni={hariIni} adaDeadline={adaDeadline} pesan={pesan} kembali={() => setLayar({ di: 'isi' })} susunUlang={susunUlang}
    simpan={async langkah => {
      const { id, batal } = await simpanProjek(db, { nama, deadline, anggota }, langkah);
      location.replace(`#/projek/${id}`);
      selesai();
      pesan({ teks: 'Projek disimpan', batal: () => { batal(); location.replace('#/projek'); } });
    }} />;

  const bisa = !!nama && !!deadline;
  return (
    <main className="ubah-tugas buat-projek" {...jatuh}>
      <section className="dulu lanjutan">
        <KepalaIsi atas="Projek baru" batal kembali={batal} />
        <JudulUbah nama="Nama projek" nilai={isian.nama} fokus={!isian.nama} ubah={v => ubah({ nama: v })} />
      </section>
      <div className="deadline" role="group" aria-label="Soal">
        {([['PDF', 'catatan', !!pdf, () => (pdf ? lepas({ pdf: null }, `${pdf.name} dilepas`) : pilih('pdf'))], ['Foto', 'foto', foto.length > 0, () => (foto.length ? lepas({ foto: [] }, 'Foto soal dilepas') : pilih('foto'))],
          ['Cerita', 'obrolan', cerita !== null, () => (cerita === null ? ubah({ cerita: '' }) : cerita.trim() ? lepas({ cerita: null }, 'Cerita dihapus') : ubah({ cerita: null }))]] as const).map(([label, ikon, ada, tekan]) => (
          <button key={label} type="button" className="pilih-deadline" aria-pressed={ada} onClick={tekan}><span className="bulatan-deadline kaca"><Ikon nama={ikon} ukuran={46} /></span><span>{label}</span></button>
        ))}
      </div>
      <div className="kartu putih kartu-isian" data-todu-isi="Di atas putih">
        {deadline ? <BarisPilih ikon="kalender" warna="oranye" judul="Deadline" isi={`${tanggalPendek(keDate(deadline))}, ${jarakHari(deadline, hariIni)}`} tekan={() => setSub('deadline')} />
          : <BarisPilih ikon="kalender" warna="oranye" isi={<span className="belum">Deadline</span>} akhir={<Ikon nama="tambah" ukuran={20} />} tekan={() => setSub('deadline')} />}
        {berkas.length > 0 && <div className="hanya-hp"><BarisPilih ikon={pdf ? 'catatan' : 'foto'} warna="kuning" judul={`Soal, ${ukuranSoal}`} isi={<span className="nama-file">{namaSoal}</span>} tekan={() => setSub(pdf ? 'pdf' : 'foto')} /></div>}
        {(cerita === null || berkas.length > 0) && (
          <button type="button" className="zona hanya-laptop" onClick={() => bukaPemilih(pdf || !foto.length ? 'pdf' : 'foto')}>
            <Ikon nama={!berkas.length ? 'unggah' : pdf ? 'catatan' : 'foto'} ukuran={40} />
            <span className="isi-baris"><strong className="nama-file">{namaSoal ?? 'Seret soalnya ke sini'}</strong><small>{berkas.length ? `${ukuranSoal}, siap dibaca` : 'PDF atau foto, paling besar 50 MB'}</small>{berkas.length > 0 && <small>Seret file lain ke sini untuk mengganti.</small>}</span>
          </button>
        )}
        {cerita !== null && <textarea className="isian-catatan isian-cerita" value={cerita} autoFocus={!cerita} onChange={e => ubah({ cerita: e.target.value })} aria-label="Cerita soal" placeholder="Apa yang dibuat, syaratnya, dan apa yang dikumpulkan" maxLength={20000} />}
        <p className={cerita === null ? 'ingat hanya-laptop' : 'ingat'}><Ikon nama="peringatan" ukuran={20} />Hapus dulu nama, NIM, dan nomor telepon dari soalnya.</p>
      </div>
      <div className="aksi-layar">
        <button type="button" className="tombol-putih" disabled={!bisa} onClick={susunAi}>Susun dengan AI</button>
        <button type="button" className="tombol-kaca kaca" disabled={!bisa} onClick={() => setSub('template')}>Pakai template</button>
      </div>

      {pemilih}
      {template}
      {sub === 'deadline' && <GantiDeadline judul="Deadline projek" keterangan="Langkah terakhirnya selesai sehari sebelumnya." awal={deadline ?? undefined} hariIni={hariIni} adaDeadline={adaDeadline} pakai={t => { ubah({ deadline: t }); tutupSub(); }} tutup={tutupSub} />}
      {(sub === 'pdf' || sub === 'foto') && <LembarPribadi jenis={sub} terima={terima} tutup={tutupSub} />}
    </main>
  );
}

/** Pemilih file yang tersembunyi, dan cara membukanya. */
function usePemilih(terima: (f: File[]) => void): [ReactNode, (jenis: 'pdf' | 'foto') => void] {
  const ref = useRef<HTMLInputElement>(null);
  return [
    <input ref={ref} type="file" hidden onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) terima(f); }} />,
    jenis => { const e = ref.current!; e.accept = jenis === 'pdf' ? 'application/pdf,.pdf' : 'image/*'; e.multiple = jenis === 'foto'; e.click(); },
  ];
}

/** Di laptop peringatannya selalu tampil di kartu, jadi lembar ini hanya untuk HP. */
function LembarPribadi({ jenis, terima, tutup }: { jenis: 'pdf' | 'foto'; terima: (f: File[]) => void; tutup: () => void }) {
  const [pemilih, buka] = usePemilih(terima);
  return (
    <Lembar judul="Hapus data pribadi dulu" keterangan="Soalmu dikirim ke Gemini untuk dibaca. Di paket gratis, Google boleh memakai isinya. Pastikan ini sudah tidak ada:" tutup={tutup}>
      <div className="pilihan-lembar">
        <BarisPilih terbalik ikon="orang" warna="kuning" isi="Nama dan NIM" judul="Punyamu dan teman sekelompokmu" />
        <BarisPilih terbalik ikon="obrolan" warna="kuning" isi="Nomor telepon" judul="Punya dosen, asisten, atau teman" />
      </div>
      <div className="aksi"><button type="button" className="tombol gelap" onClick={() => buka(jenis)}>{jenis === 'pdf' ? 'Sudah, pilih file' : 'Sudah, pilih foto'}</button><button type="button" className="tombol" onClick={tutup}>Batal</button></div>
      {pemilih}
    </Lembar>
  );
}

type PropsDraf = Omit<Props, 'db' | 'data'> & {
  data: DataProjek; nama: string; deadline: Tanggal; anggota: string[]; langkah: LangkahDraf[]; susunUlang: () => void;
  ubah: (l: LangkahDraf[]) => void; kembali: () => void; simpan: (l: (Omit<LangkahDraf, 'tanggal' | 'kunci'> & { tanggal: Tanggal })[]) => void;
};

function CekDraf({ nama, deadline, anggota, langkah, susunUlang, ubah, data, hariIni, adaDeadline, pesan, kembali, simpan }: PropsDraf) {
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
        <button type="button" className="tombol-kaca kaca" onClick={() => { setPilihan(null); susunUlang(); }}>Susun ulang</button>
      </div>

      {buka === 'tambah' && <LembarLangkah {...lembar} judul="Tambah langkah" keterangan={`${nama}, tahap ${aktif}.`} tombol="Tambah" awal={{ nama: '', ukuran: 1, anggota: null, tanggal: null }} hitung={isi => { const [l, n] = dengan(isi); return bagi(l).tanggal[n]; }}
        simpan={isi => { ubah(dengan(isi)[0]); setPilihan(aktif); tutup(); }} />}
      {buka && buka !== 'tambah' && <LembarLangkah {...lembar} judul="Ubah langkah" keterangan={`${nama}, tahap ${buka.tahap}.`} tombol="Simpan" awal={buka} hitung={isi => bagi(diganti(buka, isi)).tanggal[langkah.findIndex(l => l.kunci === buka.kunci)]}
        simpan={isi => { ubah(diganti(buka, isi)); tutup(); }}
        hapus={() => { const lama = langkah; ubah(langkah.filter(l => l.kunci !== buka.kunci)); tutup(); pesan({ teks: 'Langkah dihapus', batal: () => ubah(lama) }); }} />}
    </main>
  );
}
