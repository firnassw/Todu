import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Pertanyaan } from '../../supabase/functions/ai/pecah.ts';
import { KE_POIN, KE_UKURAN, samarkan } from '../aturan/ai';
import type { Kesibukan } from '../aturan/kelas';
import { bacaAnggota, ketLangkah, tanggalPecahan, type DataProjek } from '../aturan/projek';
import { TEMPLATE, type JenisTemplate } from '../aturan/template';
import type { Tanggal } from '../aturan/waktu';
import { GalatAi, pecahLagi, type JenisGalat } from '../data/ai';
import type { Langkah, Projek } from '../data/db';
import { BatuKecil, LembarLangkah, type IsianLangkah } from './BagianProjek';
import { Batu, Ikon, Karakter, TumpukanBatu } from './Gambar';
import { Judul } from './Judul';
import { BarisPilih, IsianKotak, KepalaIsi } from './Kendali';
import { Lembar } from './Lembar';
import { LembarTeks } from './LembarIsian';

/* Sedang menyusun dan gagal */

export const Kabar = ({ atas, judul, muka, mundur, tutup, children }: { atas: string; judul: string; muka: Kesibukan; /** Tombolnya kembali, bukan batal. */ mundur?: boolean; tutup: () => void; children: ReactNode }) => (
  <main className="atur siap-dipakai kabar-ai">
    <section className="dulu lanjutan"><KepalaIsi atas={atas} batal={!mundur} kembali={tutup} /><Judul>{judul}</Judul></section>
    <Karakter jenis={muka} />
    <div className="kartu kaca susu kartu-ket" data-todu-isi="Di atas putih">{children}</div>
  </main>
);

/** ke: proses yang sedang berjalan, mulai dari 0. */
export const Proses = ({ daftar, ke, ...kabar }: { atas: string; judul: string; daftar: string[]; ke: number; mundur?: boolean; tutup: () => void }) => (
  <Kabar {...kabar} muka="sedang">
    <ul className="proses-ai" role="status">
      {daftar.map((p, n) => <li key={p} className={n > ke ? 'nanti' : ''} aria-current={n === ke ? 'step' : undefined}><BatuKecil jenis={n < ke ? 'beres' : n === ke ? 'kini' : 'belum'} /><span>{p}</span></li>)}
    </ul>
  </Kabar>
);

export const Menyusun = ({ ke, tutup }: { ke: number; tutup: () => void }) => <Proses atas="Biasanya 1 sampai 2 menit" judul="Menyusun langkah" daftar={['Membaca soal', 'Menyusun tahap dan langkah', 'Menghitung tanggal']} ke={ke} tutup={tutup} />;

type IsiGagal = { atas: string; judul: string; muka: Kesibukan; teks: string; /** Tombol utamanya, selain "Coba lagi". */ ke?: 'kunci' | 'soal' | 'template' };
const GAGAL: Record<JenisGalat, IsiGagal> = {
  'key-kosong': { atas: 'Satu langkah lagi', judul: 'Belum ada API key', muka: 'sedang', teks: 'Menyusun dengan AI butuh API key Gemini milikmu. Isinya cukup sekali di Pengaturan.', ke: 'kunci' },
  'key-salah': { atas: 'Isianmu aman', judul: 'API key ditolak', muka: 'padat', teks: 'Key yang tersimpan sudah tidak berlaku. Ganti dulu, lalu kembali ke sini.', ke: 'kunci' },
  'jatah-habis': { atas: 'Coba lagi nanti', judul: 'Jatah AI habis', muka: 'libur', teks: 'Jatah Gemini-mu hari ini sudah terpakai. Kamu tetap bisa mulai sekarang dari template.', ke: 'template' },
  sibuk: { atas: 'Isianmu aman', judul: 'Gagal menyusun', muka: 'padat', teks: 'Gemini sedang ramai. Coba lagi, atau mulai dari template dan ubah langkahnya sendiri.' },
  rusak: { atas: 'Isianmu aman', judul: 'Gagal menyusun', muka: 'padat', teks: 'Jawaban Gemini tidak bisa dipakai. Coba lagi, atau mulai dari template dan ubah langkahnya sendiri.' },
  offline: { atas: 'Isianmu aman', judul: 'Tidak terhubung', muka: 'padat', teks: 'Menyusun dengan AI butuh internet. Coba lagi setelah tersambung, atau mulai dari template.' },
  ditolak: { atas: 'Isianmu aman', judul: 'Soalnya ditolak', muka: 'padat', teks: 'Gemini menolak isi soal ini. Ceritakan singkat dengan kata-katamu sendiri, atau mulai dari template.', ke: 'soal' },
  berkas: { atas: 'Isianmu aman', judul: 'Soal tidak terbaca', muka: 'padat', teks: 'Gemini tidak bisa membuka filenya. Pilih ulang, atau ceritakan soalnya singkat.', ke: 'soal' },
  sesi: { atas: 'Isianmu aman', judul: 'Sesimu berakhir', muka: 'sedang', teks: 'Keluar dari Todu lewat Pengaturan, masuk lagi, lalu coba lagi.' },
};

