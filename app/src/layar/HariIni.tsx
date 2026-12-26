import { Fragment, useEffect, useRef, useState } from 'react';
import type { GelembungKelas as Kelas } from '../aturan/kelas';
import { alamatTugas, KELOMPOK, perluDitanya, sisaWaktu, type IsiHariIni, type Item, type Kelompok } from '../aturan/tugas';
import { HARI } from '../aturan/waktu';
import { Centang, Ikon, Karakter, Tanda, TandaiBesar } from '../bagian/Gambar';
import { tutupBaris } from '../bagian/gerak';
import { Judul } from '../bagian/Judul';

const NAMA: Record<Kelompok, string> = { telat: 'Telat', hariIni: 'Hari ini', tujuhHari: '7 hari', nanti: 'Nanti', tanpa: 'Tanpa deadline' };

export type Aksi = {
  /** saatBatal dipanggil kalau pengguna menekan Batalkan, supaya gerak menutupnya ikut dihentikan. */
  selesaikan: (i: Item, saatBatal: () => void) => void;
  batalkan: (i: Item) => void;
  kerjakan: (i: Item) => void;
  gantiDeadline: (i: Item) => void;
  hapus: (i: Item) => void;
  bukaKelas: (jadwalId: string) => void;
};
type Props = { /** Alamat langkah panduan berikutnya, kalau panduannya belum selesai. */ panduan: string | null; isi: IsiHariIni; kelas: Kelas[]; sekarang: Date; pilihan: Kelompok | null; pilih: (k: Kelompok) => void; aksi: Aksi };

/** Tugas yang baru dicentang. Datanya sudah tersimpan, barisnya tinggal menunggu geraknya selesai. */
type Pergi = { item: Item; kelompok: Kelompok; urutan: number };
/** Lama tugas utama terlihat selesai sebelum diganti tugas berikutnya. */
const RAMPUNG = 460;

export function HariIni({ panduan, isi, kelas, sekarang, pilihan, pilih, aksi }: Props) {
  const { kelompok, selesai } = isi, [pergi, setPergi] = useState<Pergi[]>([]), [rampung, setRampung] = useState<Item | null>(null), dulu = rampung ?? isi.dulu;
  const isiKelompok = (k: Kelompok) => {
    const item = kelompok[k].filter(i => i.id !== rampung?.id && !pergi.some(p => p.item.id === i.id));
    for (const p of pergi) if (p.kelompok === k) item.splice(p.urutan, 0, p.item);
    return item;
  };
  const berisi = (k: Kelompok) => kelompok[k].length > 0 || pergi.some(p => p.kelompok === k);
  const ada = KELOMPOK.filter(k => k === 'hariIni' || berisi(k));
  const aktif = pilihan && ada.includes(pilihan) ? pilihan : KELOMPOK.find(berisi) ?? 'hariIni';
  const rampungkan = (i: Item) => { if (rampung) return; setRampung(i); const buka = () => setRampung(null); setTimeout(buka, RAMPUNG); aksi.selesaikan(i, buka); };
  const menutup = (id: string) => setPergi(p => p.filter(x => x.item.id !== id));
  const daftar: AksiDaftar = {
    ...aksi, pergi: new Set(pergi.map(p => p.item.id)),
    selesaikan: (i, urutan) => { if (pergi.some(p => p.item.id === i.id)) return; setPergi(p => [...p, { item: i, kelompok: aktif, urutan }]); aksi.selesaikan(i, () => menutup(i.id)); },
    menutup,
  };

  return (
    <main className={`hari-ini ${kelas.length ? 'ada-kelas' : ''}`}>
      <section className={rampung ? 'dulu rampung' : 'dulu'}>
        {dulu ? <Fragment key={dulu.id}><KerjakanDulu item={dulu} sekarang={sekarang} selesaikan={rampungkan} /></Fragment> : (
          <>
            <p className="atas-judul">{isi.kosong ? 'Halo' : selesai.length ? `${HARI[sekarang.getDay()]} ini beres` : `${HARI[sekarang.getDay()]} ini`}</p>
            <Judul>{isi.kosong ? 'Belum ada tugas' : selesai.length ? 'Semua selesai' : 'Tidak ada deadline'}</Judul>
          </>
        )}
      </section>
      {!dulu && <Karakter jenis={isi.kosong ? 'libur' : 'longgar'} />}
      {kelas.length > 0 && <GelembungKelas kelas={kelas} buka={aksi.bukaKelas} />}
      <section className="tugas" aria-label="Daftar tugas">
        {isi.kosong ? (
          <div className="kartu kaca kosong">
            <p>{panduan ? 'Ikuti panduan singkat untuk mengisi semester, jadwal, dan kesibukanmu, atau tulis tugas pertamamu ' : 'Tulis tugas pertamamu '}<span className="hanya-hp">lewat tombol tambah</span><span className="hanya-laptop">di kiri bawah</span>.{!panduan && kelas.length === 0 && ' Tempel juga jadwal kuliah supaya kelasmu muncul di sini.'}</p>
            {(panduan || kelas.length === 0) && <a className="tombol-putih" href={panduan ?? '#/kuliah'}>{panduan ? 'Mulai panduan' : 'Tempel jadwal'}</a>}
          </div>
        ) : (
          <>
            <div className="pil-kelompok">
              {ada.map(k => (
                <button key={k} type="button" className="pil kaca" aria-pressed={k === aktif}
                  onClick={e => { pilih(k); e.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }); }}>
                  {NAMA[k]}<span className="lencana">{kelompok[k].length}</span>
                </button>
              ))}
            </div>
            <Daftar key={aktif} item={isiKelompok(aktif)} selesai={aktif === 'hariIni' ? selesai.filter(i => i.id !== rampung?.id && !daftar.pergi.has(i.id)) : []} sekarang={sekarang} aksi={daftar} />
          </>
        )}
      </section>
    </main>
  );
}

