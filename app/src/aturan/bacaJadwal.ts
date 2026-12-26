import type { Jam } from './waktu';

/** Satu pertemuan mingguan hasil baca. Yang null belum terbaca dan harus dilengkapi pengguna. */
export type BarisJadwal = { nama: string; hari: number | null; mulai: Jam | null; selesai: Jam | null; ruang: string; asal: string };

const HARI: [RegExp, number][] = [[/^(senin|monday)/i, 1], [/^(selasa|tuesday)/i, 2], [/^(rabu|wednesday)/i, 3], [/^(kamis|thursday)/i, 4], [/^(jum\W?at|friday)/i, 5], [/^(sabtu|saturday)/i, 6], [/^sen/i, 1], [/^sel/i, 2], [/^rab/i, 3], [/^kam/i, 4], [/^jum/i, 5], [/^sab/i, 6]];
const JAM = String.raw`(?:[01]?\d|2[0-3])[.:][0-5]\d(?:[.:][0-5]\d)?`;
// Singkatan hari hanya dianggap hari kalau berdiri sendiri atau diikuti jam, supaya "Sel" di nama matkul tidak ikut terbaca.
const POLA_HARI = /\b(?:senin|selasa|rabu|kamis|jum\W?at|sabtu|monday|tuesday|wednesday|thursday|friday|saturday)\b|(?<=^|[\t\n\s])(?:sen|sel|rab|kam|jum|sab)\b(?=[.,:/\s-]*(?:[\t\n]|$|\d{1,2}[.:]\d))/gi;
const POLA_RENTANG = new RegExp(String.raw`(${JAM})\s*(?:wib|wita|wit)?\s*(?:-|–|—|~|s\s*[./]?\s*d\.?|sampai|hingga|to)\s*(${JAM})\s*(?:wib|wita|wit)?`, 'gi');
const POLA_JAM = new RegExp(String.raw`\b${JAM}\b`, 'g');
const KATA_RUANG = /\b(patt|lab|laboratorium|ruang|ruangan|gedung|gd|aula|studio|online|daring|zoom|room)\b/i;
const RUANG = /\b(patt|lab|laboratorium|ruang|ruangan|gedung|gd|aula|studio|online|daring|zoom|room|r)\b[\s.]?|^(?=.*\d)[A-Z]{1,5}[-. ]?[IVX\d][\w.\- ]{0,14}$/i;
const DOSEN = /\b(dr|prof|ir|drs|dra|s\.?t|s\.?kom|m\.?kom|m\.?t|m\.?cs|m\.?sc|m\.?eng|m\.?si|s\.?si|ph\.?d)\b\.?(?:,|\s|$)/i;
const KODE = /^(?=.*\d)[A-Z\d][A-Z\d\-./]{2,14}$/i;

type Kolom = 'nama' | 'jadwal' | 'ruang' | 'mulai' | 'selesai' | 'abaikan';
const JUDUL_KOLOM: [RegExp, Kolom][] = [
  [/^(kode|no\.?$|nomor|sks|kls|kelas(?!\s*\/\s*ruang)|dosen|pengampu|pengajar|semester|smt|sifat|status|kuota|w\/p|paket|aksi)/i, 'abaikan'],
  [/mata\s*-?\s*kuliah|matkul|makul|nama\s*mk|^mk$|^nama$|course/i, 'nama'],
  [/mulai|^start/i, 'mulai'], [/selesai|berakhir|^end/i, 'selesai'],
  [/^(ruang|lokasi|tempat|kelas\s*\/\s*ruang|room)/i, 'ruang'], [/hari|jam|waktu|pukul|jadwal|^day|^time/i, 'jadwal'],
];