export function Gagal({ jenis, ulang, ubahSoal, template, tutup }: { jenis: JenisGalat; ulang?: () => void; ubahSoal: () => void; template: () => void; tutup: () => void }) {
  const g = GAGAL[jenis];
  return (
    <Kabar atas={g.atas} judul={g.judul} muka={g.muka} tutup={tutup}>
      <p role="alert">{g.teks}</p>
      <div className="aksi">
        {g.ke === 'template' ? <><button type="button" className="tombol gelap" onClick={template}>Pakai template</button><button type="button" className="tombol" onClick={tutup}>Nanti saja</button></>
          : <>{g.ke === 'kunci' ? <a className="tombol gelap" href="#/pengaturan/api-key">{jenis === 'key-kosong' ? 'Isi API key' : 'Ganti API key'}</a> : <button type="button" className="tombol gelap" onClick={g.ke === 'soal' ? ubahSoal : ulang}>{g.ke === 'soal' ? 'Ubah soal' : 'Coba lagi'}</button>}
            <button type="button" className="tombol" onClick={template}>Pakai template</button></>}
      </div>
    </Kabar>
  );
}

/* Pertanyaan */

/** anggota null berarti tidak dijawab. */
export type JawabanTanya = { progres: string; beres: string; anggota: string[] | null; bagianku: string; dikumpulkan: string[] };
export const TANPA_JAWABAN: JawabanTanya = { progres: '', beres: '', anggota: null, bagianku: '', dikumpulkan: [] };

const JUDUL_TANYA: Record<Pertanyaan, string> = { progres: 'Sudah sampai mana?', kelompok: 'Sendiri atau berkelompok?', dikumpulkan: 'Apa saja yang dikumpulkan?' };
const PROGRES: [string, Kesibukan][] = [['Belum mulai', 'libur'], ['Sebagian', 'sedang'], ['Hampir beres', 'longgar']];
const KELOMPOK = ['Sendiri', 'Berdua', 'Bertiga lebih'];
const KUMPULKAN: [string, string][] = [['Laporan', 'catatan'], ['Aplikasi', 'aplikasi'], ['Slide', 'slide'], ['Video', 'video'], ['Foto', 'foto']];

const Gelembung = ({ nama, dipilih, tekan, children }: { nama: string; dipilih: boolean; tekan: () => void; children: ReactNode }) => (
  <button type="button" className="pilih-deadline" aria-pressed={dipilih} onClick={tekan}><span className="bulatan-deadline kaca">{children}</span><span>{nama}</span></button>
);

