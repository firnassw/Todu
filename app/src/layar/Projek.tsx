import { useState } from 'react';
import { jarakHari, ketDeadline, urutProjek, waktuLangkah } from '../aturan/projek';
import { keDate, tanggalPendek, type Tanggal } from '../aturan/waktu';
import { Cincin, JalurBatu, PilAksi, StatusProjek } from '../bagian/BagianProjek';
import { Ikon, Karakter, TumpukanBatu } from '../bagian/Gambar';
import { Judul } from '../bagian/Judul';
import type { Langkah, Projek as DataProjek } from '../data/db';

const Kepala = ({ jumlah }: { jumlah: number }) => (
  <header className="kepala kepala-projek hanya-hp">
    <span className="chip-hari kaca"><span className="muka"><TumpukanBatu ukuran={3} /></span>{jumlah ? `${jumlah} projek` : 'Projek'}</span>
    {jumlah > 0 && <a className="chip-singkatan kaca" href="#/projek/baru"><Ikon nama="tambah" ukuran={22} />Buat projek</a>}
  </header>
);

export function Projek({ projek, langkah, hariIni }: { projek: DataProjek[]; langkah: Langkah[]; hariIni: Tanggal }) {
  const [pilihan, setPilihan] = useState<string | null>(null), semua = urutProjek(projek, langkah, hariIni), aktif = semua.find(x => x.projek.id === pilihan) ?? semua[0];

  if (!aktif) return (
    <main className="hari-ini projek-kosong">
      <Kepala jumlah={0} />
      <section className="dulu"><p className="atas-judul">Mulai dari sini</p><Judul>Projek pertama</Judul></section>
      <Karakter jenis="longgar" />
      <section className="tugas">
        <div className="kartu kaca kosong"><p>Isi nama dan deadline projekmu. Todu menyiapkan langkah kecilnya dan memberi tiap langkah tanggal.</p><a className="tombol-putih" href="#/projek/baru">Buat projek</a></div>
      </section>
    </main>
  );

  const { projek: p, keadaan: k } = aktif, b = k.berikutnya, alamat = `#/projek/${p.id}`;
  return (
    <main className="projek">
      <Kepala jumlah={semua.length} />
      <section className="dulu">
        <p className="atas-judul">{k.selesai ? 'Sudah beres' : k.bermasalah ? 'Butuh perhatian' : 'Berjalan'}</p>
        <Judul ke={alamat}>{p.nama}</Judul>
        <StatusProjek keadaan={k}><span className="hanya-hp">{tanggalPendek(keDate(k.selesaiTanggal ?? p.deadline))}</span><span className="hanya-laptop">{ketDeadline(p, k, hariIni)}</span></StatusProjek>
      </section>
      <div className="deretan" role="group" aria-label="Semua projek">
        {semua.map(x => <Cincin key={x.projek.id} besar={`${x.keadaan.persen}%`} kecil={x.keadaan.selesai ? 'Selesai' : jarakHari(x.projek.deadline, hariIni)} label={x.projek.nama} isi={x.keadaan.persen} warna={x.keadaan.bermasalah ? 'oranye' : 'hijau'} dipilih={x === aktif} tekan={() => setPilihan(x.projek.id)} />)}
      </div>
      <div className="kartu kaca kartu-projek" key={p.id}>
        <div className="hanya-laptop"><JalurBatu keadaan={k} /></div>
        <div>
          <small>{b ? 'Langkah berikutnya' : k.selesai ? 'Semua langkah selesai' : 'Langkah'}</small>
          <h2>{b ? b.nama : k.selesai ? 'Kerja bagus' : 'Belum ada langkah'}</h2>
          <p>{b ? `${b.anggota ?? 'Kamu'}, ${waktuLangkah(b.tanggal, hariIni)}` : k.selesai ? 'Projek ini tidak lagi muncul di Hari ini.' : 'Tambah langkah pertamanya di dalam projek.'}</p>
        </div>
        <a className="tombol-putih" href={alamat}>{k.selesai ? 'Lihat langkahnya' : 'Buka projek'}</a>
      </div>
      <PilAksi judul="Buat projek baru" isi="Todu menyiapkan langkah dan tanggalnya" ke="#/projek/baru" />
    </main>
  );
}
