import type { Matkul } from '../data/db';
import { kelasBerikutnya, kelasMatkul, type DataJadwal } from './kelas';
import { keDate, keTanggal, tambahHari, tanggalPendek, type Jam, type Tanggal } from './waktu';

export type HasilBaca = { /** Tanpa tanggal dan jamnya. */ nama: string; matkulId: string | null; tanggal: Tanggal | null; jam: Jam | null; ulangi: boolean };

/* Matkul */

const SAMBUNG = new Set(['dan', 'di', 'ke', 'dari', 'untuk', 'dengan', 'pada', 'yang', 'and', 'of', 'the', 'for', 'in']);
const PRAKTIKUM = /^(prak|prakt|praktikum|praktek|praktik|prk)$/i;
const kataDari = (s: string) => s.split(/[^\p{L}\d]+/u).filter(Boolean);
const memuat = (kata: string[], cari: string[]) => cari.length > 0 && kata.some((_, n) => cari.every((c, i) => kata[n + i] === c));

/** "jarkom" dari Jaringan Komputer: awal dua kata yang bersebelahan, masing-masing paling sedikit dua huruf. */
const gabungan = (k: string, nama: string[]) => k.length >= 5 && nama.some((a, n) => {
  const b = nama[n + 1];
  return !!b && Array.from({ length: k.length - 3 }, (_, i) => i + 2).some(p => a.startsWith(k.slice(0, p)) && b.startsWith(k.slice(p)));
});

/** "psti" dari Perencanaan Strategis TI. Singkatan di dalam nama boleh ditulis utuh atau huruf pertamanya saja. */
const inisial = (nama: string[]) => [nama.map(k => k[0]), nama.map(k => (k.length > 1 && k === k.toUpperCase() ? k : k[0]))].map(h => h.join('').toLowerCase());

function kecocokan(kata: string[], m: Matkul) {
  const tanpaPrak = (s: string) => kataDari(s).filter((k, n) => !(n === 0 && PRAKTIKUM.test(k)) && !SAMBUNG.has(k.toLowerCase()));
  const asli = tanpaPrak(m.nama), nama = asli.map(k => k.toLowerCase()), isi = kata.filter(k => !SAMBUNG.has(k));
  if (memuat(isi, tanpaPrak(m.singkatan).map(k => k.toLowerCase())) || memuat(isi, nama)) return 4;
  if (nama.some((_, n) => n + 1 < nama.length && memuat(isi, nama.slice(n, n + 2)))) return 3;
  if (nama.length > 1 && isi.some(k => k.length >= 3 && inisial(asli).includes(k))) return 2;
  return isi.some(k => gabungan(k, nama)) ? 1 : 0;
}

/** Matkul yang disebut di nama tugas. Kalau cocok dengan beberapa matkul sekaligus, tidak ditebak. */
export function cariMatkul(teks: string, matkul: Matkul[]): string | null {
  const kata = kataDari(teks.toLowerCase()), prak = kata.some(k => PRAKTIKUM.test(k));
  const nilai = matkul.map(m => {
    const n = kecocokan(kata, m);
    // "jarkom" berarti kuliahnya, "prak jarkom" berarti praktikumnya.
    return { id: m.id, n: n && n * 2 + Number(PRAKTIKUM.test(kataDari(m.nama)[0] ?? '') || PRAKTIKUM.test(kataDari(m.singkatan)[0] ?? '') ? prak : !prak) };
  }).filter(x => x.n).sort((a, b) => b.n - a.n);
  return nilai.length && nilai[0].n !== nilai[1]?.n ? nilai[0].id : null;
}

/* Tanggal dan jam */