/** Satu pertanyaan satu layar, dan semuanya boleh dilewati. */
export function Tanya({ daftar, selesai, tutup }: { daftar: Pertanyaan[]; selesai: (j: JawabanTanya) => void; tutup: () => void }) {
  const [ke, setKe] = useState(0), [j, setJ] = useState(TANPA_JAWABAN), [berapa, setBerapa] = useState<number | null>(null), [lembar, setLembar] = useState<'beres' | 'teman' | 'bagianku' | 'lain' | null>(null);
  const p = daftar[ke], akhir = ke === daftar.length - 1, tutupLembar = () => setLembar(null), isi = (x: Partial<JawabanTanya>) => { setJ({ ...j, ...x }); tutupLembar(); };
  const lain = j.dikumpulkan.filter(d => !KUMPULKAN.some(([n]) => n === d)), terjawab = p === 'progres' ? !!j.progres : p === 'kelompok' ? berapa !== null : j.dikumpulkan.length > 0;
  const lanjut = (x = j) => { if (akhir) selesai(x); else { setJ(x); setKe(ke + 1); } };
  const lewati = () => lanjut({ ...j, ...(p === 'progres' ? { progres: '', beres: '' } : p === 'kelompok' ? { anggota: null, bagianku: '' } : { dikumpulkan: [] }) });
  const kelompok = (n: number) => {
    setBerapa(n);
    // Teman yang belum ditulis namanya tetap mendapat langkah.
    setJ({ ...j, anggota: n === 0 ? [] : j.anggota?.length ? j.anggota : n === 1 ? ['Teman'] : ['Teman 1', 'Teman 2'], ...(n === 0 && { bagianku: '' }) });
  };
  const bernama = j.anggota?.some(a => !/^Teman(?: \d)?$/.test(a));

  return (
    <main className="ubah-tugas buat-projek tanya-ai">
      <section className="dulu lanjutan">
        <header className="kepala-isi kepala-panduan">
          <button type="button" className="tombol-ikon kaca" aria-label="Batal" onClick={tutup}><Ikon nama="tutup" /></button>
          <span className="jalur-kecil hanya-hp" aria-hidden="true">{daftar.map((d, n) => <BatuKecil key={d} jenis={n < ke ? 'beres' : n === ke ? 'kini' : 'belum'} />)}</span>
          <button type="button" className="chip-lewati kaca hanya-hp" onClick={lewati}>Lewati</button>
          <p className="atas-judul">{daftar.length > 1 ? `Pertanyaan ${ke + 1} dari ${daftar.length}` : 'Satu pertanyaan'}</p>
        </header>
        <Judul>{JUDUL_TANYA[p]}</Judul>
      </section>
      {p === 'dikumpulkan' ? (
        <div className="enam-hari" key={p} role="group" aria-label={JUDUL_TANYA[p]}>
          {KUMPULKAN.map(([nama, ikon]) => { const ada = j.dikumpulkan.includes(nama); return <Gelembung key={nama} nama={nama} dipilih={ada} tekan={() => isi({ dikumpulkan: ada ? j.dikumpulkan.filter(d => d !== nama) : [...j.dikumpulkan, nama] })}><Ikon nama={ikon} ukuran={46} /></Gelembung>; })}
          <Gelembung nama={lain.join(', ') || 'Lainnya'} dipilih={lain.length > 0} tekan={() => setLembar('lain')}><Ikon nama={lain.length ? 'ubah' : 'tambah'} ukuran={46} /></Gelembung>
        </div>
      ) : (
        <div className="deadline" key={p} role="group" aria-label={JUDUL_TANYA[p]}>
          {p === 'progres' ? PROGRES.map(([nama, muka]) => <Gelembung key={nama} nama={nama} dipilih={j.progres === nama} tekan={() => isi({ progres: nama })}><Batu jenis={muka} /></Gelembung>)
            : KELOMPOK.map((nama, n) => <Gelembung key={nama} nama={nama} dipilih={berapa === n} tekan={() => kelompok(n)}><TumpukanBatu ukuran={(n + 1) as 1 | 2 | 3} /></Gelembung>)}
        </div>
      )}
      {p === 'progres' && j.progres && j.progres !== PROGRES[0][0] && (
        <div className="kartu putih kartu-isian" data-todu-isi="Di atas putih"><BarisPilih ikon="centang" warna="hijau" judul="Yang sudah beres" isi={j.beres || <span className="belum">Tulis singkat</span>} tekan={() => setLembar('beres')} /></div>
      )}
      {p === 'kelompok' && !!berapa && (
        <div className="kartu putih kartu-isian" data-todu-isi="Di atas putih">
          <BarisPilih ikon="orang" warna="kuning" judul="Teman sekelompok" isi={bernama ? j.anggota!.join(', ') : <span className="belum">Tulis namanya</span>} tekan={() => setLembar('teman')} />
          <BarisPilih ikon="centang" warna="hijau" judul="Bagianmu" isi={j.bagianku || <span className="belum">Tulis bagianmu</span>} tekan={() => setLembar('bagianku')} />
        </div>
      )}
      <div className="aksi-layar">
        <button type="button" className="tombol-putih" disabled={!terjawab} onClick={() => lanjut()}>{akhir ? 'Susun langkahnya' : 'Lanjut'}</button>
        <button type="button" className="tombol-kaca kaca hanya-laptop" onClick={lewati}>Lewati</button>
      </div>

      {lembar === 'beres' && <LembarTeks judul="Yang sudah beres" keterangan="Langkah yang sudah beres tidak ditulis lagi." label="Yang sudah beres" nilai={j.beres} maks={300} simpan={beres => isi({ beres })} tutup={tutupLembar} />}
      {lembar === 'teman' && <LembarTeks judul="Teman sekelompok" keterangan="Pisahkan dengan koma. Ke Gemini dikirim sebagai Teman 1, bukan namanya." label="Teman sekelompok" nilai={bernama ? j.anggota!.join(', ') : ''} maks={200} simpan={v => { const anggota = bacaAnggota(v); isi(anggota.length ? { anggota } : {}); }} tutup={tutupLembar} />}
      {lembar === 'bagianku' && <LembarTeks judul="Bagianmu" keterangan="Langkah untuk bagian ini jadi milikmu, sisanya milik temanmu." label="Bagianmu" nilai={j.bagianku} maks={300} simpan={bagianku => isi({ bagianku })} tutup={tutupLembar} />}
      {lembar === 'lain' && <LembarTeks judul="Yang lain" keterangan="Misalnya poster, atau rekaman presentasi. Pisahkan dengan koma." label="Yang lain" nilai={lain.join(', ')} maks={120} simpan={v => isi({ dikumpulkan: [...j.dikumpulkan.filter(d => !lain.includes(d)), ...v.split(',').map(x => x.trim()).filter(Boolean)] })} tutup={tutupLembar} />}
    </main>
  );
}

