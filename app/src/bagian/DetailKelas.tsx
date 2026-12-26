import { lama, menitDari, type Kelas } from '../aturan/kelas';
import type { Item } from '../aturan/tugas';
import { keDate, tanggalPanjang, tanggalPendek, type Tanggal } from '../aturan/waktu';
import { Tanda } from './Gambar';
import { BarisPilih } from './Kendali';
import { Lembar } from './Lembar';

/** Dibuka dari gelembung di Hari ini: jam lengkap, nama ruang lengkap, dan tugas matkul itu. */
export const DetailKelas = ({ kelas, tanggal, tugas, buka, tambah, tutup }: { kelas: Kelas; tanggal: Tanggal; tugas: Item[]; buka: (i: Item) => void; tambah: () => void; tutup: () => void }) => (
  <Lembar judul={kelas.matkul.singkatan} keterangan={tanggalPanjang(keDate(tanggal))} tutup={tutup}>
    {kelas.matkul.pretest && <span className="tanda-lembar"><Tanda jenis="pre-test">Pre-test</Tanda></span>}
    <div className="pilihan-lembar">
      <BarisPilih terbalik ikon="jam" warna="oranye" judul={`Lamanya ${lama(menitDari(kelas.selesai) - menitDari(kelas.mulai))}`} isi={`${kelas.mulai}-${kelas.selesai}`} />
      <BarisPilih terbalik ikon="lokasi" warna="biru" judul="Ruang" isi={kelas.ruang || 'Belum diisi'} />
      {tugas.map(t => <BarisPilih key={t.id} terbalik ikon="catatan" warna="kuning" tekan={() => buka(t)} judul={t.tanggal ? `Deadline ${tanggalPendek(keDate(t.tanggal))}${t.jam ? `, ${t.jam}` : ''}` : 'Tanpa deadline'} isi={t.nama} />)}
      {!tugas.length && <BarisPilih terbalik ikon="tambah" warna="hijau" judul="Matkulnya langsung terisi" isi={`Tambah tugas ${kelas.matkul.singkatan}`} tekan={tambah} />}
    </div>
    <div className="aksi">
      <button type="button" className="tombol gelap" onClick={() => { tutup(); location.hash = `#/kuliah/${tanggal}`; }}>Buka di Kuliah</button>
      <button type="button" className="tombol" onClick={tutup}>Tutup</button>
    </div>
  </Lembar>
);