const rapi = (s: string) => s.replace(/[^\S\n\t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
const keJam = (s: string): Jam => { const [j, m] = s.split(/[.:]/); return `${j.padStart(2, '0')}.${m}`; };
const keHari = (s: string) => HARI.find(([pola]) => pola.test(s))![1];

/** Tabel dari teks polos: kolom dipisah tab, dua spasi, atau garis tegak. */
export function tabelDariTeks(teks: string): string[][] {
  const baris = teks.replace(/\r/g, '').split('\n').filter(b => b.trim());
  const sel = baris.map(b => (b.includes('\t') ? b.split('\t') : b.split(/\s*\|\s*|\s{2,}/)).map(rapi));
  const nomor = (s: string[]) => /^\d{1,2}[.)]?$/.test(s[0]);

  // Isi sel yang punya baris baru ikut terpotong saat disalin. Kalau tabelnya bernomor, potongannya disambung lagi.
  if (sel.filter(nomor).length >= 2) {
    const awal = sel.findIndex(nomor), hasil = sel.slice(0, awal);
    for (const s of sel.slice(awal)) {
      if (nomor(s)) hasil.push([...s]);
      else { const akhir = hasil.at(-1)!; akhir[akhir.length - 1] += `\n${s[0]}`; akhir.push(...s.slice(1)); }
    }
    return hasil;
  }

  // Salinan dari HP kadang menaruh tiap sel di barisnya sendiri. Baris baru dimulai setelah hari, jam, dan ruangnya lengkap.
  if (sel.length >= 6 && sel.every(s => s.length === 1) && !sel.some(([s]) => sebelumJadwal(s) && adaJam(s))) {
    const hasil: string[][] = [];
    for (const [s] of sel) {
      const kini = hasil.at(-1), isi = kini?.join('\t') ?? '';
      if (!kini || (adaJam(isi) && adaHari(isi) && !adaJam(s) && !adaHari(s) && !(RUANG.test(s) && !kini.slice(1).some(k => RUANG.test(k))))) hasil.push([s]);
      else kini.push(s);
    }
    return hasil;
  }
  return sel;
}

const adaJam = (s: string) => (s.match(POLA_JAM)?.length ?? 0) > 0;
const adaHari = (s: string) => s.search(POLA_HARI) >= 0;
const awalJadwal = (s: string) => { const n = [s.search(POLA_HARI), s.search(POLA_JAM)].filter(n => n >= 0); return n.length ? Math.min(...n) : -1; };
const sebelumJadwal = (s: string) => (awalJadwal(s) > 0 ? s.slice(0, awalJadwal(s)).replace(/[\s,;:(/-]+$/, '') : '');

export function bacaJadwal(tabel: string[][]): BarisJadwal[] {
  const hasil: BarisJadwal[] = [];
  let kolom: Kolom[] | null = null, nomorNama = -1, namaTerakhir = '';

  for (const [y, mentah] of tabel.entries()) {
    const sel = mentah.map(rapi);
    const dikenal = sel.map(s => (s.length <= 30 ? JUDUL_KOLOM.find(([pola]) => pola.test(s))?.[1] : undefined));
    if (!sel.some(adaJam) && !sel.some(adaHari) && dikenal.filter(Boolean).length >= 2) { kolom = dikenal.map(k => k ?? 'abaikan'); nomorNama = cariKolomNama(kolom, tabel.slice(y + 1)); continue; }

    const isi = (k: Kolom) => (kolom ? sel.filter((_, n) => kolom![n] === k) : []);
    const adaJudul = nomorNama >= 0 && sel.length > nomorNama;
    const selNama = adaJudul ? sel[nomorNama] : cariNama(sel);
    const jadwal = sel.filter((s, n) => (adaJudul ? kolom![n] !== 'abaikan' && kolom![n] !== 'nama' && n !== nomorNama : s !== selNama || awalJadwal(s) >= 0));
    const pertemuan = bacaPertemuan(jadwal);
    const nama = rapikanNama(adaJudul ? selNama : tanpaJadwal(selNama));

    if (!pertemuan.length) {
      // Baris tanpa hari dan jam hanya dianggap matkul kalau letaknya jelas di kolom nama.
      if (!adaJudul || !nama || sel.filter(Boolean).length < 3 || /^(total|jumlah)/i.test(sel.find(Boolean)!)) continue;
      pertemuan.push({ hari: null, mulai: null, selesai: null, ruang: '' });
    }
    if (nama) namaTerakhir = nama;
    if (!namaTerakhir) continue;

    const ruangKolom = isi('ruang')[0]?.split(/\n|;/).map(r => r.trim()).filter(Boolean) ?? [];
    pertemuan.forEach((p, n) => {
      const ruang = ruangKolom.length === pertemuan.length ? ruangKolom[n] : ruangKolom.join(', ');
      const baru = { ...p, nama: namaTerakhir, ruang: rapikanRuang(ruang || p.ruang), asal: sel.filter(Boolean).join('   ').replace(/\n/g, ' ') };
      if (!hasil.some(h => h.nama === baru.nama && h.hari === baru.hari && h.mulai === baru.mulai && h.hari !== null)) hasil.push(baru);
    });
  }
  return hasil;
}

type Pertemuan = Pick<BarisJadwal, 'hari' | 'mulai' | 'selesai' | 'ruang'>;

function bacaPertemuan(sel: string[]): Pertemuan[] {
  const teks = sel.join('\t');
  let hari = [...teks.matchAll(POLA_HARI)].map(m => keHari(m[0]));
  const rentang = [...teks.matchAll(POLA_RENTANG)].map(m => ({ mulai: keJam(m[1]), selesai: keJam(m[2]), akhir: m.index + m[0].length }));
  if (!rentang.length) {
    // Jam mulai dan selesai ada di kolom terpisah, atau hanya jam mulainya yang ada.
    const jam = [...teks.matchAll(POLA_JAM)];
    for (let n = 0; n < jam.length; n += 2) rentang.push({ mulai: keJam(jam[n][0]), selesai: jam[n + 1] ? keJam(jam[n + 1][0]) : '', akhir: (jam[n + 1] ?? jam[n]).index + (jam[n + 1] ?? jam[n])[0].length });
  }
  const unik = [...new Set(hari)];
  if (hari.length > rentang.length && unik.length <= Math.max(1, rentang.length)) hari = unik;

  const jumlah = Math.max(hari.length, rentang.length);
  const batas = [...teks.matchAll(POLA_HARI), ...teks.matchAll(POLA_RENTANG)].map(m => m.index).sort((a, b) => a - b);
  return Array.from({ length: jumlah }, (_, n) => {
    const r = rentang.length === 1 ? rentang[0] : rentang[n];
    const wajar = r && r.selesai && r.mulai < r.selesai;
    // Ruang biasanya tertulis tepat setelah jamnya, sebelum hari atau jam berikutnya.
    const sesudah = r ? teks.slice(r.akhir, batas.find(b => b >= r.akhir)).split('\t') : [''];
    const dekat = sesudah[0].replace(/^[\s,;:/()-]+|[\s,;:/()-]+$/g, '').split('\n')[0];
    return {
      hari: (hari.length === 1 ? hari[0] : hari[n]) ?? null,
      mulai: r?.mulai ?? null, selesai: wajar ? r.selesai : null,
      ruang: dekat || sesudah.slice(1).find(s => RUANG.test(s) && !DOSEN.test(s)) || sel.find(s => mungkinRuang(s) && !adaJam(s) && !adaHari(s)) || '',
    };
  });
}

/** Kode matkul seperti "IF-121" bentuknya mirip ruang, jadi hanya diterima kalau ada kata penandanya. */
const mungkinRuang = (s: string) => RUANG.test(s) && !DOSEN.test(s) && (KATA_RUANG.test(s) ? /\d|lab|online|daring|aula|studio/i.test(s) : !KODE.test(s));

const tanpaJadwal = (s: string) => (awalJadwal(s) > 0 ? sebelumJadwal(s) : s);

/** Berisi kata, bukan nomor, kode (termasuk kode kelas seperti "SI21"), atau dosen. */
const miripNama = (s: string) => { const n = rapikanNama(s); return /[a-z]{2}/i.test(n) && !DOSEN.test(s) && !KODE.test(n) && !/^\d+\s*sks$/i.test(n); };

/** Tanpa judul kolom: sel pertama yang isinya mirip nama dan tidak diawali jadwal. */
const cariNama = (sel: string[]) => sel.find(s => awalJadwal(s) !== 0 && miripNama(tanpaJadwal(s))) ?? '';

/**
 * Judul "Mata Kuliah" kadang berada di atas kolom kode atau kelas, jadi isinya diperiksa juga.
 * Kalau isinya bukan nama, atau sama di semua baris, dipakai kolom terdekat yang isinya memang nama.
 */
function cariKolomNama(kolom: Kolom[], sisa: string[][]) {
  const awal = kolom.indexOf('nama'), baris = sisa.filter(b => b.some(adaJam) || b.some(adaHari)).map(b => b.map(rapi));
  const nilai = (n: number) => baris.map(b => b[n] ?? '').filter(Boolean), beda = (n: number) => new Set(nilai(n)).size;
  const nama = (n: number) => nilai(n).filter(s => miripNama(s) && awalJadwal(s) < 0 && !KATA_RUANG.test(s)).length;
  if (awal < 0 || !nilai(awal).length) return awal;
  if (nilai(awal).filter(miripNama).length * 2 >= nilai(awal).length && !(nilai(awal).length >= 4 && beda(awal) === 1)) return awal;

  const jarak = (n: number) => (kolom[n] === 'nama' ? 0 : 100) + Math.abs(n - awal) * 2 - (n > awal ? 1 : 0);
  return Array.from({ length: Math.max(...baris.map(b => b.length)) }, (_, n) => n)
    .filter(n => n !== awal && ['nama', 'abaikan', undefined].includes(kolom[n]) && nama(n) >= baris.length * 0.7 && beda(n) * 2 >= baris.length)
    .sort((a, b) => jarak(a) - jarak(b))[0] ?? awal;
}

const KATA_SAMBUNG = new Set(['dan', 'di', 'ke', 'dari', 'untuk', 'dengan', 'pada', 'yang', 'and', 'of', 'the', 'for', 'in']);
const ROMAWI = /^(?=.)(x{0,2}(ix|iv|v?i{0,3}))$/i;

export function rapikanNama(nama: string) {
  let n = nama.replace(/\s+/g, ' ').replace(/^\d{1,2}[.)]?\s+(?=\D)/, '');
  const [kode, ...sisa] = n.split(/\s+-\s+|\s+/);
  if (sisa.length && /\d/.test(kode) && KODE.test(kode)) n = n.slice(kode.length).replace(/^[\s:-]+/, '');
  n = n.replace(/[([]?\s*\d\s*sks\s*[)\]]?/i, '').replace(/\s*[([](?:kelas\s*)?[A-Z]{0,3}[-\s]?[A-Z\d]{1,2}[)\]]$/i, '').replace(/[\s,;:-]+$/, '').trim();
  if (n.length <= 5 || n !== n.toUpperCase()) return n;
  // Web kampus sering menulis semuanya dengan huruf besar.
  return n.split(' ').map((k, i) => (ROMAWI.test(k) || !/[AEIOU]/.test(k) ? k : i && KATA_SAMBUNG.has(k.toLowerCase()) ? k.toLowerCase() : k[0] + k.slice(1).toLowerCase())).join(' ');
}

export const rapikanRuang = (r: string) => r.replace(/\s+/g, ' ').replace(/^(ruangan|ruang|r\.)\s*:?\s*(?=\S)/i, '').replace(/^[\s,;:-]+|[\s,;:-]+$/g, '');

/* Hasil baca Gemini */

const BARIS_PRIBADI = /\bnama(?:\s+mahasiswa)?\s*:|\b(?:nim|npm|nrp|dosen\s+(?:wali|pa|pembimbing)|telepon|no\.?\s*hp|e-?mail|alamat)\b/i;
/** Baris data diri di sekitar tabel dan nomor yang panjang dibuang sebelum teksnya dikirim. */
export const tanpaDataPribadi = (teks: string) => teks.split('\n').filter(b => !BARIS_PRIBADI.test(b) || adaJam(b)).join('\n').replace(/\d{8,}/g, '[nomor]').replace(/\S+@\S+\.\S+/g, '[email]');

const kunciNama = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]/gu, '');
const namaSama = (a: string, b: string) => [a, singkatNama(a)].some(x => [b, singkatNama(b)].some(y => kunciNama(x) === kunciNama(y)));
const utuh = (b: BarisJadwal) => !!b.nama && b.hari !== null && !!b.mulai && !!b.selesai && b.mulai < b.selesai;

