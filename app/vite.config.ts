import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: { port: 5183 },
  // latar.html dijalankan app Android di latar belakang, tanpa tampilan.
  build: { rolldownOptions: { input: { index: 'index.html', latar: 'latar.html' } } },
  test: { include: ['tes/**/*.test.ts'] },
});
