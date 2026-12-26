/*
 * Membuka versi web di laptop dengan aturan server yang sama seperti di Vercel, sebelum dipasang.
 *   npm run build:web, lalu npm run coba:web
 * Hanya bisa dibuka dari laptop ini. TODU_WEB mengganti foldernya, PORT mengganti nomornya.
 */
import { readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const FOLDER = process.env.TODU_WEB ?? fileURLToPath(new URL('../web/.vercel/output', import.meta.url)), PORT = Number(process.env.PORT ?? 5190);
const JENIS: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
type Aturan = { src?: string; headers?: Record<string, string> };

createServer((req, res) => {
  // Dibaca tiap permintaan, supaya versi baru langsung terlihat setelah dibangun ulang.
  const { routes } = JSON.parse(readFileSync(join(FOLDER, 'config.json'), 'utf8')) as { routes: Aturan[] }, alamat = decodeURIComponent(new URL(req.url!, 'http://x').pathname), kepala: Record<string, string> = {};
  for (const r of routes) if (r.src && new RegExp(`^${r.src}$`).test(alamat)) Object.assign(kepala, r.headers);
  const berkas = join(FOLDER, 'static', normalize(alamat === '/' ? '/index.html' : alamat));
  try {
    if (!berkas.startsWith(join(FOLDER, 'static')) || !statSync(berkas).isFile()) throw new Error();
    res.writeHead(200, { ...kepala, 'content-type': JENIS[extname(berkas)] ?? 'application/octet-stream' });
    res.end(readFileSync(berkas));
  } catch { res.writeHead(404, { ...kepala, 'content-type': 'text/plain' }); res.end('Tidak ada'); }
}).listen(PORT, '127.0.0.1', () => console.log(`Versi web: http://localhost:${PORT}`));