const AWAL = String.raw`(?:^|(?<=[\s,;:(]))`, AKHIR = String.raw`[\s.,;!?)]*$`;
const HARI = String.raw`(senin|selasa|rabu|kamis|jum['’]?at|sabtu|minggu|ahad)`, HARI_PENDEK = '(sen|sel|rab|kam|jum|sab|min)';
const NAMA_BULAN = '(jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|mrt|apr(?:il)?|mei|juni?|juli?|agu(?:stus)?|ags|agt|sept?(?:ember)?|okt(?:ober)?|nov(?:ember)?|nop(?:ember)?|des(?:ember)?)';
const BAGIAN = '(pagi|siang|sore|malam)', BULAN = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'];
const ANGKA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh'];
const keAngka = (s: string) => (/^\d/.test(s) ? Number(s) : ANGKA.indexOf(s.toLowerCase()));
const nomorHari = (s: string) => ['min', 'sen', 'sel', 'rab', 'kam', 'jum', 'sab'].indexOf(s.toLowerCase().replace('ahad', 'min').slice(0, 3));
const nomorBulan = (s: string) => BULAN.indexOf(s.toLowerCase().slice(0, 3).replace('mrt', 'mar').replace(/ag[st]/, 'agu').replace('nop', 'nov'));

/** Tanggal yang benar-benar ada, atau null untuk "31 Februari". */
function tanggalSah(t: number, b: number, h: number): Tanggal | null {
  const d = new Date(t, b, h);
  return h > 0 && d.getMonth() === ((b % 12) + 12) % 12 && d.getDate() === h ? keTanggal(d) : null;
}

function keJam(j: number, m: number, bagian: string): Jam | null {
  if (j > 24 || m > 59) return null;
  // "Jam 12 malam" dan "24.00" berarti akhir hari itu, bukan awalnya.
  if ((j === 24 && !m) || (j === 12 && bagian === 'malam')) return '23.59';
  if (j === 24) return null;
  const sore = (bagian === 'malam' && j >= 5) || (bagian === 'sore' && j >= 1) || (bagian === 'siang' && j >= 1 && j <= 4);
  return `${String(sore && j < 12 ? j + 12 : j).padStart(2, '0')}.${String(m).padStart(2, '0')}`;
}

type Cari = (hariIni: Tanggal, matkul: string | null) => Tanggal | null;
type Keadaan = { tanggal: Cari | null; hari: number | null; jam: [number, number] | null; /** Pasti jam walaupun harinya tidak ditulis. */ jamPasti: boolean; bagian: string; ulangi: boolean; data: DataJadwal; sekarang: Date; matkul: string | null };

/** Senin minggu depan. Seperti di kalender, hari Minggu masih termasuk minggu yang sedang berjalan. */
const seninDepan = (hariIni: Tanggal) => tambahHari(hariIni, 7 - ((keDate(hariIni).getDay() + 6) % 7));
const hariDepan = (hari: number): Cari => t => tambahHari(seninDepan(t), (hari + 6) % 7);
const hariTerdekat = (hari: number, mulai = 1): Cari => t => tambahHari(t, mulai + ((hari - keDate(t).getDay() - mulai + 14) % 7));

/** Kelas pertama di minggu depan. Kalau minggu itu diliburkan, tetap hari biasanya. */
const kelasMingguDepan = (k: Keadaan): Cari => (hariIni, matkul) => {
  const minggu = Array.from({ length: 7 }, (_, n) => tambahHari(seninDepan(hariIni), n));
  if (!matkul) return tambahHari(hariIni, 7);
  const hari = Math.min(...k.data.jadwal.filter(j => j.matkulId === matkul).map(j => (j.hari + 6) % 7));
  return minggu.find(t => kelasMatkul(k.data, matkul, t)) ?? (Number.isFinite(hari) ? minggu[hari] : tambahHari(hariIni, 7));
};

/** Kata yang biasa diikuti nomor, seperti "soal 3.15 dan 4.20" atau "ayat 2:55". Angka sesudahnya bukan jam. */
const PENOMORAN = new RegExp(String.raw`${AWAL}(?:(?:sub)?bab|sub|soal|no|nomor|nomer|hal|halaman|hlm|poin|pasal|ayat|surat|surah|qs|modul|latihan|gambar|tabel|lampiran|versi|ver|v|bagian|chapter|section|unit|skala|rasio|perbandingan|skor|nilai|ipk|harga|rp|level|episode|eps|slide)\.?\s*(?:[\d.:]+\s*(?:,|&|-|dan|sampai)\s*)*$`, 'i');

