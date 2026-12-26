import { useState } from 'react';
import { keDate, tambahHari, tanggalPendek, type Tanggal } from '../aturan/waktu';
import { Kalender } from './Kalender';
import { Lembar } from './Lembar';

type Props = { judul?: string; keterangan: string; /** Tanggal yang sudah terpilih saat dibuka. Kalau kosong atau sudah lewat, besok. */ awal?: Tanggal; dari?: Tanggal; sampai?: Tanggal; hariIni: Tanggal; adaDeadline: Set<Tanggal>; pakai: (t: Tanggal) => void; tutup: () => void };

export function GantiDeadline({ judul = 'Ganti deadline', keterangan, awal, dari, sampai, hariIni, adaDeadline, pakai, tutup }: Props) {
  const [pilih, setPilih] = useState(() => { const t = awal && awal >= (dari ?? hariIni) ? awal : dari && dari > hariIni ? dari : tambahHari(hariIni, 1); return sampai && t > sampai ? sampai : t; });
  return (
    <Lembar judul={judul} keterangan={keterangan} tutup={tutup}>
      <Kalender hariIni={hariIni} pilih={pilih} ubah={setPilih} adaDeadline={adaDeadline} dari={dari} sampai={sampai} />
      <div className="aksi">
        <button type="button" className="tombol gelap" onClick={() => pakai(pilih)}>Pakai {tanggalPendek(keDate(pilih))}</button>
        <button type="button" className="tombol" onClick={tutup}>Batal</button>
      </div>
    </Lembar>
  );
}
