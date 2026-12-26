import { hariTutup, jamDari, kelasTanggal, menitDari, singkatRuang } from './kelas';
import { keadaanProjek, type DataProjek } from './projek';
import { alamatTugas, susunItem, type Item } from './tugas';
import { keDate, keTanggal, selisihHari, tambahHari, type Jam, type Tanggal } from './waktu';

/** Tujuh jenis notifikasi yang bisa dimatikan satu per satu. */
export const JENIS_NOTIFIKASI = ['pagi', 'malam', 'h3', 'kelas', 'pretest', 'jam3', 'menit10'] as const;
export type JenisNotifikasi = (typeof JENIS_NOTIFIKASI)[number];
/** mati: jenis yang dimatikan pengguna. */
export type AturNotifikasi = { pagi: Jam; malam: Jam; mati: JenisNotifikasi[] };
export const NOTIFIKASI_AWAL: AturNotifikasi = { pagi: '06.30', malam: '19.00', mati: [] };

/** "siang" hanya dipakai uji 3 hari. "sinkron" tidak tampil di HP, hanya membangunkan app untuk mengambil data terbaru sebelum pengingat harian. */
export type JenisPengingat = JenisNotifikasi | 'siang' | 'percobaan' | 'sinkron';
/** Yang ditandai selesai dari luar app: tugas lewat tombol "Selesai", atau tugas dan langkah projek lewat widget. */
export type TugasNotifikasi = Pick<Item, 'tugasId' | 'kemunculan'> & { langkahId?: string | null };
/** ke: alamat di app ("#/...") atau alamat web. Hanya untuk "buka". */
export type Tombol = { teks: string; aksi: 'selesai' | 'nanti' | 'buka'; ke?: string };
export type Pengingat = {
  id: string; jenis: JenisPengingat; /** Dalam milidetik. */ waktu: number; judul: string; teks: string;
  /** Yang dibuka kalau notifikasinya ditekan: alamat di app, atau alamat web seperti SPADA. */
  buka: string; tombol: Tombol[]; tugas: TugasNotifikasi | null;
};

/** Notifikasi yang ditunda dengan "Ingatkan 1 jam lagi". id: notifikasi asalnya. */
export type Tunda = { id: string; waktu: number };

/** Yang dicatat HP: kapan pengingat seharusnya muncul dan kapan benar-benar muncul. */
export type Muncul = { id: string; rencana: number; muncul: number };
export type JalanLatar = { waktu: number; hasil: string };
export type Uji = { mulai: number; muncul: Muncul[]; sinkron: JalanLatar[] };

/** Jam uji 3 hari. Selalu sama, supaya hasilnya bisa dibandingkan walaupun jam notifikasinya diubah. */
export const JAM_HARIAN = { pagi: '06.30', siang: '12.00', malam: '19.00' } as const satisfies Partial<Record<JenisPengingat, Jam>>;
type Harian = keyof typeof JAM_HARIAN;
/** Sinkron dijalankan sebentar sebelum pengingat pagi dan malam, supaya isinya tidak tertinggal. */
const SINKRON_SEBELUM = 15;

/** Pengingat dihitung untuk seminggu ke depan, jadi tetap muncul walaupun app lama tidak dibuka. */
const HARI_KE_DEPAN = 7;
export const HARI_UJI = 3;
const MENIT = 60_000;

export type DataPengingat = DataProjek & { uji: Uji | null; spada?: string; notifikasi?: AturNotifikasi };

const dengan = (nama: string, jam: Jam | null) => (jam ? `${nama} ${jam}` : nama);
const sambung = (...kalimat: (string | false | null)[]) => kalimat.filter(Boolean).join(' ');
const dan = (nama: string[]) => (nama.length < 2 ? nama.join('') : `${nama.slice(0, -1).join(', ')} dan ${nama.at(-1)}`);

type Deadline = { nama: string; jam: Jam | null; buka: string; link: string; /** null untuk projek, karena projek selesai lewat langkahnya. */ tugas: TugasNotifikasi | null };

const projekBerjalan = (data: DataProjek, saat: Date) => data.projek.filter(p => !keadaanProjek(p, data.langkah.filter(l => l.projekId === p.id), keTanggal(saat)).selesai);