/**
 * Melengkapi hasil baca biasa dengan hasil Gemini. Yang sudah terbaca tidak pernah diganti, hanya bagian yang kosong yang diisi.
 * Kelas yang sama sekali belum ada ikut ditambahkan kalau isinya lengkap.
 */
export function gabungJadwal<T extends BarisJadwal>(lama: T[], ai: BarisJadwal[]): { baris: (T | BarisJadwal)[]; terisi: number; baru: number } {
  const cocok = (l: BarisJadwal, b: BarisJadwal) => (!l.nama || namaSama(l.nama, b.nama)) && (l.hari === null || b.hari === null || l.hari === b.hari) && (!l.mulai || !b.mulai || l.mulai === b.mulai);
  const semua = ai.map(b => ({ ...b, nama: rapikanNama(b.nama), ruang: rapikanRuang(b.ruang) })), dipakai = new Set<BarisJadwal>();
  // Baris yang terpotong di tepi satu screenshot biasanya utuh di screenshot berikutnya.
  const dari = semua.filter((b, n) => (utuh(b) ? !semua.slice(0, n).some(x => utuh(x) && cocok(b, x)) : !semua.some(x => x !== b && utuh(x) && cocok(b, x))));
  for (const l of lama.filter(utuh)) for (const b of dari) if (b.hari === l.hari && (b.mulai === l.mulai || (namaSama(l.nama, b.nama) && !b.mulai))) dipakai.add(b);
  let terisi = 0;
  const baris: (T | BarisJadwal)[] = lama.map(l => {
    if (utuh(l)) return l;
    const b = dari.find(b => !dipakai.has(b) && cocok(l, b) && (l.nama || (l.hari !== null && l.mulai)));
    if (!b) return l;
    const isi = { ...l, nama: l.nama || b.nama, hari: l.hari ?? b.hari, mulai: l.mulai ?? b.mulai, selesai: l.selesai ?? b.selesai, ruang: l.ruang || b.ruang };
    if (isi.mulai && isi.selesai && isi.mulai >= isi.selesai) return l;
    dipakai.add(b);
    if (utuh(isi)) terisi++;
    return isi;
  });
  const baru = dari.filter(b => !dipakai.has(b) && (!lama.length || (utuh(b) && !lama.some(l => !utuh(l) && namaSama(l.nama, b.nama)))));
  return { baris: [...baris, ...baru], terisi, baru: baru.length };
}

/** "Jaringan Komputer" jadi "Jarkom", "Interaksi Manusia dan Komputer" jadi "IMK". Bisa diganti di Ubah matkul. */
export function singkatNama(nama: string): string {
  const praktikum = nama.match(/^(?:praktikum|prak\.?|praktek|praktik)\s+(.+)/i);
  if (praktikum) return `Prak ${singkatNama(praktikum[1])}`;
  const kata = nama.split(/[^\p{L}\d]+/u).filter(k => k && !KATA_SAMBUNG.has(k.toLowerCase()));
  const akhir = kata.at(-1) ?? '';
  if (kata.length > 1 && (/^\d+$/.test(akhir) || ROMAWI.test(akhir))) return `${singkatNama(kata.slice(0, -1).join(' '))} ${akhir}`;
  if (kata.length <= 1) return nama.length <= 12 ? nama : nama.slice(0, 8);
  if (kata.length === 2) return kata[0].slice(0, 3) + kata[1].slice(0, 3).toLowerCase();
  return kata.map(k => k[0].toUpperCase()).join('');
}
