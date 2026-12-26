import { bacaTugas, cariMatkul, type HasilBaca } from './bacaTugas';
import type { DataJadwal } from './kelas';
import { rapikanLink } from './tugas';

/** isi: pesannya tanpa nama pengirim dan jam kirim. catatan: diisi kalau pesannya memuat lebih dari nama dan deadline. */
export type HasilPesan = HasilBaca & { link: string; catatan: string; isi: string };

/* Merapikan pesan */

/** "[26/12, 11.20] Budi: " di depan tiap pesan, kalau yang dibagikan beberapa pesan sekaligus. */
const PENGIRIM = /^\[?(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?,?\s+(\d{1,2})[.:](\d{2})(?:[.:]\d{2})?(?:\s*([ap])m)?\]?\s*(?:-\s*)?[^:\n]{1,60}:\s*/i;
const LINK = /(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:[a-z\d-]+\.)+(?:id|com|net|org|ly|me|gle|app|io|edu)\/[^\s<>"']*/gi;

/** Kapan pesannya dikirim, karena "besok" di pesan kemarin berarti hari ini. Urutan hari dan bulannya tergantung bahasa HP. */
function waktuKirim(m: RegExpMatchArray, sekarang: Date): Date | null {
  const [a, b] = [Number(m[1]), Number(m[2])], tahun = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : null, jam = (Number(m[4]) % (m[6] ? 12 : 24)) + (m[6]?.toLowerCase() === 'p' ? 12 : 0);
  return [[a, b], [b, a]].flatMap(([h, bln]) => [sekarang.getFullYear(), sekarang.getFullYear() - 1].map(t => new Date(tahun ?? t, bln - 1, h, jam, Number(m[5]))).filter(d => d.getMonth() === bln - 1 && d.getDate() === h))
    .filter(d => d.getTime() <= sekarang.getTime() + 6e4).sort((x, y) => y.getTime() - x.getTime())[0] ?? null;
}

const rapikan = (s: string) => s.replace(/\p{Extended_Pictographic}|[\u200d\u200e\u200f\ufe0f]|[\u{1F3FB}-\u{1F3FF}]/gu, ' ').replace(/[*~`]/g, '').replace(/(^|\s)_+|_+(?=\s|[.,!?]|$)/g, '$1').replace(/[()[\]"“”]/g, ' ').replace(/\s+/g, ' ').trim();

/** Per kalimat. Titik di singkatan ("pkl. 12.30") bukan akhir kalimat. */
const kalimat = (teks: string) => teks.split(/\n+/).flatMap(b => b.replace(/^\s*(?:[-•▪–]|\d{1,2}[.)])\s+/, '').split(/(?<=[!?])\s+|(?<=(?:[^\s.]{4,}|\bya|\d[.:]\d\d)\.)\s+(?=\D)|;\s+/)).map(rapikan).filter(Boolean);

/* Nama tugas */

const SALAM = new RegExp(String.raw`^(?:(?:ha?lo+|hai+|hay|hi|hello|guys?|gaes|gais|gess?|gengs?|rek|cuy|bro|sis|teman(?:[\s-]*teman)?|temen(?:[\s-]*temen)?|kawan(?:[\s-]*kawan)?|semua(?:nya)?|all|kak|mas|mbak|min|ass?alamu?['’]?\s*['’]?alaikum|wr\.?|wb\.?|selamat\s+(?:pagi|siang|sore|malam)|pagi|siang|sore|malam|permisi|punten|maaf|mohon\s+(?:maaf|izin|perhatian(?:nya)?)|(?:izin|ijin)\s+(?:info|share|menginfokan|mengingatkan|meneruskan)|sekadar|sekedar|cuma|cm|mau|info(?:rmasi|nya)?|pengumuman|reminder|pengingat|mengingatkan|ngingetin|ingat|inget|fyi|btw|note|nb|jangan\s+lupa|jgn\s+lupa|(?:dari|kata)\s+(?:pak|bu|bapak|ibu)\s+\p{L}+|bahwa|ada|itu|ini|jadi|nah|oh|oiya|eh|oke?|ok|ya+|ygy|yang|untuk|utk|buat\s+(?:matkul|mk|mata\s+kuliah|kelas|yang)|di\s?kumpul(?:kan|in)?|kumpul(?:kan|in)?|pengumpulan(?:nya)?|nanti|deadline(?:nya)?)(?=[\s,:!.-]|$)[\s,:!.-]*)+`, 'iu');
const PENUTUP = new RegExp(String.raw`(?:(?:^|[\s,.!:-]+)(?:(?:(?:di\s?)?kumpul(?:kan|in)?|submit|upload|unggah)\s+(?:di|ke|via|lewat|melalui)\s+[\p{L}\d]+|(?:di|ke|via|lewat|melalui)\s+(?:spada|g-?form|google\s+\p{L}+|g-?drive|drive|classroom|e-?learning|email|wa|link|sini)|di\s?(?:undur|perpanjang|ganti|pindah|maju)(?:kan|in)?|jadi|ya+h?|guys?|gaes|gais|gess?|rek|cuy|bro|teman(?:[\s-]*teman)?|temen(?:[\s-]*temen)?|semua(?:nya)?|all|makasih?|thanks|thank\s+you|thx|tengkyu|terima\s*kasih|trims|tq|dong|deh|sih|kok|nih|lho|loh|yuk|ygy|(?:wkwk|haha|hehe)\w*|semangat|tolong|mohon|(?:jangan|jgn)\s+(?:sampai\s+)?(?:lupa|telat)|paling\s+lambat|maks(?:imal)?|deadline(?:nya)?|di\s?kumpul(?:kan|in)?|kumpul(?:kan|in)?|pengumpulan(?:nya)?|di|ke|pada|via|lewat|melalui|sampai|sampe|sebelum|link(?:nya)?|dan|untuk|adalah|yaitu)(?=[\s,.!:;-]|$))+[\s,.!:;-]*$`, 'iu');
const KATA_TUGAS = /(?:^|[^\p{L}])(?:tugas|laporan|kuis|quiz|makalah|paper|resume|ringkasan|rangkum\p{L}*|essay|esai|ppt|presentasi|slide|proposal|projek|project|proyek|review|jurnal|latihan|soal|prak(?:tikum)?|pre-?test|post-?test|responsi|ujian|uts|uas|kerjakan|kerjain|buat|bikin|baca|(?:di)?kumpul\p{L}*|submit|upload|unggah|revisi|video|poster|modul|deadline|hafal\p{L}*|isi|mengisi|membuat|(?:me)?ngerjakan|mengerjakan|(?:meny)?usun|susun|(?:men)?ulis|tulis|jawab|menjawab|lengkapi|melengkapi|cari|mencari|merangkum|analisis|menganalisis|observasi|wawancara|kuesioner)(?![\p{L}])/iu;
/** Kalimat yang memang menyebut batas pengumpulan, jadi tanggalnya lebih dipercaya daripada tanggal lain di pesan yang sama. */
const TENGGAT = /(?:^|[^\p{L}])(?:deadline\p{L}*|dl|(?:di\s?)?kumpul\p{L}*|pengumpulan\p{L}*|submit|upload|paling\s+(?:lambat|telat)|maks(?:imal)?|batas|sebelum|sampai|diundur|diperpanjang)(?![\p{L}])/iu;
/** Kata yang belum menjelaskan tugasnya apa. */
const UMUM = new Set(['tugas', 'tugasnya', 'deadline', 'individu', 'kelompok', 'matkul', 'mk', 'kuliah', 'mata', 'kelas', 'nama', 'judul', 'minggu', 'ini', 'baru', 'buat', 'untuk', 'yang', 'dikumpulkan', 'dikumpul', 'kumpul', 'info', 'materi']);

const kataDari = (s: string) => s.split(/[^\p{L}\d]+/u).filter(Boolean);
const besar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Nama matkul dibuang kalau sisanya masih jelas, karena matkulnya sudah tampil sendiri. "Laporan AHP SPK" jadi "Laporan AHP", tetapi "Laporan jarkom" tetap. */
function tanpaMatkul(nama: string, sebutan: string[]) {
  for (const s of sebutan) {
    const pola = new RegExp(String.raw`(?:^|\s)(?:(?:matkul|mk|mata\s+kuliah)\s+)?${s.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&').replace(/\s+/g, String.raw`\s+`)}(?=[\s,:]|$)`, 'iu'), sisa = nama.replace(pola, ' ').replace(/\s+/g, ' ').trim();
    if (sisa !== nama && kataDari(sisa).filter(k => !UMUM.has(k.toLowerCase())).length >= 2) return sisa;
  }
  return nama;
}

function bersihkan(s: string, sebutan: string[]) {
  let nama = s.replace(SALAM, '').replace(PENUTUP, '');
  // "Tugas SPK: laporan AHP" dan "Nama tugas: laporan AHP" cukup bagian kanannya.
  const label = nama.match(/^([^:]{1,40}):\s*(.+)$/), matkul = new Set(sebutan.flatMap(kataDari).map(k => k.toLowerCase()));
  if (label && kataDari(label[1]).every(k => UMUM.has(k.toLowerCase()) || matkul.has(k.toLowerCase()) || /^\d+$/.test(k))) nama = label[2].replace(SALAM, '');
  nama = tanpaMatkul(nama.replace(PENUTUP, ''), sebutan).replace(/^[\s,:;.!-]+|[\s,:;.!-]+$/g, '');
  if (nama.length > 70) {
    const jeda = nama.slice(12).search(/[,;]|\s(?:yang|dengan|karena|minimal|maksimal|lalu|kemudian|serta)\s/i);
    nama = jeda >= 0 && jeda < 58 ? nama.slice(0, jeda + 12) : nama.slice(0, 70).replace(/\s+\S*$/, '');
  }
  return besar(nama);
}

/* Deadline */

/** Bagian kalimat yang berisi tanggal, di mana pun letaknya. Yang dipakai yang paling panjang, jadi "Rabu 12.30" tidak terbaca "Rabu" saja. */
function cariKapan(kata: string[], data: DataJadwal, sekarang: Date, matkul: string | null) {
  for (let n = Math.min(10, kata.length); n > 0; n--) for (let s = 0; s + n <= kata.length; s++) {
    const b = bacaTugas(`Tugas ${kata.slice(s, s + n).join(' ').replace(/malem/gi, 'malam')}`, data, sekarang, matkul);
    if (b.nama === 'Tugas' && b.tanggal) return { dari: s, sampai: s + n, hasil: b };
  }
  return null;
}

/** Membaca pesan grup jadi draf tugas. Hasilnya selalu dicek pengguna dulu, jadi lebih baik menebak daripada kosong. */
export function bacaPesan(pesan: string, data: DataJadwal, sekarang: Date): HasilPesan {
  let kirim: Date | null = null;
  const isi = pesan.replace(/\r/g, '').split('\n').map(b => { const m = b.replace(/^\u200e+/, '').match(PENGIRIM); if (m) kirim ??= waktuKirim(m, sekarang); return m ? b.replace(/^\u200e+/, '').slice(m[0].length) : b; }).join('\n').trim();
  const link = (isi.match(LINK) ?? []).map(l => rapikanLink(l.replace(/[.,;:!?)\]]+$/, ''))).find(l => l) ?? '';
  const bagian = kalimat(isi.replace(LINK, ' ')), matkulId = cariMatkul(bagian.join(' '), data.matkul), m = data.matkul.find(m => m.id === matkulId), sebutan = m ? [m.nama, m.singkatan] : [];
  const calon = bagian.map((teks, n) => {
    const kata = teks.split(' '), kapan = cariKapan(kata, data, kirim ?? sekarang, matkulId), nama = bersihkan(kapan ? [...kata.slice(0, kapan.dari), ...kata.slice(kapan.sampai)].join(' ') : teks, sebutan);
    const isiNama = kataDari(nama.toLowerCase()), khusus = isiNama.some(k => !UMUM.has(k) && !sebutan.some(s => kataDari(s.toLowerCase()).includes(k)));
    return { nama, kapan, n, nilai: !isiNama.some(k => /\p{L}{2}/u.test(k)) ? -1 : (KATA_TUGAS.test(teks) ? 2 : 0) + (khusus ? 2 : 0) + (kapan ? 1 : 0) };
  });
  const utama = calon.filter(c => c.nilai >= 0).sort((a, b) => b.nilai - a.nilai || a.n - b.n)[0];
  const yakin = (c: (typeof calon)[number]) => (TENGGAT.test(bagian[c.n]) ? 4 : 0) + (c.kapan!.hasil.jam ? 1 : 0) + (c === utama ? 2 : 0);
  const kapan = calon.filter(c => c.kapan).sort((a, b) => yakin(b) - yakin(a) || a.n - b.n)[0]?.kapan;
  const lebih = calon.filter(c => c !== utama && c.nilai > 0 && !(c.kapan && c.nilai < 3)).length > 0;
  return { nama: utama?.nama ?? '', matkulId, tanggal: kapan?.hasil.tanggal ?? null, jam: kapan?.hasil.jam ?? null, ulangi: !!kapan?.hasil.ulangi, link, isi, catatan: lebih ? isi.slice(0, 4000) : '' };
}
