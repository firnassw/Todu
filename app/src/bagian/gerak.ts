import { flushSync } from 'react-dom';
import { aktorDari, semuaAktor, type Aktor } from './batu3d';

/** Pengguna meminta gerak dikurangi di pengaturan HP atau laptopnya. */
export const diam = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

type Peralihan = { ready: Promise<void>; finished: Promise<void> };

/** Isi lama memudar dan isi baru muncul. Browser lama langsung berganti tanpa gerak. */
export function gantiLayar(perbarui: () => void, sesudah: () => void) {
  const jalankan = () => { flushSync(perbarui); sesudah(); };
  const mulai = (document as Document & { startViewTransition?: (kerja: () => void) => Peralihan }).startViewTransition?.bind(document);
  if (!mulai || document.hidden) return jalankan();
  const p = mulai(jalankan);
  // Ditolak kalau pengguna sudah pindah lagi sebelum selesai. Layarnya tetap berganti.
  p.ready.catch(() => {});
  p.finished.catch(() => {});
}

const acak = (dari: number, sampai: number) => dari + Math.random() * (sampai - dari);
const terlihat = (e: Element) => { const k = e.getBoundingClientRect(); return k.width > 0 && k.bottom > 0 && k.top < innerHeight && k.right > 0 && k.left < innerWidth; };

function kedip(batu: Element) {
  const a = aktorDari(batu);
  if (a) return a.kedip();
  for (const mata of batu.querySelectorAll('.mata')) mata.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.08)' }, { transform: 'scaleY(1)' }], { duration: 170, easing: 'ease-in-out' });
}

const aktorTerlihat = () => semuaAktor().filter(a => { const k = a.kotak; return k.width > 0 && k.bottom > 0 && k.top < innerHeight; });

/** Menoleh ke satu titik di layar. Makin jauh titiknya, makin jauh tolehannya, tetapi mukanya selalu tetap terlihat. */
function lirik(a: Aktor, x: number, y: number, lama: number) {
  const k = a.kotak, dx = x - (k.left + k.width / 2), dy = y - (k.top + k.height * 0.55);
  a.lihat(46 * Math.tanh(dx / (Math.min(innerWidth, 1100) * 0.38)), -13 * Math.tanh(dy / (innerHeight * 0.4)), lama);
}

/** Batunya mengikuti kursor di laptop, dan melirik ke tempat yang disentuh di HP. */
export function pasangLirikan() {
  let titik: { x: number; y: number; lama: number } | null = null, bingkai = 0;
  const lihat = (x: number, y: number, lama: number) => {
    if (sedangMasuk()) return;
    titik = { x, y, lama };
    // Kursor bisa mengirim ratusan titik per detik, jadi cukup dihitung sekali tiap bingkai.
    bingkai ||= requestAnimationFrame(() => { bingkai = 0; if (titik && !diam()) for (const a of aktorTerlihat()) lirik(a, titik.x, titik.y, titik.lama); });
  };
  const geser = (e: PointerEvent) => { if (e.pointerType === 'mouse') lihat(e.clientX, e.clientY, 2600); };
  const sentuh = (e: PointerEvent) => { if (e.pointerType !== 'mouse') lihat(e.clientX, e.clientY, 1500); };
  addEventListener('pointermove', geser, { passive: true });
  addEventListener('pointerdown', sentuh, { passive: true });
  return () => { cancelAnimationFrame(bingkai); removeEventListener('pointermove', geser); removeEventListener('pointerdown', sentuh); };
}

/** Dipakai layar Masuk: melihat ke isiannya, dan memalingkan muka saat kata sandi diketik. */
export const arahkan = (toleh: number, dongak: number, lama: number) => { if (!diam()) for (const a of aktorTerlihat()) a.lihat(toleh, dongak, lama); };

/** Selama isian di layar Masuk dipakai, arah pandangnya diatur layar itu sendiri. */
const sedangMasuk = () => !!document.activeElement?.closest('.masuk form');

/** Menoleh sendiri ke arah acak, kadang sambil berkedip. */
function menoleh(a: Aktor) {
  const arah = Math.random() < 0.5 ? -1 : 1;
  a.lihat(arah * acak(20, 42), acak(-7, 9), acak(1000, 2600));
  if (Math.random() < 0.6) a.kedip();
}

function napas(batu: Element) {
  batu.animate([{ transform: 'none' }, { transform: 'scale(.985, 1.03)' }, { transform: 'none' }], { duration: 3200, easing: 'ease-in-out' });
}