/** Tugas dan projek yang deadline-nya di tanggal itu, dilihat dari saat pengingatnya muncul. Urut jam, yang tanpa jam di akhir. */
function deadlineTanggal(data: DataProjek, tanggal: Tanggal, saat: Date): Deadline[] {
  const link = new Map(data.tugas.map(t => [t.id, t.link ?? '']));
  const tugas = susunItem(data, saat).filter(i => i.jenis === 'tugas' && !i.selesaiPada && i.tanggal === tanggal)
    .map(i => ({ nama: i.nama, jam: i.jam, buka: alamatTugas(i), link: link.get(i.tugasId) ?? '', tugas: { tugasId: i.tugasId, kemunculan: i.kemunculan } }));
  const projek = projekBerjalan(data, saat).filter(p => p.deadline === tanggal).map(p => ({ nama: p.nama, jam: null, buka: `#/projek/${p.id}`, link: '', tugas: null }));
  return [...tugas, ...projek].sort((a, b) => (a.jam ?? '24').localeCompare(b.jam ?? '24') || a.nama.localeCompare(b.nama, 'id'));
}

/** Langkah projek yang perlu dikerjakan hari itu. Langkah besar sudah diingatkan sehari atau dua hari sebelum tanggalnya. */
function langkahHari(data: DataProjek, tanggal: Tanggal, saat: Date) {
  if (keDate(tanggal).getDay() === 0) return null;
  const ukuran = new Map(data.langkah.map(l => [l.id, l.ukuran])), berhenti = ['libur', 'ujian'].includes(hariTutup(data, tanggal)?.jenis ?? '');
  // Saat libur dan ujian, yang diingatkan hanya langkah yang memang ditaruh di hari itu.
  return susunItem(data, saat).filter(i => i.jenis === 'langkah' && !i.selesaiPada && i.tanggal && (berhenti ? i.tanggal === tanggal : selisihHari(tanggal, i.tanggal) < ukuran.get(i.id)!))
    .sort((a, b) => a.tanggal!.localeCompare(b.tanggal!))[0]?.nama ?? null;
}

type Isi = Omit<Pengingat, 'id' | 'waktu'>;

const HARI_INI = '#/hari-ini';
const SELESAI: Tombol = { teks: 'Selesai', aksi: 'selesai' }, NANTI: Tombol = { teks: 'Ingatkan 1 jam lagi', aksi: 'nanti' };
const tombolBuka = (ke: string, teks = 'Buka'): Tombol => ({ teks, aksi: 'buka', ke });

/** Judulnya hal terpenting. Kalau deadline-nya lebih dari satu, semuanya disebut di baris kedua. */
function judulDeadline(kapan: string, deadline: Deadline[]) {
  const daftar = deadline.map(d => dengan(d.nama, d.jam));
  return daftar.length === 1 ? { judul: `${kapan}: ${daftar[0]}`, teks: '' } : { judul: `${daftar.length} deadline ${kapan.toLowerCase()}`, teks: `${daftar.join(', ')}.` };
}

/** Deadline hari ini, projek yang tinggal 3 hari, dan satu langkah projek, digabung jadi satu notifikasi. */
function isiPagi(data: DataProjek, tanggal: Tanggal, saat: Date, nyala: (j: JenisNotifikasi) => boolean): Isi | null {
  const deadline = nyala('pagi') ? deadlineTanggal(data, tanggal, saat) : [], langkah = nyala('pagi') ? langkahHari(data, tanggal, saat) : null;
  const dekat = nyala('h3') ? projekBerjalan(data, saat).filter(p => selisihHari(tanggal, p.deadline) === 3) : [];
  const teksDekat = dekat.length ? `${dan(dekat.map(p => p.nama))} tinggal 3 hari` : '', teksLangkah = langkah && `Langkah projek: ${langkah}.`;
  const susun = (jenis: JenisNotifikasi, judul: string, teks: string, buka = HARI_INI): Isi => ({ jenis, judul, teks, buka, tombol: [tombolBuka(buka)], tugas: null });
  if (deadline.length) {
    const { judul, teks } = judulDeadline('Hari ini', deadline), lain = sambung(teksDekat && `${teksDekat}.`, teksLangkah);
    return susun('pagi', judul, sambung(teks, lain), deadline.length === 1 && !lain ? deadline[0].buka : HARI_INI);
  }
  if (dekat.length) return susun('h3', teksDekat, teksLangkah || '', dekat.length === 1 && !langkah ? `#/projek/${dekat[0].id}` : HARI_INI);
  return langkah ? susun('pagi', 'Langkah projek hari ini', `${langkah}.`) : null;
}

