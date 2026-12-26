import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // Hasil build Android ribuan berkas, dan memantaunya membuat server dev sibuk terus.
  server: { port: 5183, watch: { ignored: ['**/android/**', '**/dist/**'] } },
  // latar.html dijalankan app Android di latar belakang, tanpa tampilan.
  build: { rolldownOptions: { input: { index: 'index.html', latar: 'latar.html' } } },
  test: { include: ['tes/**/*.test.ts'] },
});