/**
 * Apakah angka tanpa kata "jam" pasti jam. "12:00" iya. Yang memakai titik juga dipakai untuk nomor dan versi ("Python 3.12"),
 * jadi hanya yang ditulis seperti jam: dua angka, dengan menit kelipatan lima atau 59.
 */
const pastiJam = (tulisan: string, depan: string) => /^(?:\d{1,2}:|\d{2}\.(?:\d[05]|59))/.test(tulisan) && !PENOMORAN.test(depan);

/** Tiap aturan membaca satu bagian di akhir kalimat. Hasil false berarti bagian itu dibiarkan jadi nama tugas. */
const ATURAN: [string, (k: Keadaan, m: RegExpMatchArray) => boolean][] = [
  [String.raw`(?:se)?tiap\s+(?:hari\s+)?(?:${HARI}|${HARI_PENDEK})`, (k, m) => {
    if (k.ulangi || k.tanggal) return false;
    k.ulangi = true;
    // "Tiap minggu" berarti seminggu sekali, sedangkan "tiap hari minggu" berarti hari Minggu.
    if (!/hari/i.test(m[0]) && /^minggu$/i.test(m[1] ?? '')) return true;
    k.tanggal = hariTerdekat(nomorHari(m[1] ?? m[2]));
    return true;
  }],
  [String.raw`(?:(?:se)?tiap\s+(?:minggu|pekan)|seminggu\s+sekali)`, k => !k.ulangi && (k.ulangi = true)],
  [String.raw`(?:(?:jam|pukul|pkl?\.?)\s*(\d{1,2})(?:[.:](\d{2}))?|(\d{1,2})[.:](\d{2}))(?:\s*(?:-|–|sampai|s\.?\/?d\.?)\s*\d{1,2}(?:[.:]\d{2})?)?\s*(?:wib|wita|wit)?(?:\s*${BAGIAN})?`, (k, m) => {
    const jam: [number, number] = [Number(m[1] ?? m[3]), Number(m[2] ?? m[4] ?? 0)], bagian = m[5]?.toLowerCase() ?? '';
    const jamPasti = m[1] !== undefined || pastiJam(m[0], m.input!.slice(0, m.index));
    // Yang tidak pasti hanya dibaca kalau ditulis sesudah tanggalnya, supaya "soal 3.15 besok" tidak ikut terbaca.
    if (k.jam || !keJam(...jam, bagian) || (!jamPasti && (k.tanggal || k.ulangi))) return false;
    Object.assign(k, { jam, jamPasti }, bagian && { bagian });
    return true;
  }],
  [String.raw`(?:(?:hari|malam|sore|siang|pagi)\s+ini|nanti\s+${BAGIAN})`, (k, m) => {
    if (k.tanggal) return false;
    k.bagian ||= (m[1] ?? m[0].match(/malam|sore|siang|pagi/i)?.[0] ?? '').toLowerCase();
    k.tanggal = t => t;
    return true;
  }],
  [String.raw`(besok|besuk|bsk|lusa)(?:\s+${BAGIAN})?`, (k, m) => {
    if (k.tanggal) return false;
    k.bagian ||= m[2]?.toLowerCase() ?? '';
    k.tanggal = t => tambahHari(t, /lusa/i.test(m[1]) ? 2 : 1);
    return true;
  }],
  [String.raw`(?:(\d{1,3}|${ANGKA.slice(1).join('|')})\s*|se)(hari|minggu|pekan|bulan)\s+lagi`, (k, m) => {
    const n = m[1] ? keAngka(m[1]) : 1;
    if (k.tanggal || n < 1) return false;
    k.tanggal = t => {
      if (!/bulan/i.test(m[2])) return tambahHari(t, /hari/i.test(m[2]) ? n : n * 7);
      const d = keDate(t), akhir = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
      return keTanggal(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), akhir)));
    };
    return true;
  }],
  [String.raw`(?:${HARI}\s+(?:(?:minggu|pekan)\s+)?depan|(?:minggu|pekan)\s+depan\s+(?:hari\s+)?${HARI})`, (k, m) => !k.tanggal && !!(k.tanggal = /^minggu$/i.test(m[1] ?? '') ? kelasMingguDepan(k) : hariDepan(nomorHari(m[1] ?? m[2])))],
  [String.raw`(?:minggu|pekan)\s+depan`, k => !k.tanggal && !!(k.tanggal = kelasMingguDepan(k))],
  [String.raw`(?:minggu|pekan)\s+ini`, k => {
    if (k.tanggal) return false;
    k.tanggal = (t, matkul) => {
      const minggu = tambahHari(seninDepan(t), -1), kelas = matkul && kelasBerikutnya(k.data, matkul, k.sekarang);
      return kelas && kelas.tanggal <= minggu ? kelas.tanggal : minggu;
    };
    return true;
  }],
  [String.raw`(?:(?:di|pas|saat|waktu|sebelum)\s+)?(?:kelas|pertemuan|kuliah)\s+(?:berikut(?:nya)?|selanjutnya|depan)|(?:pas|saat|sebelum)\s+kelas`, k => {
    const kelas = k.matkul && kelasBerikutnya(k.data, k.matkul, k.sekarang);
    if (k.tanggal || !kelas) return false;
    k.tanggal = () => kelas.tanggal;
    return true;
  }],
  [String.raw`${HARI}\s+ini`, (k, m) => !k.tanggal && !!(k.tanggal = hariTerdekat(nomorHari(m[1]), 0))],
  [String.raw`(\d{1,2})\s+${NAMA_BULAN}\.?(?:\s+(\d{4}))?`, (k, m) => tanggalAngka(k, Number(m[1]), nomorBulan(m[2]), m[3])],
  [String.raw`(\d{1,2})(?:/(\d{1,2})(?:/(\d{4}|\d{2}))?|-(\d{1,2})-(\d{4}|\d{2}))`, (k, m) => tanggalAngka(k, Number(m[1]), Number(m[2] ?? m[4]) - 1, m[3] ?? m[5])],
  [String.raw`(?:tanggal|tgl\.?)\s*(\d{1,2})`, (k, m) => {
    const kini = k.sekarang, h = Number(m[1]);
    if (k.tanggal || h < 1 || h > 31) return false;
    // Tanggal yang sudah lewat bulan ini berarti bulan depan. Bulan yang tidak punya tanggal itu dilewati.
    const sah = [0, 1, 2].map(n => tanggalSah(kini.getFullYear(), kini.getMonth() + n, h)).find(t => t && t >= keTanggal(kini));
    return !!sah && !!(k.tanggal = () => sah);
  }],
  [HARI, (k, m) => hariSaja(k, m[1])],
  // Singkatan tiga huruf bisa jadi kata biasa, jadi hanya dianggap hari kalau tanggal atau jamnya ikut ditulis.
  [HARI_PENDEK, (k, m) => (!!k.tanggal || !!k.jam) && hariSaja(k, m[1])],
];

