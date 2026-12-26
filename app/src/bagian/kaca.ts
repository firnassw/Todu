/*
 * Kaca yang berjajar memakai satu lapisan buram bersama, dipotong mengikuti bentuk tiap kacanya.
 * Di app Android, semua efek buram dihitung ulang tiap ada yang bergerak. Enam pil hari yang buram sendiri-sendiri
 * membuat Xiaomi 11T turun dari 108 ke 43 bingkai per detik, padahal gambarnya sama saja.
 */

/** Deretan yang isinya beberapa .kaca. Gayanya ada di app.css, bagian [data-kaca]. */
const DERETAN = '.seminggu, .pil-kelompok, .kelas ul, .deadline, .enam-hari, .alat-kuliah, .kepala';

const isi = new WeakMap<HTMLElement, HTMLElement[]>();
const px = (n: number) => +n.toFixed(2);

/** Ukurannya diambil dari gaya, bukan dari letaknya di layar, supaya tidak ikut mengecil selagi kacanya beranimasi muncul. Titik tengahnya tidak bergeser. */
function gambarUlang(deret: HTMLElement) {
  const awal = deret.getBoundingClientRect(), jejak: string[] = [];
  let lebar = 0, tinggi = 0;
  for (const k of isi.get(deret)!) {
    const r = k.getBoundingClientRect(), gaya = getComputedStyle(k), l = parseFloat(gaya.width), t = parseFloat(gaya.height);
    if (!r.width || !l) continue;
    const x = r.left + r.width / 2 - awal.left + deret.scrollLeft - l / 2, y = r.top + r.height / 2 - awal.top + deret.scrollTop - t / 2;
    const sudut = parseFloat(gaya.borderTopLeftRadius) || 0, s = Math.min(gaya.borderTopLeftRadius.includes('%') ? (sudut / 100) * l : sudut, l / 2, t / 2), a = `A${px(s)} ${px(s)} 0 0 1`;
    jejak.push(`M${px(x + s)} ${px(y)}H${px(x + l - s)}${a} ${px(x + l)} ${px(y + s)}V${px(y + t - s)}${a} ${px(x + l - s)} ${px(y + t)}H${px(x + s)}${a} ${px(x)} ${px(y + t - s)}V${px(y + s)}${a} ${px(x + s)} ${px(y)}Z`);
    lebar = Math.max(lebar, x + l);
    tinggi = Math.max(tinggi, y + t);
  }
  // Satu kaca tidak perlu digabung, dan deretan yang sedang tersembunyi menunggu sampai tampil.
  if (jejak.length < 2) { delete deret.dataset.kaca; return; }
  deret.style.setProperty('--bentuk', `path("${jejak.join('')}")`);
  deret.style.setProperty('--lebar', `${px(lebar)}px`);
  deret.style.setProperty('--tinggi', `${px(tinggi)}px`);
  deret.dataset.kaca = '';
}

/** Dijalankan sekali untuk seluruh app. Deretan yang baru muncul ditangani sebelum sempat tergambar. */
export function pasangKaca() {
  if (!CSS.supports('clip-path', 'path("M0 0H1V1Z")')) return;
  const ukuran = new ResizeObserver(kena => { for (const d of new Set(kena.map(k => k.target.closest<HTMLElement>(DERETAN)))) if (d && isi.has(d)) gambarUlang(d); });
  const cari = () => {
    for (const d of document.querySelectorAll<HTMLElement>(DERETAN)) {
      const kaca = [...d.querySelectorAll<HTMLElement>('.kaca')], lama = isi.get(d);
      if (lama && lama.length === kaca.length && lama.every((k, n) => k === kaca[n])) continue;
      for (const k of lama ?? []) ukuran.unobserve(k);
      isi.set(d, kaca);
      ukuran.observe(d);
      for (const k of kaca) ukuran.observe(k);
      gambarUlang(d);
    }
  };
  const isiBerubah = new MutationObserver(cari);
  isiBerubah.observe(document.body, { childList: true, subtree: true });
  cari();
  return () => { isiBerubah.disconnect(); ukuran.disconnect(); };
}