/** Setelah layar didiamkan selama ini, batunya ikut diam total sampai disentuh lagi. */
const DIDIAMKAN = 45_000;

/**
 * Batu berkedip, bernapas, dan menoleh sekali-sekali, dipilih acak dari yang terlihat.
 * Tidak ada animasi yang berputar terus, jadi di sela-selanya layar benar-benar diam dan baterai tidak terpakai.
 */
export function hidupkanBatu() {
  let berikut = 0, napasBerikut = 0, tolehBerikut = performance.now() + acak(1800, 3600), disentuh = performance.now();
  const putar = () => {
    let jumlah = 1;
    if (!document.hidden && !diam() && performance.now() - disentuh < DIDIAMKAN) {
      const kini = performance.now(), semua = [...document.querySelectorAll('.batu:not([data-jenis="libur"])')].filter(terlihat);
      jumlah = Math.min(4, semua.length || 1);
      const batu = semua[Math.floor(Math.random() * semua.length)];
      if (batu) { kedip(batu); if (Math.random() < 0.2) setTimeout(() => kedip(batu), 240); }
      if (kini > tolehBerikut && !sedangMasuk()) { aktorTerlihat().forEach(a => menoleh(a)); tolehBerikut = kini + acak(6500, 13_000); }
      if (kini > napasBerikut) { document.querySelectorAll('.karakter .batu').forEach(b => { if (terlihat(b)) napas(b); }); napasBerikut = kini + acak(5500, 8000); }
    }
    berikut = window.setTimeout(putar, acak(2400, 5200) / jumlah);
  };
  berikut = window.setTimeout(putar, 900);
  const kena = () => { disentuh = performance.now(); }, tanda = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'hashchange', 'visibilitychange'];
  for (const t of tanda) addEventListener(t, kena, { passive: true, capture: true });
  return () => { clearTimeout(berikut); for (const t of tanda) removeEventListener(t, kena, { capture: true }); };
}

const LOMPAT: Keyframe[] = [
  { transform: 'none', easing: 'ease-out' },
  { transform: 'scale(1.07, .9)', offset: 0.16, easing: 'cubic-bezier(.2, .7, .4, 1)' },
  { transform: 'translateY(-15%) scale(.96, 1.06)', offset: 0.46, easing: 'cubic-bezier(.6, 0, .8, .4)' },
  { transform: 'scale(1.06, .92)', offset: 0.76, easing: 'ease-out' },
  { transform: 'none' },
];
const LAMA_SENANG = 1500;
let senangSampai = 0;

/** Batunya melompat kecil dan tersenyum lebar sebentar. */
export function senangi(batu: Element) {
  const a = aktorDari(batu);
  batu.classList.add('senang'); a?.senang(true);
  setTimeout(() => { batu.classList.remove('senang'); a?.senang(false); }, LAMA_SENANG);
  if (!diam()) batu.animate(LOMPAT, { duration: 620 });
}

/** Dipanggil saat tugas atau langkah selesai: semua batu karakter di layar ikut senang. */
export function senangkan() {
  senangSampai = performance.now() + 1200;
  document.querySelectorAll('.karakter .batu, .chip-hari .batu').forEach(b => { if (terlihat(b)) senangi(b); });
}

/** Batu yang baru muncul karena semuanya selesai juga ikut senang. */
export const masihSenang = () => performance.now() < senangSampai;

/** Terkejut kecil saat raut mukanya berganti, misalnya setelah hari lain dipilih. Kalau jadi cemas, batunya menggeleng. */
export function kaget(batu: Element, cemas: boolean) {
  if (diam()) return;
  if (cemas) batu.animate([0, -4, 4, -3, 2, 0].map(x => ({ transform: `translateX(${x}%)` })), { duration: 380, easing: 'ease-in-out' });
  else batu.animate([{ transform: 'none' }, { transform: 'scale(1.05, .93)', offset: 0.35 }, { transform: 'scale(.98, 1.03)', offset: 0.7 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
}

/** Baris menutup setelah centangnya selesai digoreskan. */
export function tutupBaris(baris: HTMLElement, sesudah: () => void) {
  baris.style.overflow = 'clip';
  const { height } = baris.getBoundingClientRect();
  const a = diam() ? baris.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' })
    : baris.animate([{ height: `${height}px`, minHeight: 0, opacity: 1 }, { height: 0, minHeight: 0, paddingTop: 0, paddingBottom: 0, opacity: 0 }], { delay: 280, duration: 200, easing: 'ease-in-out', fill: 'forwards' });
  a.onfinish = sesudah;
  return () => { a.cancel(); baris.style.overflow = ''; };
}
