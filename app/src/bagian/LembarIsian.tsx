import { useEffect, useRef, useState, type ReactNode } from 'react';
import { jamDari, lama, menitDari } from '../aturan/kelas';
import { HARI, type Jam } from '../aturan/waktu';
import { Pemilih } from './Kendali';
import { Ikon } from './Gambar';
import { Lembar } from './Lembar';

const dua = (n: number) => String(n).padStart(2, '0');
const JAM = Array.from({ length: 24 }, (_, n) => dua(n));
const MENIT = Array.from({ length: 12 }, (_, n) => dua(n * 5));
const TINGGI = 40;

/** Satu kolom roda. Bisa digeser, ditekan, atau diubah dengan panah atas dan bawah. */
function Roda({ nama, pilihan, nilai, ubah }: { nama: string; pilihan: string[]; nilai: string; ubah: (v: string) => void }) {
  const ref = useRef<HTMLDivElement>(null), n = pilihan.indexOf(nilai);
  useEffect(() => {
    // Ditunda satu bingkai, karena roda baru bisa digulir setelah lembarnya terbuka.
    const tunda = requestAnimationFrame(() => { const el = ref.current; if (el && Math.round(el.scrollTop / TINGGI) !== n) el.scrollTop = n * TINGGI; });
    return () => cancelAnimationFrame(tunda);
  }, [n]);
  const ke = (i: number) => { if (pilihan[i] !== undefined) ubah(pilihan[i]); };
  return (
    <div ref={ref} className="roda" role="spinbutton" tabIndex={0} aria-label={nama} aria-valuenow={Number(nilai)} aria-valuetext={nilai}
      onScroll={e => { const i = Math.round(e.currentTarget.scrollTop / TINGGI); if (i !== n) ke(i); }}
      onKeyDown={e => { const geser = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (geser) { e.preventDefault(); ke(n + geser); } }}>
      {pilihan.map((p, i) => <span key={p} className={i === n ? 'terpilih' : ''} onClick={() => ref.current!.scrollTo({ top: i * TINGGI, behavior: 'smooth' })}>{p}</span>)}
    </div>
  );
}

function RodaJam({ nilai, ubah }: { nilai: Jam; ubah: (j: Jam) => void }) {
  const [j, m] = nilai.split('.');
  // Jam dari web kampus bisa saja bukan kelipatan 5.
  const menit = MENIT.includes(m) ? MENIT : [...MENIT, m].sort();
  return <div className="roda-jam"><Roda nama="Jam" pilihan={JAM} nilai={j} ubah={v => ubah(`${v}.${m}`)} /><b>.</b><Roda nama="Menit" pilihan={menit} nilai={m} ubah={v => ubah(`${j}.${v}`)} /></div>;
}

const Tombol = ({ bisa = true, simpan, tutup }: { bisa?: boolean; simpan: () => void; tutup: () => void }) => (
  <div className="aksi">
    <button type="button" className="tombol gelap" disabled={!bisa} onClick={simpan}>Simpan</button>
    <button type="button" className="tombol" onClick={tutup}>Batal</button>
  </div>
);

/** Mulai dan selesai di satu lembar. Kalau mulainya digeser, lamanya tetap. */
export function LembarJam({ judul, awalan, mulai: m0, selesai: s0, simpan, tutup }: { judul: string; awalan?: string; mulai: Jam | null; selesai: Jam | null; simpan: (mulai: Jam, selesai: Jam) => void; tutup: () => void }) {
  const [sisi, setSisi] = useState<'mulai' | 'selesai'>('mulai');
  const [mulai, setMulai] = useState(m0 ?? '07.30');
  const [selesai, setSelesai] = useState(s0 ?? jamDari(Math.min(menitDari(m0 ?? '07.30') + 105, 1435)));
  const panjang = menitDari(selesai) - menitDari(mulai);
  const ubah = (j: Jam) => {
    if (sisi === 'selesai') return setSelesai(j);
    setMulai(j);
    if (panjang > 0) setSelesai(jamDari(Math.min(menitDari(j) + panjang, 1435)));
  };
  return (
    <Lembar judul={judul} keterangan={`${awalan ? `${awalan}. ` : ''}${panjang > 0 ? `Lamanya ${lama(panjang)}.` : 'Jam selesai harus setelah jam mulai.'}`} tutup={tutup}>
      <Pemilih nama="Mulai atau selesai" pilihan={[['mulai', `Mulai ${mulai}`], ['selesai', `Selesai ${selesai}`]]} nilai={sisi} pilih={setSisi} />
      <RodaJam key={sisi} nilai={sisi === 'mulai' ? mulai : selesai} ubah={ubah} />
      <Tombol bisa={panjang > 0} simpan={() => simpan(mulai, selesai)} tutup={tutup} />
    </Lembar>
  );
}