/** tanggal: malam yang dimaksud. Kalau ditunda sampai lewat tengah malam, "Besok" berganti jadi "Hari ini". */
function isiMalam(data: DataProjek, tanggal: Tanggal, saat: Date): Isi | null {
  const besok = tambahHari(tanggal, 1), kapan = keTanggal(saat) === besok ? 'Hari ini' : 'Besok', deadline = deadlineTanggal(data, besok, saat);
  const pretest = kelasTanggal(data, besok).filter(k => !k.libur && k.matkul.pretest).map(k => dengan(k.matkul.singkatan, k.mulai)).join(', ');
  if (!deadline.length) return pretest ? { jenis: 'malam', judul: `${kapan} pre-test ${pretest}`, teks: '', buka: `#/kuliah/${besok}`, tombol: [tombolBuka(`#/kuliah/${besok}`), NANTI], tugas: null } : null;
  const { judul, teks } = judulDeadline(kapan, deadline), satu = deadline.length === 1 && !pretest ? deadline[0] : null, buka = satu?.buka ?? HARI_INI;
  return { jenis: 'malam', judul, teks: sambung(teks, pretest && `Pre-test ${pretest}.`), buka, tombol: [satu?.tugas ? SELESAI : tombolBuka(buka), NANTI], tugas: satu?.tugas ?? null };
}

/** Judul notifikasi hanya satu baris, jadi nama ruang yang lebih panjang dari ini pindah ke baris kedua. */
const RUANG_DI_JUDUL = 18;

/** Pengingat saat kelas mulai dan 1 jam sebelum pre-test. Jamnya ada di id, jadi kelas yang dipindah tetap diingatkan. */
function pengingatKelas(data: DataPengingat, tanggal: Tanggal, nyala: (j: JenisNotifikasi) => boolean) {
  const kelas: Pengingat[] = [], pretest: (Pengingat & { ringkas: string })[] = [], diKuliah = `#/kuliah/${tanggal}`;
  for (const k of kelasTanggal(data, tanggal)) {
    if (k.libur) continue;
    const nama = k.matkul.singkatan, tunggu = k.matkul.ingatkan ?? 0, buka = data.spada || diKuliah, ruang = singkatRuang(k.ruang), panjang = ruang.length > RUANG_DI_JUDUL;
    if (nyala('kelas')) kelas.push({
      id: `kelas-${k.jadwal.id}-${tanggal}-${k.mulai}`, jenis: 'kelas', waktu: keDate(tanggal, jamDari(Math.min(menitDari(k.mulai) + tunggu, 1435))).getTime(),
      judul: `${nama} ${tunggu ? 'sudah mulai' : 'mulai'}${ruang && !panjang ? `, ${ruang}` : ''}`, teks: sambung('Jangan lupa absen di SPADA.', panjang && `${ruang}.`), buka, tombol: [tombolBuka(buka, data.spada ? 'Buka SPADA' : 'Buka')], tugas: null,
    });
    if (nyala('pretest') && k.matkul.pretest) pretest.push({
      id: `pretest-${k.jadwal.id}-${tanggal}-${k.mulai}`, jenis: 'pretest', waktu: keDate(tanggal, k.mulai).getTime() - 60 * MENIT,
      judul: `Pre-test ${nama} ${k.mulai}`, teks: 'Baca ulang sebentar.', buka: diKuliah, tombol: [tombolBuka(diKuliah)], tugas: null, ringkas: `Pre-test ${nama} ${k.mulai}.`,
    });
  }
  return { kelas, pretest };
}

/** Pengingat 3 jam yang jatuh dari pukul 22.00 sampai sebelum 06.00 tidak dikirim, karena sudah diwakili notifikasi malam. */
const jamTidur = (waktu: number) => { const jam = new Date(waktu).getHours(); return jam >= 22 || jam < 6; };

