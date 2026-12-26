import { useState, type ReactNode } from 'react';
import { bacaAnggota, jarakHari, type KeadaanProjek, type Ukuran } from '../aturan/projek';
import { keDate, tanggalPendek, type Tanggal } from '../aturan/waktu';
import type { Langkah, Projek } from '../data/db';
import type { IsiProjek } from '../data/projek';
import { BatuMini, Ikon, Tanda, TumpukanBatu } from './Gambar';
import { GantiDeadline } from './GantiDeadline';
import { BarisPilih, IsianKotak } from './Kendali';
import { Lembar } from './Lembar';

export const NAMA_UKURAN: Record<Ukuran, [string, string]> = { 1: ['Kecil', 'Sampai 1 jam'], 2: ['Sedang', '1-2 jam'], 3: ['Besar', '2-3 jam'] };

type PropsCincin = { besar: string; kecil: string; label: string; /** Panjang cincin berwarna, 0 sampai 100. */ isi?: number; warna?: 'hijau' | 'oranye' | 'putih'; dipilih?: boolean; tekan?: () => void };

/** Gelembung dengan cincin progres di tepinya. */
export function Cincin({ besar, kecil, label, isi = 0, warna = 'hijau', dipilih, tekan }: PropsCincin) {
  const dalam = (
    <>
      <span className="bulatan-deadline kaca">
        <svg className={`cincin cincin-${warna}`} viewBox="0 0 113 113" fill="none" aria-hidden="true">
          <circle cx="56.5" cy="56.5" r="49" pathLength="100" />
          {isi > 0 && <circle className="terisi-cincin" cx="56.5" cy="56.5" r="49" pathLength="100" strokeDasharray={`${Math.min(isi, 100)} 100`} />}
        </svg>
        <strong>{besar}</strong><small>{kecil}</small>
      </span>
      <span className="label-cincin">{label}</span>
    </>
  );
  return tekan ? <button type="button" className="pilih-deadline" aria-pressed={dipilih} onClick={tekan}>{dalam}</button> : <div className="pilih-deadline">{dalam}</div>;
}

export const StatusProjek = ({ keadaan, children }: { keadaan: KeadaanProjek; children: ReactNode }) => (
  <p className="asal status-projek">
    <Tanda jenis={keadaan.bermasalah ? 'telat' : 'selesai'} ikon={!keadaan.langkah.length ? 'salah' : undefined}>{keadaan.status}</Tanda>
    <span>{children}</span>
  </p>
);

/** Hijau sudah selesai, oranye telat, berwajah sedang dikerjakan, cekungan kosong belum. */
export const BatuKecil = ({ jenis }: { jenis: 'beres' | 'telat' | 'kini' | 'belum' }) => (
  <span className={`batu-kecil batu-${jenis}`}><BatuMini jenis={jenis === 'belum' ? 'kosong' : jenis} /></span>
);

/** Satu batu untuk satu langkah. Lebih dari 10 langkah dibagi jadi beberapa baris. */
export function JalurBatu({ keadaan: k }: { keadaan: KeadaanProjek }) {
  const n = k.langkah.length, baris = Math.ceil(n / 10), telat = new Set(k.telat);
  const jenis = (l: Langkah) => (l.selesaiPada ? 'beres' : telat.has(l) ? 'telat' : l === k.berikutnya ? 'kini' : 'belum');
  return (
    <div className="kemajuan">
      {n > 0 && (
        <div className="jalur-batu" style={{ gridTemplateColumns: `repeat(${Math.ceil(n / baris)}, 32px)` }} role="img" aria-label={`${k.langkah.filter(l => l.selesaiPada).length} dari ${n} langkah selesai`}>
          {k.langkah.map(l => (
            <BatuKecil key={l.id} jenis={jenis(l)} />
          ))}
        </div>
      )}
      <p><span>{k.persen}% selesai</span><span>Waktu berjalan {k.waktu}%</span></p>
    </div>
  );
}

/** Pil untuk berpindah tahap. Isinya jumlah langkah, atau "0/2" kalau sudah berjalan. */
export const PilTahap = ({ tahap, aktif, pilih, isi }: { tahap: string[]; aktif: string; pilih: (t: string) => void; isi: (t: string) => string }) => (
  <div className="pil-kelompok" role="group" aria-label="Tahap">
    {tahap.map(t => (
      <button key={t} type="button" className="pil kaca" aria-pressed={t === aktif} ref={t === aktif ? el => { el?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } : undefined} onClick={() => pilih(t)}>
        {t}<span className="lencana">{isi(t)}</span>
      </button>
    ))}
  </div>
);

/** Tombol lebar di kiri bawah laptop, di tempat yang sama dengan input cepat. */
export function PilAksi({ judul, isi, ke, tekan }: { judul: string; isi: string; ke?: string; tekan?: () => void }) {
  const dalam = <><span className="isi-baris"><strong>{judul}</strong><small>{isi}</small></span><span className="bulat-tambah"><Ikon nama="tambah" ukuran={26} /></span></>;
  return <div className="tulis hanya-laptop">{ke ? <a className="input-cepat pil-aksi kaca" href={ke}>{dalam}</a> : <button type="button" className="input-cepat pil-aksi kaca" onClick={tekan}>{dalam}</button>}</div>;
}

export type IsianLangkah = { nama: string; ukuran: Ukuran; anggota: string | null; /** null berarti dihitung Todu. */ tanggal: Tanggal | null };