export function LembarSatuJam({ judul, keterangan, nilai: awal, cepat = [], simpan, tutup }: { judul: string; keterangan: string; nilai: Jam; /** Jam yang paling sering dipakai. */ cepat?: [string, Jam][]; simpan: (j: Jam) => void; tutup: () => void }) {
  const [nilai, setNilai] = useState(awal);
  return (
    <Lembar judul={judul} keterangan={keterangan} tutup={tutup}>
      {cepat.length > 0 && <div className="saran">{cepat.map(([nama, jam]) => <button key={nama} type="button" className={jam === nilai ? 'tombol gelap' : 'tombol'} aria-pressed={jam === nilai} onClick={() => setNilai(jam)}>{nama}, {jam}</button>)}</div>}
      <RodaJam nilai={nilai} ubah={setNilai} />
      <Tombol simpan={() => simpan(nilai)} tutup={tutup} />
    </Lembar>
  );
}

export function LembarTeks({ judul, keterangan, label, nilai: awal, saran = [], maks, boleh = () => '', bawah, simpan, tutup }: { bawah?: ReactNode; judul: string; keterangan: string; label: string; nilai: string; saran?: string[]; maks: number; /** Alasan kenapa isinya belum boleh disimpan. */ boleh?: (v: string) => string; simpan: (v: string) => void; tutup: () => void }) {
  const [nilai, setNilai] = useState(awal), rapi = nilai.trim(), alasan = boleh(rapi);
  return (
    <Lembar judul={judul} keterangan={alasan || keterangan} tutup={tutup}>
      <form onSubmit={e => { e.preventDefault(); if (!alasan) simpan(rapi); }}>
        <div className="isian-teks">
          <input value={nilai} onChange={e => setNilai(e.target.value)} aria-label={label} maxLength={maks} autoComplete="off" />
          {nilai && <button type="button" aria-label="Kosongkan" onClick={() => setNilai('')}><Ikon nama="tutup" ukuran={20} /></button>}
        </div>
        {saran.length > 0 && <div className="saran">{saran.map(s => <button key={s} type="button" className="tombol" onClick={() => setNilai(s)}>{s}</button>)}</div>}
        {bawah}
        <Tombol bisa={!alasan} simpan={() => simpan(rapi)} tutup={tutup} />
      </form>
    </Lembar>
  );
}

export function LembarCatatan({ nilai: awal, simpan, tutup }: { nilai: string; simpan: (v: string) => void; tutup: () => void }) {
  const [nilai, setNilai] = useState(awal);
  return (
    <Lembar judul="Catatan" tutup={tutup}>
      <textarea className="isian-catatan" value={nilai} onChange={e => setNilai(e.target.value)} aria-label="Catatan" placeholder="Tulis yang perlu diingat" maxLength={4000} />
      <Tombol simpan={() => simpan(nilai.trim())} tutup={tutup} />
    </Lembar>
  );
}

/** Menekan satu matkul langsung memakainya. */
export const LembarMatkul = ({ keterangan, matkul, nilai, simpan, tutup }: { keterangan: string; matkul: { id: string; singkatan: string }[]; nilai: string | null; simpan: (id: string | null) => void; tutup: () => void }) => (
  <Lembar judul="Pilih matkul" keterangan={matkul.length ? keterangan : 'Belum ada matkul. Tempel jadwal kuliahmu dulu.'} tutup={tutup}>
    <div className="pilih-matkul">
      {matkul.map(m => <button key={m.id} type="button" className={m.id === nilai ? 'tombol gelap' : 'tombol'} aria-pressed={m.id === nilai} onClick={() => simpan(m.id)}>{m.singkatan}</button>)}
      <button type="button" className="tombol tanpa-matkul" onClick={() => simpan(null)}>Tanpa matkul</button>
    </div>
  </Lembar>
);

export const LembarHari = ({ judul, nilai, simpan, tutup }: { judul: string; nilai: number | null; simpan: (hari: number) => void; tutup: () => void }) => (
  <Lembar judul={judul} keterangan="Tekan satu untuk memilih." tutup={tutup}>
    <div className="saran">{[1, 2, 3, 4, 5, 6].map(h => <button key={h} type="button" className={h === nilai ? 'tombol gelap' : 'tombol'} aria-pressed={h === nilai} onClick={() => simpan(h)}>{HARI[h]}</button>)}</div>
  </Lembar>
);
