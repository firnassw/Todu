import { kepingTugas } from './aturan/bacaTugas';
import type { DataJadwal } from './aturan/kelas';

/**
 * Dijalankan HP tanpa tampilan selama kotak tulis di widget terbuka (lihat TulisCepat.kt).
 * Hanya membaca matkul dan tanggal dari tulisannya, tanpa membuka database, supaya cepat siap.
 */
declare const ToduTulis: { jadwal(): string; siap(): void };

const jadwal = JSON.parse(ToduTulis.jadwal()) as DataJadwal;
Object.assign(globalThis, { baca: (teks: string) => kepingTugas(teks, jadwal, new Date()) });
ToduTulis.siap();