/* Template */

export function LembarTemplate({ anggota: awal, pakai, tutup }: { anggota: string[]; pakai: (jenis: JenisTemplate, anggota: string[]) => void; tutup: () => void }) {
  const [teman, setTeman] = useState(awal.join(', '));
  return (
    <Lembar judul="Pakai template" keterangan="Pilih yang paling mirip. Langkahnya bisa diubah setelah ini." tutup={tutup} tanpaFokus>
      <IsianKotak label="Teman sekelompok" ikon="orang" nilai={teman} ubah={setTeman} maks={200} petunjuk="Kosongkan kalau sendiri" />
      <div className="pilihan-lembar">
        {(['aplikasi', 'makalah', 'survei', 'umum'] as const).map((j, n) => <BarisPilih key={j} terbalik ikon={TEMPLATE[j].ikon} warna={(['biru', 'kuning', 'hijau', 'oranye'] as const)[n]} isi={TEMPLATE[j].nama} judul={`${TEMPLATE[j].langkah.length} langkah`} tekan={() => pakai(j, bacaAnggota(teman))} />)}
      </div>
    </Lembar>
  );
}

/* Pecah lagi */

const GAGAL_PECAH: Partial<Record<JenisGalat, string>> = {
  'key-kosong': 'Memecah langkah butuh API key Gemini. Isinya cukup sekali di Pengaturan.', 'key-salah': 'API key yang tersimpan sudah tidak berlaku. Ganti dulu di Pengaturan.',
  'jatah-habis': 'Jatah Gemini-mu hari ini sudah terpakai. Coba lagi besok.', offline: 'Memecah langkah butuh internet. Coba lagi setelah tersambung.',
};

type PropsPecah = { data: DataProjek; projek: Projek; langkah: Langkah; adaKunci: boolean; hariIni: Tanggal; adaDeadline: Set<Tanggal>; simpan: (l: (IsianLangkah & { tanggal: Tanggal })[]) => void; tutup: () => void };

