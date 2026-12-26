import { useState } from 'react';
import { bacaPesan } from '../aturan/bacaPesan';
import { bacaTugas, cariMatkul } from '../aturan/bacaTugas';
import { kelasBerikutnya, kelasMatkul, type DataJadwal } from '../aturan/kelas';
import { kemunculanTerbuka, rapikanLink } from '../aturan/tugas';
import { BULAN, HARI, keDate, keTanggal, tambahHari, tanggalPanjang, tanggalPendek, type Jam, type Tanggal } from '../aturan/waktu';
import { Ikon, Tanda } from '../bagian/Gambar';
import { JudulUbah } from '../bagian/Judul';
import { Kalender } from '../bagian/Kalender';
import { AksiLayar, BarisPilih, KepalaIsi, Sakelar } from '../bagian/Kendali';
import { LembarCatatan, LembarMatkul, LembarSatuJam, LembarTeks } from '../bagian/LembarIsian';
import type { IsiPesan } from '../bagian/Rangka';
import type { DbTodu, Kemunculan, Tugas } from '../data/db';
import type { Titipan } from '../data/hp';
import { bisaBatal } from '../data/jadwal';
import { simpanUbahan, tambahTugas, ubahItem, type IsiTugas } from '../data/tugas';

export type Deadline = { tanggal: Tanggal; jam: Jam | null };
/** Isi awal tugas baru: tulisan dari input cepat, matkul dari kelas yang sedang dibuka, atau pesan yang dibagikan dari app lain. */
export type Draf = { teks: string; matkulId?: string; titipan?: Titipan };

const AKHIR_HARI = '23.59';
const jamnya = (d: Deadline) => d.jam ?? AKHIR_HARI;
const sama = (a: Deadline | null, b: Deadline | null) => !!a && !!b && a.tanggal === b.tanggal && jamnya(a) === jamnya(b);
export const teksDeadline = (d: Deadline) => tanggalPendek(keDate(d.tanggal)) + (d.jam ? `, ${d.jam}` : '');

type Props = {
  data: DataJadwal & { kemunculan: Kemunculan[]; akhirSemester: Tanggal | null }; db: DbTodu; sekarang: Date; adaDeadline: Set<Tanggal>;
  /** Kosong berarti tugas baru. */
  tugas?: Tugas; dibuka?: Tanggal; draf: Draf;
  pesan: (p: IsiPesan) => void; tutup: () => void; tersimpan: (d: Deadline | null, p: IsiPesan) => void;
};