type PropsLangkah = {
  judul: string; keterangan: string; tombol: string; awal: IsianLangkah; anggota: string[]; hariIni: Tanggal; deadline: Tanggal; adaDeadline: Set<Tanggal>;
  /** Tanggal yang akan dipakai kalau pengguna tidak memilihnya sendiri. */
  hitung: (isi: IsianLangkah) => Tanggal; simpan: (isi: IsianLangkah) => void; hapus?: () => void; tutup: () => void;
};

export function LembarLangkah({ judul, keterangan, tombol, awal, anggota, hariIni, deadline, adaDeadline, hitung, simpan, hapus, tutup }: PropsLangkah) {
  const [isi, setIsi] = useState(awal), [pilihTanggal, setPilihTanggal] = useState(false), nama = isi.nama.trim();
  const tanggal = isi.tanggal ?? hitung(isi);
  if (pilihTanggal) return <GantiDeadline key="tanggal" judul="Tanggal langkah" keterangan={`Paling lambat deadline projek, ${tanggalPendek(keDate(deadline))}.`} awal={tanggal} sampai={deadline} hariIni={hariIni} adaDeadline={adaDeadline} pakai={t => { setIsi({ ...isi, tanggal: t }); setPilihTanggal(false); }} tutup={() => setPilihTanggal(false)} />;
  return (
    <Lembar key="isi" judul={judul} keterangan={keterangan} tutup={tutup} tanpaFokus={!!awal.nama}>
      {hapus && <button type="button" className="hapus-lembar" aria-label="Hapus langkah" onClick={hapus}><Ikon nama="hapus" /></button>}
      <form onSubmit={e => { e.preventDefault(); if (nama) simpan({ ...isi, nama }); }}>
        <IsianKotak label="Nama langkah" ikon="ubah" nilai={isi.nama} ubah={v => setIsi({ ...isi, nama: v })} maks={120} petunjuk="Diawali kata kerja" />
        <div className="pilih-kesibukan pilih-ukuran" role="radiogroup" aria-label="Ukuran">
          {([1, 2, 3] as Ukuran[]).map(u => (
            <button key={u} type="button" role="radio" aria-checked={u === isi.ukuran} onClick={() => setIsi({ ...isi, ukuran: u })}>
              <span className="lingkaran"><TumpukanBatu ukuran={u} /></span><strong>{NAMA_UKURAN[u][0]}</strong><small>{NAMA_UKURAN[u][1]}</small>
            </button>
          ))}
        </div>
        <div className="isian-lembar"><BarisPilih ikon="kalender" warna="oranye" judul="Tanggal" isi={`${tanggalPendek(keDate(tanggal))}${isi.tanggal ? '' : ', dihitung Todu'}`} tekan={() => setPilihTanggal(true)} /></div>
        {anggota.length > 0 && (
          <div className="dikerjakan" role="radiogroup" aria-label="Dikerjakan">
            <strong>Dikerjakan</strong>
            <div>{[null, ...anggota].map(a => <button key={a ?? ''} type="button" role="radio" aria-checked={a === isi.anggota} className={a === isi.anggota ? 'tombol gelap' : 'tombol'} onClick={() => setIsi({ ...isi, anggota: a })}>{a ?? 'Kamu'}</button>)}</div>
          </div>
        )}
        <div className="aksi"><button type="submit" className="tombol gelap" disabled={!nama}>{tombol}</button><button type="button" className="tombol" onClick={tutup}>Batal</button></div>
      </form>
    </Lembar>
  );
}

export function LembarUbahProjek({ projek, keadaan, hariIni, adaDeadline, simpan, tutup }: { projek: Projek; keadaan: KeadaanProjek; hariIni: Tanggal; adaDeadline: Set<Tanggal>; simpan: (isi: IsiProjek) => void; tutup: () => void }) {
  const [nama, setNama] = useState(projek.nama), [deadline, setDeadline] = useState(projek.deadline), [teman, setTeman] = useState((projek.anggota ?? []).join(', ')), [pilih, setPilih] = useState(false);
  const anggota = bacaAnggota(teman), keluar = keadaan.langkah.filter(l => !l.selesaiPada && l.anggota && !anggota.includes(l.anggota)).length, ganti = (projek.anggota ?? []).length === anggota.length;
  if (pilih) return <GantiDeadline key="deadline" judul="Deadline projek" keterangan="Tanggal langkahnya dihitung ulang." awal={deadline} hariIni={hariIni} adaDeadline={adaDeadline} pakai={t => { setDeadline(t); setPilih(false); }} tutup={() => setPilih(false)} />;
  return (
    <Lembar key="isi" judul="Ubah projek" keterangan={keluar && !ganti ? `${keluar} langkah jadi milikmu, dan tanggalnya dihitung ulang.` : `${keadaan.langkah.length} langkah, ${keadaan.poin} poin.`} tutup={tutup} tanpaFokus>
      <form onSubmit={e => { e.preventDefault(); if (nama.trim()) simpan({ nama: nama.trim(), deadline, anggota }); }}>
        <IsianKotak label="Nama projek" ikon="ubah" nilai={nama} ubah={setNama} maks={100} />
        <div className="isian-lembar"><BarisPilih ikon="kalender" warna="oranye" judul="Deadline" isi={`${tanggalPendek(keDate(deadline))}, ${jarakHari(deadline, hariIni)}`} tekan={() => setPilih(true)} /></div>
        <IsianKotak label="Anggota" ikon="orang" nilai={teman} ubah={setTeman} maks={200} petunjuk="Kosongkan kalau sendiri" />
        <div className="aksi"><button type="submit" className="tombol gelap" disabled={!nama.trim()}>Simpan</button><button type="button" className="tombol" onClick={tutup}>Batal</button></div>
      </form>
    </Lembar>
  );
}
