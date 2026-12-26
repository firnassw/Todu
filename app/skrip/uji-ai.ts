/*
 * C1: menguji instruksi Gemini dengan soal asli, tanpa app dan tanpa server.
 *   node skrip/uji-ai.ts            semua soal di uji-ai/soal
 *   node skrip/uji-ai.ts --contoh   satu soal contoh, untuk memastikan key-nya jalan
 *   node skrip/uji-ai.ts spk makalah  hanya soal yang namanya memuat salah satu kata itu, supaya hemat jatah
 * Key dibaca dari uji-ai/kunci.txt, tidak pernah dicetak, dan foldernya tidak ikut disimpan di git.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bacaSoal, GagalAi, INSTRUKSI_BACA, pemanggil, POIN, susunLangkah, type Berkas, type Masukan } from '../supabase/functions/ai/pecah.ts';

const FOLDER = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'uji-ai'), SOAL = join(FOLDER, 'soal'), HASIL = join(FOLDER, 'hasil'), KUNCI = join(FOLDER, 'kunci.txt');
const JENIS: Record<string, string> = { '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic' };
const TULISAN = new Set(['.txt', '.md']);
/** Batas satu permintaan 20 MB, dan base64 membuat berkas sepertiga lebih besar. */
const PALING_BESAR = 14 * 1024 * 1024;

const TANDA_KUNCI = 'Hapus baris ini, lalu tempel API key Gemini di sini.';
for (const f of [SOAL, HASIL]) mkdirSync(f, { recursive: true });
if (!existsSync(KUNCI)) writeFileSync(KUNCI, TANDA_KUNCI);

const berhenti = (pesan: string): never => { console.error(pesan); process.exit(1); };
const kunci = readFileSync(KUNCI, 'utf8').replace(/^\ufeff/, '').trim();
if (!kunci || kunci === TANDA_KUNCI) berhenti(`API key belum diisi. Tempel di ${KUNCI}`);
if (/\s/.test(kunci)) berhenti(`Isi ${KUNCI} harus key-nya saja, satu baris tanpa spasi.`);

/** Satu berkas satu soal. Beberapa berkas untuk satu soal ditaruh dalam satu folder. */
function bacaBerkas(jalur: string): Masukan {
  const semua = statSync(jalur).isDirectory() ? readdirSync(jalur).sort().map(f => join(jalur, f)).filter(f => statSync(f).isFile()) : [jalur], berkas: Berkas[] = [], tulisan: string[] = [];
  let ukuran = 0;
  for (const f of semua) {
    const jenis = extname(f).toLowerCase();
    if (TULISAN.has(jenis)) { tulisan.push(readFileSync(f, 'utf8')); continue; }
    if (!JENIS[jenis]) throw new Error(`${basename(f)} belum bisa dibaca. Simpan dulu jadi PDF, foto, atau .txt.`);
    ukuran += statSync(f).size;
    berkas.push({ mime: JENIS[jenis], data: readFileSync(f).toString('base64') });
  }
  if (ukuran > PALING_BESAR) throw new Error(`Berkasnya ${Math.round(ukuran / 1048576)} MB, paling besar 14 MB.`);
  if (!berkas.length && !tulisan.join('').trim()) throw new Error('Isinya kosong.');
  return { nama: basename(jalur, statSync(jalur).isDirectory() ? '' : extname(jalur)), soal: tulisan.join('\n\n') || undefined, berkas };
}

const KATA = process.argv.slice(2).filter(k => !k.startsWith('--')).map(k => k.toLowerCase());
const CONTOH: Masukan = { nama: 'Projek akhir RKPL', soal: 'Bikin web pemesanan. Ada login, 5 tabel, dan fitur pesan. Dikumpulkan bareng laporan dan slide demo.' };
const daftar: [string, () => Masukan][] = process.argv.includes('--contoh') ? [['contoh', () => CONTOH]] : readdirSync(SOAL).filter(f => !f.startsWith('.') && (!KATA.length || KATA.some(k => f.toLowerCase().includes(k)))).sort().map(f => [f, () => bacaBerkas(join(SOAL, f))]);
if (!daftar.length) berhenti(`Belum ada soal. Taruh PDF, foto, atau .txt di ${SOAL}`);