export function UbahTugas({ data, db, sekarang, adaDeadline, tugas, dibuka, draf, pesan, tutup, tersimpan }: Props) {
  const hariIni = keTanggal(sekarang);
  const terbuka = tugas?.ulangi && tugas.tanggal ? kemunculanTerbuka(tugas, data.kemunculan, sekarang, data.akhirSemester) : [], minggu = terbuka.find(k => k.tanggal === dibuka) ?? terbuka[0];

  const [kiriman] = useState(() => (!tugas && draf.titipan ? bacaPesan(draf.titipan.teks, data, sekarang) : null));

  // Yang tersimpan atau terbaca terakhir. Pilihan pengguna di bawahnya mengalahkan ini.
  const [dasar, setDasar] = useState(() => {
    if (tugas) return { nama: tugas.nama, matkulId: tugas.matkulId, deadline: undefined as Deadline | null | undefined, ulangi: !!tugas.ulangi };
    const b = kiriman ?? bacaTugas(draf.teks, data, sekarang, draf.matkulId);
    return { nama: b.nama, matkulId: b.matkulId, deadline: (b.tanggal ? { tanggal: b.tanggal, jam: b.jam } : null) as Deadline | null | undefined, ulangi: b.ulangi };
  });
  const [nama, setNama] = useState(dasar.nama);
  const [matkulDipilih, setMatkulDipilih] = useState<string | null | undefined>(tugas ? undefined : draf.matkulId);
  const [deadlineDipilih, setDeadlineDipilih] = useState<Deadline | null | undefined>();
  const [ulangiDipilih, setUlangiDipilih] = useState<boolean | undefined>();
  const [catatan, setCatatan] = useState(tugas?.catatan ?? kiriman?.catatan ?? ''), [link, setLink] = useState(tugas?.link ?? kiriman?.link ?? '');
  const [tambahan, setTambahan] = useState(!!(tugas?.ulangi || dasar.ulangi || catatan || link));
  const [sub, setSub] = useState<'matkul' | 'kelas' | 'jam' | 'catatan' | 'link' | null>(null);
  const [kalender, setKalender] = useState(false), [namaKosong, setNamaKosong] = useState(false);
  const tutupSub = () => setSub(null);

  // Tanggal di nama hanya dibaca kalau namanya sedang diubah.
  const baca = nama.trim() && nama !== dasar.nama ? bacaTugas(nama, data, sekarang, matkulDipilih) : null;
  const matkulId = matkulDipilih !== undefined ? matkulDipilih : baca?.matkulId ?? (baca && !tugas && !kiriman ? null : dasar.matkulId);
  const tersimpanDulu = tugas?.tanggal ? { tanggal: minggu?.jadi ?? tugas.tanggal, jam: tugas.jam } : null;
  const deadline = deadlineDipilih !== undefined ? deadlineDipilih : baca?.tanggal ? { tanggal: baca.tanggal, jam: baca.jam } : dasar.deadline !== undefined ? dasar.deadline : tersimpanDulu;
  const ulangi = !!deadline && (ulangiDipilih ?? (baca?.ulangi || dasar.ulangi));

  const matkul = data.matkul.find(m => m.id === matkulId), otomatis = !!matkul && matkulDipilih === undefined && matkulId !== tugas?.matkulId;
  const dariNama = otomatis && cariMatkul(nama, data.matkul) === matkulId, dariPesan = otomatis && !!kiriman && matkulId === kiriman.matkulId;
  const besok: Deadline = { tanggal: tambahHari(hariIni, 1), jam: null }, berikutnya = matkul ? kelasBerikutnya(data, matkul.id, sekarang) : null;
  const aktif = sama(deadline, berikutnya) ? 'kelas' : sama(deadline, besok) ? 'besok' : deadline ? 'tanggal' : null;
  const jamKelas = matkul && deadline ? kelasMatkul(data, matkul.id, deadline.tanggal)?.mulai : undefined;

  /** Setelah selesai mengetik, tanggalnya pindah dari nama ke gelembung deadline. */
  const rapikan = () => {
    if (!baca?.tanggal) return nama;
    setDasar({ nama: baca.nama, matkulId, deadline: { tanggal: baca.tanggal, jam: baca.jam }, ulangi: baca.ulangi || dasar.ulangi });
    setNama(baca.nama);
    if (baca.ulangi) setTambahan(true);
    return baca.nama;
  };

  const simpan = async () => {
    const isi: IsiTugas = { nama: baca?.nama ?? nama.trim(), matkulId, tanggal: deadline?.tanggal ?? null, jam: deadline?.jam ?? null, ulangi, catatan, link };
    if (!isi.nama) { setNamaKosong(true); document.querySelector<HTMLElement>('.judul-ubah')?.focus(); return; }
    const batal = await bisaBatal(db, [db.tugas, db.kemunculan], () => (tugas ? simpanUbahan(db, tugas, isi, terbuka, minggu, sekarang) : tambahTugas(db, isi)));
    tersimpan(deadline, { teks: tugas ? `${isi.nama} disimpan` : 'Tugas ditambah', batal });
  };
  const hapus = async () => {
    const batal = await bisaBatal(db, [db.tugas], () => ubahItem(db, { id: tugas!.id, jenis: 'tugas', tugasId: tugas!.id, kemunculan: null }, { dilewati: true }));
    tersimpan(tersimpanDulu, { teks: `${tugas!.nama} dihapus`, batal });
  };
  const lewati = async () => {
    const d = keDate(minggu!.jadi);
    const batal = await bisaBatal(db, [db.kemunculan], () => ubahItem(db, { id: '', jenis: 'tugas', tugasId: tugas!.id, kemunculan: minggu!.tanggal }, { dilewati: true }));
    setDeadlineDipilih(undefined);
    pesan({ teks: `Tugas ${d.getDate()} ${BULAN[d.getMonth()]} dilewati`, batal });
  };

  const kepala = (
    <section className="dulu lanjutan">
      <KepalaIsi atas={tugas ? 'Ubah tugas' : !kiriman ? 'Tugas baru' : draf.titipan!.dari.includes('whatsapp') ? 'Dari WhatsApp' : 'Dari pesan yang dibagikan'} batal kembali={kalender ? () => setKalender(false) : tutup}>
        {tugas && !kalender && <button type="button" className="tombol-ikon kaca" aria-label={`Hapus ${tugas.nama}`} onClick={hapus}><Ikon nama="hapus" /></button>}
      </KepalaIsi>
      <JudulUbah nama="Nama tugas" nilai={nama} fokus={!tugas && !nama} ubah={v => { setNama(v); setNamaKosong(false); }} rapikan={rapikan} />
      {kiriman?.isi && !namaKosong && <p className="isi-pesan kaca"><span>{kiriman.isi}</span></p>}
      {namaKosong && <p className="nama-wajib" role="alert"><Tanda jenis="telat" ikon="salah">Nama tugas wajib diisi</Tanda></p>}
    </section>
  );

  const gelembung = (jenis: 'besok' | 'kelas' | 'tanggal', label: string, d: Deadline | null, ikon: string, tekan: () => void) => (
    <button type="button" className="pilih-deadline" aria-pressed={aktif === jenis} aria-label={d ? `${label}, ${tanggalPanjang(keDate(d.tanggal))}, ${jamnya(d)}` : label} onClick={tekan}>
      <span className="bulatan-deadline kaca">{d ? <><small>{HARI[keDate(d.tanggal).getDay()].slice(0, 3)}</small><strong>{keDate(d.tanggal).getDate()}</strong><small>{jamnya(d)}</small></> : <Ikon nama={ikon} />}</span>
      <span>{label}</span>
    </button>
  );
  // Menekan gelembung yang sudah dipilih mengosongkan deadline-nya.
  const pilih = (jenis: typeof aktif, d: Deadline) => setDeadlineDipilih(aktif === jenis ? null : d);

  if (kalender) return (
    <main className="ubah-tugas memilih-tanggal">
      {kepala}
      <PilihTanggal awal={deadline} hariIni={hariIni} adaDeadline={adaDeadline} jamKelas={t => (matkul ? kelasMatkul(data, matkul.id, t)?.mulai : undefined)} batal={() => setKalender(false)} pakai={d => { setDeadlineDipilih(d); setKalender(false); }} />
    </main>
  );

  return (
    <main className="ubah-tugas">
      {kepala}
      <div className="deadline" role="group" aria-label="Deadline">
        {gelembung('besok', 'Besok', besok, 'kalender', () => pilih('besok', besok))}
        {gelembung('kelas', 'Kelas berikutnya', berikutnya, 'kuliah', () => (berikutnya ? pilih('kelas', berikutnya) : setSub('kelas')))}
        {gelembung('tanggal', 'Pilih tanggal', aktif === 'tanggal' ? deadline : null, 'kalender', () => setKalender(true))}
      </div>
      <div className={`kartu putih kartu-isian ${tambahan ? '' : 'ringkas'}`} data-todu-isi="Di atas putih">
        {matkul ? <BarisPilih ikon="kuliah" warna="biru" judul={dariPesan ? 'Matkul, dari isi pesan' : dariNama ? 'Matkul, dari nama tugas' : 'Matkul'} isi={matkul.singkatan} tekan={() => setSub('matkul')} />
          : <BarisPilih ikon="kuliah" warna="biru" isi={<span className="belum">Matkul</span>} akhir={<Ikon nama="tambah" ukuran={20} />} tekan={() => setSub('matkul')} />}
        {minggu && ulangi && sama(deadline, tersimpanDulu)
          ? <div className="terdekat"><BarisPilih terbalik ikon="kalender" warna="oranye" isi={keDate(minggu.jadi, tugas!.jam ?? AKHIR_HARI) < sekarang ? 'Tugas yang telat' : 'Tugas terdekat'} judul={teksDeadline(tersimpanDulu!)} akhir={<button type="button" className="tombol" onClick={lewati}>Lewati</button>} /></div>
          : <div className="hanya-laptop"><BarisPilih ikon="jam" warna="oranye" judul="Jam" isi={!deadline ? 'Pilih tanggalnya dulu' : `${jamnya(deadline)}${jamKelas && jamKelas === deadline.jam ? ', saat kelas mulai' : deadline.jam ? '' : ', akhir hari'}`} tekan={() => (deadline ? setSub('jam') : setKalender(true))} /></div>}
        <div className="hanya-hp buka-tambahan"><BarisPilih ikon="lagi" warna="kuning" judul="Tambahan" isi="Ulangi, catatan, link" tekan={() => setTambahan(true)} /></div>
        <div className="isi-tambahan">
          <BarisPilih terbalik ikon="ulang" warna="hijau" isi="Ulangi tiap minggu" judul={!ulangi ? 'Tidak diulang' : data.akhirSemester ? 'Sampai akhir semester' : `Tiap ${HARI[keDate(deadline!.tanggal).getDay()]}`}
            akhir={<Sakelar nama="Ulangi tiap minggu" nyala={ulangi} ubah={v => { if (v && !deadline) setDeadlineDipilih(berikutnya ?? besok); setUlangiDipilih(v); }} />} />
        </div>
        <div className="catatan-link isi-tambahan">
          {([['catatan', 'Catatan', 'catatan', catatan], ['link', 'Link', 'tautan', link]] as const).map(([k, n, ikon, isi]) => (
            <button key={k} type="button" className="tombol" onClick={() => setSub(k)}><Ikon nama={ikon} ukuran={20} />{isi ? n : `Tambah ${n.toLowerCase()}`}{isi && <span className="terisi" aria-label="sudah terisi" />}</button>
          ))}
        </div>
      </div>
      <AksiLayar teks="Simpan" tekan={simpan} batal={tutup} />

      {(sub === 'matkul' || sub === 'kelas') && <LembarMatkul keterangan="Dipakai untuk deadline di kelas berikutnya." matkul={urutJadwal(data)} nilai={matkulId} tutup={tutupSub} simpan={id => {
        setMatkulDipilih(id);
        const kelas = sub === 'kelas' && id && kelasBerikutnya(data, id, sekarang);
        if (kelas) setDeadlineDipilih(kelas);
        tutupSub();
      }} />}
      {sub === 'jam' && deadline && <LembarJamDeadline deadline={deadline} jamKelas={jamKelas} simpan={jam => { setDeadlineDipilih({ ...deadline, jam }); tutupSub(); }} tutup={tutupSub} />}
      {sub === 'catatan' && <LembarCatatan nilai={catatan} simpan={v => { setCatatan(v); tutupSub(); }} tutup={tutupSub} />}
      {sub === 'link' && <LembarTeks judul="Link tugas" keterangan="Tempat mengumpulkan atau membaca soalnya." label="Link tugas" nilai={link.replace(/^https?:\/\//, '')} maks={2000} boleh={v => (rapikanLink(v) === null ? 'Link belum benar. Contohnya spada.kampus.ac.id.' : '')}
        bawah={link && <a className="tombol buka-link" href={link} target="_blank" rel="noreferrer">Buka link</a>} simpan={v => { setLink(rapikanLink(v)!); tutupSub(); }} tutup={tutupSub} />}
    </main>
  );
}

/** Matkul diurutkan seperti jadwalnya, Senin pagi lebih dulu. */
function urutJadwal({ matkul, jadwal }: DataJadwal) {
  const awal = new Map<string, string>();
  for (const j of jadwal) { const k = `${j.hari}${j.mulai}`; if (k < (awal.get(j.matkulId) ?? '9')) awal.set(j.matkulId, k); }
  return [...matkul].sort((a, b) => (awal.get(a.id) ?? '9').localeCompare(awal.get(b.id) ?? '9') || a.singkatan.localeCompare(b.singkatan));
}

const LembarJamDeadline = ({ deadline, jamKelas, simpan, tutup }: { deadline: Deadline; jamKelas?: Jam; simpan: (j: Jam) => void; tutup: () => void }) => (
  <LembarSatuJam judul="Jam deadline" keterangan={tanggalPanjang(keDate(deadline.tanggal))} nilai={jamnya(deadline)} cepat={[...(jamKelas ? [['Kelas mulai', jamKelas] as [string, Jam]] : []), ['Akhir hari', AKHIR_HARI]]} simpan={simpan} tutup={tutup} />
);

type PropsTanggal = { awal: Deadline | null; hariIni: Tanggal; adaDeadline: Set<Tanggal>; jamKelas: (t: Tanggal) => Jam | undefined; pakai: (d: Deadline | null) => void; batal: () => void };

/** Kalender menggantikan isian sampai tanggalnya dipakai. Menekan tanggal yang sudah dipilih mengosongkannya. */
function PilihTanggal({ awal, hariIni, adaDeadline, jamKelas, pakai, batal }: PropsTanggal) {
  // Tugas yang telat ditawari besok, sama seperti Ganti deadline.
  const [tanggal, setTanggal] = useState(awal && awal.tanggal < hariIni ? tambahHari(hariIni, 1) : awal?.tanggal ?? null);
  // Jam mengikuti kelas di tanggal itu, sampai pengguna memilih jamnya sendiri.
  const [jamDipilih, setJamDipilih] = useState<Jam | null>(awal?.jam && awal.jam !== jamKelas(awal.tanggal) ? awal.jam : null);
  const [ubahJam, setUbahJam] = useState(false);
  const pilihan: Deadline | null = tanggal === null ? null : { tanggal, jam: jamDipilih ?? jamKelas(tanggal) ?? null };
  return (
    <>
      <div className="kartu putih kartu-kalender" data-todu-isi="Di atas putih">
        <Kalender hariIni={hariIni} pilih={tanggal} ubah={t => setTanggal(t === tanggal ? null : t)} adaDeadline={adaDeadline} />
        <div className="baris-jam">
          <p><strong>Jam</strong><small>Kalau kosong, 23.59</small></p>
          <button type="button" className="tombol" disabled={!pilihan} aria-label={`Jam ${pilihan ? jamnya(pilihan) : AKHIR_HARI}, ubah`} onClick={() => setUbahJam(true)}>{pilihan ? jamnya(pilihan) : AKHIR_HARI}</button>
        </div>
      </div>
      <AksiLayar teks={pilihan ? `Pakai ${teksDeadline(pilihan)}` : 'Tanpa deadline'} tekan={() => pakai(pilihan)} batal={batal} />
      {ubahJam && pilihan && <LembarJamDeadline deadline={pilihan} jamKelas={jamKelas(pilihan.tanggal)} simpan={j => { setJamDipilih(j); setUbahJam(false); }} tutup={() => setUbahJam(false)} />}
    </>
  );
}
