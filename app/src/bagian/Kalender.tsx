import { useState } from 'react';
import { BULAN, HARI, keDate, keTanggal, tanggalPanjang, type Tanggal } from '../aturan/waktu';
import { Ikon } from './Gambar';

type Props = { hariIni: Tanggal; pilih: Tanggal | null; ubah: (t: Tanggal) => void; /** Tanggal yang diberi titik. */ adaDeadline: Set<Tanggal>; /** Tanggal terakhir yang bisa dipilih. */ sampai?: Tanggal; /** Tanggal pertama yang bisa dipilih. Biasanya hari ini. */ dari?: Tanggal; rentang?: [Tanggal, Tanggal] };

/** Satu bulan. Tanggal di luar batasnya tidak bisa dipilih. */
export function Kalender({ hariIni, pilih, ubah, adaDeadline, sampai, dari = hariIni, rentang }: Props) {
  const [bulan, setBulan] = useState(() => {
    const mulai = pilih && pilih >= dari ? pilih : hariIni > dari ? hariIni : dari;
    return (sampai && mulai > sampai ? sampai : mulai).slice(0, 7);
  });
  const awal = keDate(`${bulan}-01`);
  const geser = (n: number) => setBulan(keTanggal(new Date(awal.getFullYear(), awal.getMonth() + n, 1)).slice(0, 7));
  const jumlah = new Date(awal.getFullYear(), awal.getMonth() + 1, 0).getDate();

  return (
    <div className="kalender">
      <div className="kalender-bulan">
        <strong aria-live="polite">{BULAN[awal.getMonth()]} {awal.getFullYear()}</strong>
        <button type="button" aria-label="Bulan sebelumnya" disabled={bulan <= dari.slice(0, 7)} onClick={() => geser(-1)}><Ikon nama="kembali" /></button>
        <button type="button" aria-label="Bulan berikutnya" disabled={!!sampai && bulan >= sampai.slice(0, 7)} onClick={() => geser(1)}><Ikon nama="lanjut" /></button>
      </div>
      <div className="kalender-hari">
        {[1, 2, 3, 4, 5, 6, 0].map(h => <span key={h} aria-hidden="true">{HARI[h].slice(0, 3)}</span>)}
        {Array.from({ length: jumlah }, (_, i) => {
          const t = keTanggal(new Date(awal.getFullYear(), awal.getMonth(), i + 1)), kelas = [t === hariIni && 'ini', adaDeadline.has(t) && 'ada', rentang && t >= rentang[0] && t <= rentang[1] && 'rentang', t === rentang?.[0] && 'awal', t === rentang?.[1] && 'akhir'].filter(Boolean).join(' ');
          return (
            <button key={t} type="button" className={kelas} disabled={t < dari || (!!sampai && t > sampai)} aria-pressed={t === pilih || t === rentang?.[1]} aria-label={tanggalPanjang(keDate(t))}
              style={i ? undefined : { gridColumnStart: ((awal.getDay() + 6) % 7) + 1 }} onClick={() => ubah(t)}>{i + 1}</button>
          );
        })}
      </div>
    </div>
  );
}