const model = process.env.TODU_MODEL?.split(','), TANYA = { progres: 'Sudah sampai mana?', kelompok: 'Sendiri atau berkelompok?', dikumpulkan: 'Apa saja yang dikumpulkan?' };
/** Mencatat lama tiap panggilan, supaya kelihatan model mana yang penuh atau lambat. */
const ambil: typeof fetch = async (alamat, o) => {
  const mulai = Date.now(), p = JSON.parse(o?.body as string), nama = `${p.system_instruction === INSTRUKSI_BACA ? 'baca' : 'susun'} ${p.model}`, catat = (hasil: string | number) => console.error(`  ${nama}: ${hasil}, ${((Date.now() - mulai) / 1000).toFixed(1)} detik`);
  try { const r = await fetch(alamat, o); catat(r.status); return r; } catch (e) { catat(`${(e as Error).name} ${((e as Error).cause as { code?: string } | undefined)?.code ?? ''}`); throw e; }
};
let gagal = 0;
for (const [nama, bacaMasukan] of daftar) {
  let token = 0;
  const mulai = Date.now(), dipakai: string[] = [], panggil = pemanggil(kunci, { model, ambil, dijawab: (nama, n) => { token += n; dipakai.push(nama.replace('gemini-', '')); } });
  try {
    const m = bacaMasukan(), [baca, { hasil, masalah, sebelum }] = await Promise.all([bacaSoal(m, panggil), susunLangkah(m, panggil)]), semua = hasil.tahap.flatMap(t => t.langkah);
    const poin = semua.reduce((n, l) => n + POIN[l.ukuran], 0);
    const isi = [
      `# ${m.nama}`, '', `${semua.length} langkah, ${poin} poin. ${Math.round((Date.now() - mulai) / 1000)} detik, ${token} token, dijawab ${dipakai.join(', ')}.`, '',
      `**Yang harus dikumpulkan:** ${hasil.dikumpulkan.map((d, n) => `${n + 1}. ${d}`).join('; ')}`, '',
      `**Yang akan ditanyakan app:** ${baca.belumJelas.map(p => TANYA[p]).join(' ') || 'tidak ada'}`, '',
      ...hasil.tahap.flatMap(t => [`## ${t.nama}`, '', ...t.langkah.map(l => `- [ ] ${l.nama} (${l.ukuran}, untuk ${l.untuk.join(', ') || '-'})`), '']),
      `**Diperbaiki sekali karena:** ${sebelum.length ? sebelum.join(' ') : 'tidak perlu'}`, '', `**Masih melanggar aturan:** ${masalah.length ? masalah.join(' ') : 'tidak ada'}`, '',
    ].join('\n');
    writeFileSync(join(HASIL, `${m.nama}.md`), isi);
    console.log(`\n${isi}`);
  } catch (e) {
    gagal++;
    const saran = e instanceof GagalAi ? { 'key-salah': 'API key salah atau belum aktif. Key baru butuh sekitar satu menit.', 'jatah-habis': 'Jatah gratis hari ini habis. Coba lagi besok.', sibuk: 'Gemini sedang sibuk atau internetnya putus. Coba lagi sebentar.', ditolak: 'Gemini menolak isi soal ini.', rusak: 'Jawaban Gemini tidak bisa dipakai.' }[e.jenis] : '';
    console.error(`\n${nama}: ${saran} (${e instanceof Error ? e.message : e})`);
    // Kesalahan ini akan sama untuk soal berikutnya, jadi tidak perlu dicoba semua.
    if (e instanceof GagalAi && ['key-salah', 'jatah-habis'].includes(e.jenis)) break;
  }
}
process.exit(gagal ? 1 : 0);