/** 3 jam dan 10 menit sebelum deadline. Yang jamnya sama digabung jadi satu notifikasi. */
function pengingatDeadline(data: DataPengingat, tanggal: Tanggal, nyala: (j: JenisNotifikasi) => boolean): Pengingat[] {
  const perJam = new Map<Jam, Deadline[]>(), hasil: Pengingat[] = [];
  for (const d of deadlineTanggal(data, tanggal, keDate(tanggal))) { const jam = d.jam ?? '23.59'; perJam.set(jam, [...(perJam.get(jam) ?? []), d]); }
  for (const [jam, daftar] of perJam) {
    const batas = keDate(tanggal, jam).getTime(), satu = daftar.length === 1 ? daftar[0] : null, buka = satu?.buka ?? HARI_INI, nama = `${daftar.map(d => d.nama).join(', ')}.`;
    const lain = { buka, tugas: satu?.tugas ?? null }, awal = satu?.tugas ? [SELESAI] : [];
    if (nyala('jam3') && !jamTidur(batas - 180 * MENIT)) hasil.push({
      id: `jam3-${tanggal}-${jam}`, jenis: 'jam3', waktu: batas - 180 * MENIT, ...lain, tombol: [...awal, tombolBuka(buka)],
      ...(satu ? { judul: `${satu.nama} ditutup 3 jam lagi`, teks: '' } : { judul: `${daftar.length} deadline 3 jam lagi`, teks: nama }),
    });
    if (nyala('menit10')) hasil.push({
      id: `menit10-${tanggal}-${jam}`, jenis: 'menit10', waktu: batas - 10 * MENIT, ...lain, tombol: [...awal, satu?.link ? tombolBuka(satu.link, 'Buka link') : tombolBuka(buka)],
      ...(satu ? { judul: `10 menit lagi: ${satu.nama}`, teks: 'Kumpulkan sekarang.' } : { judul: `10 menit lagi: ${daftar.length} deadline`, teks: `${nama} Kumpulkan sekarang.` }),
    });
  }
  return hasil;
}

const KOSONG: Record<Harian, string> = { pagi: 'Tidak ada deadline hari ini.', siang: 'Pengingat percobaan muncul.', malam: 'Tidak ada deadline besok.' };

export type JadwalUji = { id: string; tanggal: Tanggal; jenis: Harian; waktu: number };

/** Sembilan pengingat percobaan: tiga kali sehari selama tiga hari, mulai dari jam terdekat setelah ujinya dimulai. */
export function jadwalUji(mulai: number): JadwalUji[] {
  const hasil: JadwalUji[] = [];
  for (let t = keTanggal(new Date(mulai)); hasil.length < HARI_UJI * 3; t = tambahHari(t, 1)) {
    for (const [jenis, jam] of Object.entries(JAM_HARIAN) as [Harian, Jam][]) {
      const waktu = keDate(t, jam).getTime();
      if (waktu > mulai && hasil.length < HARI_UJI * 3) hasil.push({ id: `${jenis}-${t}`, tanggal: t, jenis, waktu });
    }
  }
  return hasil;
}

