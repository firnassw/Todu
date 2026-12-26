import type { Ukuran } from './projek';

export type LangkahTemplate = { tahap: string; nama: string; ukuran: Ukuran };
export type JenisTemplate = 'aplikasi' | 'makalah' | 'survei' | 'umum';

const susun = (isi: Record<string, [nama: string, ukuran: Ukuran][]>): LangkahTemplate[] => Object.entries(isi).flatMap(([tahap, l]) => l.map(([nama, ukuran]) => ({ tahap, nama, ukuran })));

/**
 * Langkah awal sebelum ada AI (tahap C). Aturannya sama dengan di PRD: diawali kata kerja, langkah pertama ringan,
 * paling besar 3 jam, dan uji coba, revisi, serta pengumpulan punya langkah sendiri.
 */
export const TEMPLATE: Record<JenisTemplate, { nama: string; ikon: string; langkah: LangkahTemplate[] }> = {
  aplikasi: {
    nama: 'Aplikasi', ikon: 'aplikasi',
    langkah: susun({
      Rencana: [['Catat ketentuan soal', 1], ['Tulis daftar fitur', 2]],
      Desain: [['Gambar alur utama', 1], ['Desain layar utama', 2]],
      Bangun: [['Buat database dan data contoh', 2], ['Buat fitur utama', 3], ['Buat fitur pendukung', 2]],
      Selesaikan: [['Uji semua fitur', 2], ['Tulis laporan', 3], ['Siapkan demo dan kumpulkan', 1]],
    }),
  },
  makalah: {
    nama: 'Makalah', ikon: 'catatan',
    langkah: susun({
      Rencana: [['Catat ketentuan makalah', 1], ['Tentukan topik dan rumusan masalah', 1]],
      'Cari bahan': [['Kumpulkan 5 sumber', 2], ['Catat isi penting tiap sumber', 2]],
      Tulis: [['Buat kerangka', 1], ['Tulis pendahuluan', 2], ['Tulis pembahasan', 3], ['Tulis kesimpulan', 1]],
      Selesaikan: [['Rapikan sitasi dan daftar pustaka', 1], ['Baca ulang dan revisi', 2], ['Kumpulkan makalah', 1]],
    }),
  },
  survei: {
    nama: 'Survei', ikon: 'obrolan',
    langkah: susun({
      Rencana: [['Tentukan topik dan responden', 1], ['Susun pertanyaan kuesioner', 2]],
      'Kumpulkan data': [['Buat formulir kuesioner online', 1], ['Uji kuesioner ke 3 orang', 1], ['Sebar kuesioner', 2]],
      'Olah data': [['Rapikan jawaban', 2], ['Buat tabel dan grafik hasil', 2]],
      Selesaikan: [['Tulis laporan survei', 3], ['Baca ulang dan kumpulkan', 1]],
    }),
  },
  umum: {
    nama: 'Umum', ikon: 'projek',
    langkah: susun({
      Rencana: [['Catat ketentuan soal', 1], ['Tulis daftar yang harus dikumpulkan', 1]],
      Kerjakan: [['Kumpulkan bahan', 2], ['Kerjakan bagian pertama', 3], ['Kerjakan bagian kedua', 3]],
      Selesaikan: [['Cek ulang dengan ketentuan', 2], ['Kumpulkan hasilnya', 1]],
    }),
  },
};
