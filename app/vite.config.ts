import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { layanan } from './supabase/functions/ai/layanan.ts';
import { versiWeb } from './vite.web.ts';

/** Layanan AI yang sama dengan di server, untuk akun percobaan. Key-nya dari uji-ai/kunci.txt, dan hanya bisa dipanggil app di laptop ini. */
const aiCoba = (): Plugin => ({
  name: 'ai-coba', apply: 'serve',
  configureServer(server) {
    const berkas = fileURLToPath(new URL('uji-ai/kunci.txt', import.meta.url)), isi = existsSync(berkas) ? readFileSync(berkas, 'utf8').trim() : '';
    let kunci = /^\S{20,}$/.test(isi) ? isi : null, dihapus: string | null = null;
    const jalan = layanan({ siapa: async () => 'coba', gudang: async (aksi, _, baru) => {
      if (aksi === 'baca') return kunci;
      if (aksi === 'hapus') [dihapus, kunci] = [kunci, null];
      if (aksi === 'simpan') kunci = baru!;
      if (aksi === 'pulihkan') kunci ??= dihapus;
      return aksi === 'simpan' || aksi === 'pulihkan' ? kunci?.slice(-4) ?? null : null;
    } });
    server.middlewares.use('/ai-coba', async (req, res) => {
      const asal = req.headers.origin, milikSendiri = /^(?:127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress ?? '') && asal === `http://${req.headers.host}`;
      if (!milikSendiri) { res.statusCode = 403; res.end(); return; }
      const badan: Buffer[] = [];
      for await (const b of req) badan.push(b as Buffer);
      const r = await jalan(new Request(`${asal}/ai-coba${req.url}`, { method: req.method, headers: { origin: asal! }, body: req.method === 'POST' ? Buffer.concat(badan) : undefined }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    });
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), aiCoba(), mode === 'web' && versiWeb()],
  // Hasil build Android ribuan berkas, dan memantaunya membuat server dev sibuk terus.
  server: { port: 5183, watch: { ignored: ['**/android/**', '**/dist/**', '**/web/**'] } },
  // latar.html dan tulis.html dijalankan app Android tanpa tampilan. Versi web tidak memakainya, lihat vite.web.ts.
  build: mode === 'web' ? {} : { rolldownOptions: { input: { index: 'index.html', latar: 'latar.html', tulis: 'tulis.html' } } },
  test: { include: ['tes/**/*.test.ts'] },
}));