/** Semua pengingat dari sekarang sampai seminggu ke depan. Selama uji, pengingat harian tetap dikirim walaupun kosong. */
export function susunPengingat(data: DataPengingat, sekarang: Date, tunda: Tunda[] = []): Pengingat[] {
  const hariIni = keTanggal(sekarang), uji = new Set(data.uji ? jadwalUji(data.uji.mulai).map(j => j.id) : []), hasil: Pengingat[] = [];
  const atur = data.notifikasi ?? NOTIFIKASI_AWAL, nyala = (j: JenisNotifikasi) => !atur.mati.includes(j);
  for (let n = 0; n < HARI_KE_DEPAN; n++) {
    const tanggal = tambahHari(hariIni, n), { kelas, pretest } = pengingatKelas(data, tanggal, nyala), digabung = new Set<string>();
    for (const jenis of Object.keys(JAM_HARIAN) as Harian[]) {
      const diuji = uji.has(`${jenis}-${tanggal}`), jam = diuji || jenis === 'siang' ? JAM_HARIAN[jenis] : atur[jenis], saat = keDate(tanggal, jam);
      // Jam yang diubah ikut masuk id, jadi notifikasinya muncul lagi di jam yang baru.
      const id = `${jenis}-${tanggal}${jam === JAM_HARIAN[jenis] ? '' : `-${jam}`}`, waktu = saat.getTime();
      if (jenis !== 'siang') { const s = jamDari(Math.max(0, menitDari(jam) - SINKRON_SEBELUM)); hasil.push({ id: `sinkron-${tanggal}-${s}`, jenis: 'sinkron', waktu: keDate(tanggal, s).getTime(), judul: '', teks: '', buka: '', tombol: [], tugas: null }); }
      const isi = jenis === 'pagi' ? isiPagi(data, tanggal, saat, nyala) : jenis === 'malam' && nyala('malam') ? isiMalam(data, tanggal, saat) : null;
      if (jenis === 'pagi' && isi) {
        // Pre-test yang diingatkan di menit yang sama cukup disebut di notifikasi pagi.
        const sama = pretest.filter(p => p.waktu === waktu);
        for (const p of sama) digabung.add(p.id);
        isi.teks = sambung(isi.teks, ...sama.map(p => p.ringkas));
      }
      if (isi || diuji) hasil.push({ ...(isi ?? { jenis, judul: `Uji notifikasi ${jam}`, teks: KOSONG[jenis], buka: HARI_INI, tombol: [], tugas: null }), id, waktu });
    }
    hasil.push(...kelas, ...pretest.filter(p => !digabung.has(p.id)).map(({ ringkas: _, ...p }) => p), ...pengingatDeadline(data, tanggal, nyala));
  }
  for (const t of tunda) {
    // Hanya notifikasi malam yang bisa ditunda. Isinya dihitung lagi, jadi tugas yang sudah selesai tidak diingatkan.
    const tanggal = t.id.match(/^malam-(\d{4}-\d\d-\d\d)/)?.[1], isi = tanggal && isiMalam(data, tanggal, new Date(t.waktu));
    if (isi) hasil.push({ ...isi, id: `${t.id}~${t.waktu}`, waktu: t.waktu });
  }
  return hasil.filter(p => p.waktu > sekarang.getTime()).sort((a, b) => a.waktu - b.waktu);
}

/* Menilai uji */

/** Telat sampai 3 menit masih dianggap tepat waktu. Xiaomi bisa menahan alarm selama itu, dan pengguna menerimanya. */
const TEPAT = 3 * 60_000;
/** Setelah selama ini tanpa catatan, pengingatnya dianggap tidak muncul. */
const HILANG = 15 * 60_000;

export type NilaiUji = JadwalUji & { keadaan: 'tepat' | 'telat' | 'hilang' | 'menunggu'; telat: number | null };

export function nilaiUji(uji: Uji, sekarang: Date): NilaiUji[] {
  const muncul = new Map(uji.muncul.map(m => [m.id, m]));
  return jadwalUji(uji.mulai).map(j => {
    const m = muncul.get(j.id), telat = m ? Math.max(0, m.muncul - m.rencana) : null;
    return { ...j, telat, keadaan: telat !== null ? (telat <= TEPAT ? 'tepat' : 'telat') : sekarang.getTime() - j.waktu > HILANG ? 'hilang' : 'menunggu' };
  });
}

/** "4 detik", "12 menit", "2 jam". */
export const lamaTelat = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)} detik` : ms < 3_600_000 ? `${Math.round(ms / 60_000)} menit` : `${Math.round(ms / 3_600_000)} jam`);

/** Menggabungkan catatan dari HP dengan yang sudah tersimpan. Yang disimpan hanya yang masuk masa uji. */
export function gabungCatatan(uji: Uji, baru: { muncul: Muncul[]; sinkron: JalanLatar[] }): Uji {
  const id = new Set(jadwalUji(uji.mulai).map(j => j.id)), muncul = new Map(uji.muncul.map(m => [m.id, m]));
  for (const m of baru.muncul) if (id.has(m.id) && !muncul.has(m.id)) muncul.set(m.id, m);
  const sinkron = new Map(uji.sinkron.map(s => [s.waktu, s])), akhir = jadwalUji(uji.mulai).at(-1)!.waktu + 3_600_000;
  for (const s of baru.sinkron) if (s.waktu >= uji.mulai && s.waktu <= akhir) sinkron.set(s.waktu, s);
  return { mulai: uji.mulai, muncul: [...muncul.values()].sort((a, b) => a.rencana - b.rencana), sinkron: [...sinkron.values()].sort((a, b) => a.waktu - b.waktu) };
}
