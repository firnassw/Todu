/*
 * Khusus versi web (npm run build:web): penyimpan offline, keterangan app, dan pengaturan server.
 * Hasilnya mengikuti bentuk "Build Output" Vercel di web/.vercel/output, jadi yang diunggah hanya hasil jadinya, tanpa kode sumber.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

export const HASIL_WEB = 'web/.vercel/output/static';
const di = (jalur: string) => fileURLToPath(new URL(jalur, import.meta.url));
const IKON = ['ikon-64.png', 'ikon-192.png'];

const KETERANGAN = {
  name: 'Todu', short_name: 'Todu', description: 'Tugas, projek, dan kuliah', lang: 'id', id: '/', start_url: '/', scope: '/', display: 'standalone', background_color: '#C0D2E0', theme_color: '#C0D2E0',
  icons: [{ src: '/ikon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/ikon-512.png', sizes: '512x512', type: 'image/png' }],
};

/** Halaman hanya boleh menjalankan kode dari alamatnya sendiri. connect-src longgar karena alamat SPADA pengguna ikut dicoba, lihat cobaAlamat. */
const AMAN = {
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  // Todu untuk dipakai sendiri, jadi tidak perlu muncul di pencarian.
  'x-robots-tag': 'noindex',
};
export const PENGATURAN_SERVER = {
  version: 3,
  routes: [
    { src: '/(.*)', headers: { ...AMAN, 'cache-control': 'public, max-age=0, must-revalidate' }, continue: true },
    { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    { handle: 'filesystem' },
  ],
};

/** Huruf selain Latin hanya diunduh kalau dipakai, jadi tidak perlu disimpan dari awal. */
const perluOffline = (b: string) => !/cyrillic|greek|vietnamese|\.map$/.test(b);

export const versiWeb = (): Plugin => ({
  name: 'versi-web', apply: 'build', enforce: 'post',
  config: () => ({ build: { outDir: HASIL_WEB, emptyOutDir: true, rolldownOptions: { input: { index: 'index.html' } } } }),
  configResolved(c) {
    if (!c.env.VITE_SUPABASE_URL || !c.env.VITE_SUPABASE_KEY) throw new Error('Isi app/.env dulu. Tanpa itu versi web tidak bisa login.');
    if (!c.env.VITE_SUPABASE_KEY.startsWith('sb_publishable_')) throw new Error('VITE_SUPABASE_KEY harus kunci publishable, karena isinya bisa dilihat siapa saja.');
  },
  transformIndexHtml: () => [{ tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' }, injectTo: 'head' }],
  generateBundle(_, bundel) {
    for (const [nama, b] of Object.entries(bundel)) if (/sb_secret_\w{8}|AIza[\w-]{30}/.test(b.type === 'chunk' ? b.code : String(b.source))) throw new Error(`Ada kunci rahasia di ${nama}`);
    this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(KETERANGAN) });
    this.emitFile({ type: 'asset', fileName: 'ikon-512.png', source: readFileSync(di('src/aset/ikon-512.png')) });
    const berkas = ['/', '/manifest.webmanifest', ...IKON.map(i => `/${i}`), ...Object.keys(bundel).filter(b => b.startsWith('assets/') && perluOffline(b)).sort().map(b => `/${b}`)];
    const html = bundel['index.html'];
    if (html?.type !== 'asset') throw new Error('index.html tidak ada di hasil build');
    const versi = createHash('sha256').update(JSON.stringify([berkas, KETERANGAN, String(html.source)])).digest('hex').slice(0, 12);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync(di('src/sw.js'), 'utf8').replace(`'__VERSI__'`, () => JSON.stringify(versi)).replace(`['__BERKAS__']`, () => JSON.stringify(berkas)) });
  },
  writeBundle() {
    mkdirSync(di(`${HASIL_WEB}/..`), { recursive: true });
    writeFileSync(di(`${HASIL_WEB}/../config.json`), JSON.stringify(PENGATURAN_SERVER, null, 2));
  },
});