/** "Senin 11 Januari": harinya sudah diwakili tanggalnya, jadi cukup dibuang dari nama. */
function hariSaja(k: Keadaan, hari: string) {
  if (k.hari !== null || (k.ulangi && k.tanggal)) return false;
  k.hari = nomorHari(hari);
  k.tanggal ??= hariTerdekat(k.hari);
  return true;
}

function tanggalAngka(k: Keadaan, h: number, b: number, tahun?: string) {
  if (k.tanggal || b < 0 || b > 11) return false;
  const kini = k.sekarang, t = tahun ? Number(tahun.length === 2 ? `20${tahun}` : tahun) : kini.getFullYear();
  const ini = tanggalSah(t, b, h), sah = !tahun && (!ini || ini < keTanggal(kini)) ? tanggalSah(t + 1, b, h) : ini;
  return !!sah && !!(k.tanggal = () => sah);
}

const PENGHUBUNG = new RegExp(String.raw`${AWAL}(?:deadline(?:nya)?|dl|di\s?kumpul(?:kan|in|i)?|kumpul(?:kan|in)?|pengumpulan(?:nya)?|paling\s+(?:lambat|telat)|maks(?:imal)?|max|sampai|sampe|sebelum|mulai|pada|di|hari|tanggal|tgl|untuk|utk|buat)${AKHIR}`, 'i');
const POLA = ATURAN.map(([pola, pakai]) => [new RegExp(`${AWAL}(?:${pola})${AKHIR}`, 'i'), pakai] as const);