/** Satu langkah dibagi Gemini jadi beberapa langkah kecil. Hasilnya bisa diubah dulu sebelum dipakai. */
export function LembarPecah({ data, projek, langkah, adaKunci, hariIni, adaDeadline, simpan, tutup }: PropsPecah) {
  const [hasil, setHasil] = useState<IsianLangkah[] | null>(null), [galat, setGalat] = useState<JenisGalat | null>(adaKunci ? null : 'key-kosong'), [ubah, setUbah] = useState<number | null>(null), mulai = useRef(false);
  const susun = async () => {
    setHasil(null);
    setGalat(null);
    const s = samarkan(projek.anggota ?? []), lain = data.langkah.filter(l => l.projekId === projek.id && l.id !== langkah.id).sort((a, b) => a.urutan - b.urutan).map(l => s.tutup(l.nama));
    try {
      const isi = await pecahLagi({ projek: s.tutup(projek.nama), tahap: langkah.tahap, langkah: s.tutup(langkah.nama), ukuran: KE_UKURAN[langkah.ukuran], lain });
      setHasil(isi.map(l => ({ nama: s.buka(l.nama), ukuran: KE_POIN[l.ukuran], anggota: langkah.anggota, tanggal: null })));
    } catch (e) { setGalat(e instanceof GalatAi ? e.jenis : 'rusak'); }
  };
  useEffect(() => {
    // Satu kali saja, karena tiap permintaan memakai jatah.
    if (mulai.current || !adaKunci) return;
    mulai.current = true;
    susun();
  });
  const tanggal = hasil ? tanggalPecahan(data, langkah, hasil, projek.deadline, hariIni) : [];

  if (hasil && ubah !== null) return <LembarLangkah key="ubah" judul="Ubah langkah" keterangan={`Pecahan dari ${langkah.nama}.`} tombol="Simpan" awal={hasil[ubah]} anggota={projek.anggota ?? []} hariIni={hariIni} deadline={projek.deadline} adaDeadline={adaDeadline} hitung={() => tanggal[ubah]} tutup={() => setUbah(null)}
    simpan={isi => { setHasil(hasil.with(ubah, isi)); setUbah(null); }} hapus={hasil.length > 2 ? () => { setHasil(hasil.toSpliced(ubah, 1)); setUbah(null); } : undefined} />;
  return (
    <Lembar key="pecah" judul={langkah.nama} tutup={tutup} keterangan={galat ? GAGAL_PECAH[galat] ?? 'Gemini sedang ramai. Coba lagi sebentar.' : hasil ? `Dipecah jadi ${hasil.length} langkah. Belum disimpan.` : 'Gemini sedang membaginya, tunggu sebentar.'}>
      {!galat && !hasil && <div className="memecah" aria-hidden="true"><Batu jenis="sedang" /></div>}
      {hasil && (
        <ul className="daftar-pecah">
          {hasil.map((l, n) => <li key={n}><button type="button" className="baris-draf" onClick={() => setUbah(n)}><TumpukanBatu ukuran={l.ukuran} /><span className="nama"><span>{l.nama}</span><small>{ketLangkah({ ...l, tanggal: tanggal[n] }, hariIni)}</small></span><Ikon nama="ubah" ukuran={22} /></button></li>)}
        </ul>
      )}
      <div className="aksi">
        {galat ? <>{galat.startsWith('key') ? <a className="tombol gelap" href="#/pengaturan/api-key">{galat === 'key-kosong' ? 'Isi API key' : 'Ganti API key'}</a> : <button type="button" className="tombol gelap" onClick={susun}>Coba lagi</button>}<button type="button" className="tombol" onClick={tutup}>Batal</button></>
          : hasil ? <><button type="button" className="tombol gelap" onClick={() => simpan(hasil.map((l, n) => ({ ...l, tanggal: tanggal[n] })))}>Pakai {hasil.length} langkah</button><button type="button" className="tombol" onClick={susun}>Susun ulang</button></>
          : <button type="button" className="tombol" onClick={tutup}>Batal</button>}
      </div>
    </Lembar>
  );
}