type AksiDaftar = Omit<Aksi, 'selesaikan'> & { selesaikan: (i: Item, urutan: number) => void; /** Id tugas yang barisnya sedang menutup. */ pergi: Set<string>; menutup: (id: string) => void };

function KerjakanDulu({ item, sekarang, selesaikan }: { item: Item; sekarang: Date; selesaikan: (i: Item) => void }) {
  const { utama } = sisaWaktu(item, sekarang);
  return (
    <>
      <p className="atas-judul">Kerjakan dulu</p>
      <div className="baris-judul">
        <Judul ke={alamatTugas(item)}>{item.nama}</Judul>
        <button type="button" className="tandai" aria-label={`Tandai ${item.nama} selesai`} onClick={() => selesaikan(item)}>
          <TandaiBesar />
        </button>
      </div>
      <p className="asal">
        <Tanda jenis={utama.startsWith('Telat') ? 'telat' : 'hari-ini'}>{utama}</Tanda>
        <span>{item.asal}</span>
      </p>
    </>
  );
}

const GelembungKelas = ({ kelas, buka }: { kelas: Kelas[]; buka: (jadwalId: string) => void }) => (
  <section className="kelas" aria-label="Kelas hari ini">
    <ul>
      {kelas.map(k => (
        <li key={k.id} className={`gelembung kaca ${k.lewat ? 'lewat' : ''}`}>
          {k.lewat ? <Tanda jenis="selesai">Selesai</Tanda> : k.pretest && <Tanda jenis="pre-test">Pre-test</Tanda>}
          <button type="button" onClick={() => buka(k.id)}>
            <strong>{k.mulai}</strong>
            <span>{k.matkul}</span>
            <small>{k.ruang}</small>
          </button>
        </li>
      ))}
    </ul>
  </section>
);

function Daftar({ item, selesai, sekarang, aksi }: { item: Item[]; selesai: Item[]; sekarang: Date; aksi: AksiDaftar }) {
  const tanya = item.find(i => perluDitanya(i, sekarang)), sisanya = item.filter(i => i !== tanya);
  return (
    <>
      {tanya && (
        <div className="kartu tanya" data-todu-isi="Di atas putih">
          <div>
            <h2>{tanya.nama}</h2>
            <Tanda jenis="telat">{sisaWaktu(tanya, sekarang).utama}</Tanda>
            <p>{tanya.asal}. Masih mau dikerjakan?</p>
          </div>
          <div className="aksi">
            <button type="button" className="tombol gelap" onClick={() => aksi.kerjakan(tanya)}>Kerjakan</button>
            <button type="button" className="tombol" onClick={() => aksi.gantiDeadline(tanya)}>Ganti deadline</button>
            <button type="button" className="tombol tombol-hapus" onClick={() => aksi.hapus(tanya)}><Ikon nama="hapus" ukuran={22} /><span>Hapus</span></button>
          </div>
        </div>
      )}
      {(sisanya.length > 0 || selesai.length > 0) && (
        <ul className="kartu kaca daftar">
          {[...sisanya, ...selesai].map(i => <BarisTugas key={i.id} item={i} urutan={item.indexOf(i)} sekarang={sekarang} aksi={aksi} />)}
        </ul>
      )}
      {!tanya && !sisanya.length && !selesai.length && <p className="kartu kaca kosong">Tidak ada lagi untuk hari ini.</p>}
    </>
  );
}

function BarisTugas({ item, urutan, sekarang, aksi }: { item: Item; urutan: number; sekarang: Date; aksi: AksiDaftar }) {
  const pergi = aksi.pergi.has(item.id), beres = !!item.selesaiPada || pergi, { utama, kedua } = sisaWaktu(item, sekarang);
  const ref = useRef<HTMLLIElement>(null), { menutup } = aksi, selesai = useRef(menutup);
  selesai.current = menutup;
  useEffect(() => { if (pergi) return tutupBaris(ref.current!, () => selesai.current(item.id)); }, [pergi, item.id]);
  return (
    <li ref={ref} className={beres ? 'baris beres' : 'baris'}>
      <Centang nama={item.nama} nyala={beres} tekan={() => { if (item.selesaiPada) aksi.batalkan(item); else aksi.selesaikan(item, urutan); }} />
      <a className="nama" href={alamatTugas(item)}><span>{item.nama}</span><small>{item.asal}</small></a>
      {!beres && utama && <div className="waktu">{utama.startsWith('Telat') ? <Tanda jenis="telat">{utama}</Tanda> : <span>{utama}</span>}{kedua && <small>{kedua}</small>}</div>}
    </li>
  );
}