/**
 * Membaca matkul, tanggal, dan jam dari tulisan seperti "laporan jarkom minggu depan".
 * Tanggal dan jam hanya dibaca di akhir kalimat. matkulDipilih: pilihan pengguna, mengalahkan yang tertulis di nama.
 */
export function bacaTugas(teks: string, data: DataJadwal, sekarang: Date, matkulDipilih?: string | null, bolehAngka = true): HasilBaca {
  const asli = teks.replace(/\s+/g, ' ').trim(), matkulId = matkulDipilih !== undefined ? matkulDipilih : cariMatkul(asli, data.matkul);
  const kosong: HasilBaca = { nama: asli, matkulId, tanggal: null, jam: null, ulangi: false }, hariIni = keTanggal(sekarang);
  const k: Keadaan = { tanggal: null, hari: null, jam: null, jamPasti: false, bagian: '', ulangi: false, data, sekarang, matkul: matkulId };
  let sisa = asli;
  for (let ada = true; ada;) {
    ada = false;
    for (const [pola, pakai] of POLA) {
      const m = sisa.match(pola);
      if (!m || (!bolehAngka && /^\d{1,2}[.:]/.test(m[0])) || !pakai(k, m)) continue;
      sisa = sisa.slice(0, m.index).trimEnd();
      ada = true;
      break;
    }
    const hubung = (k.tanggal || k.jam || k.ulangi) && sisa.match(PENGHUBUNG);
    if (hubung && sisa.slice(0, hubung.index).trim()) { sisa = sisa.slice(0, hubung.index).trimEnd(); ada = true; }
  }
  const nama = sisa.replace(/[\s,;:(/-]+$/, '');
  if (!nama || !(k.tanggal || k.jam || k.ulangi)) return kosong;
  // "Bab 3.15" bukan jam. Angka yang tidak pasti hanya dipakai kalau ada tanggalnya.
  if (k.jam && !k.jamPasti && !k.tanggal && !k.ulangi) return bacaTugas(teks, data, sekarang, matkulDipilih, false);

  let jam = k.jam && keJam(...k.jam, k.bagian), tanggal = k.tanggal?.(hariIni, matkulId) ?? null;
  const lewat = (t: Tanggal, j: Jam) => keDate(t, j) <= sekarang;
  if (!tanggal && k.ulangi) tanggal = (matkulId && kelasBerikutnya(data, matkulId, sekarang)?.tanggal) || tambahHari(hariIni, 7);
  if (!tanggal) tanggal = lewat(hariIni, jam!) ? tambahHari(hariIni, 1) : hariIni;
  // Tanpa jam, deadline di hari kelasnya berarti saat kelas mulai.
  if (!jam && k.bagian !== 'malam') { const mulai = matkulId && kelasMatkul(data, matkulId, tanggal)?.mulai; if (mulai && !lewat(tanggal, mulai)) jam = mulai; }
  return { nama, matkulId, tanggal, jam, ulangi: k.ulangi };
}

/** Yang ditunjukkan selagi menulis: matkul, deadline, dan apakah diulang. */
export function kepingTugas(teks: string, data: DataJadwal, sekarang: Date): string[] {
  const b = bacaTugas(teks, data, sekarang), hariIni = keTanggal(sekarang);
  const hari = b.tanggal && (b.tanggal === hariIni ? 'Hari ini' : b.tanggal === tambahHari(hariIni, 1) ? 'Besok' : tanggalPendek(keDate(b.tanggal)));
  return [data.matkul.find(m => m.id === b.matkulId)?.singkatan, hari && hari + (b.jam ? `, ${b.jam}` : ''), b.ulangi && 'Tiap minggu'].filter(t => !!t) as string[];
}
