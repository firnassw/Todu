/*
 * Menyimpan Todu di browser, supaya versi web tetap terbuka tanpa internet. Hanya dipakai versi web, tidak di app Android.
 * VERSI dan BERKAS diisi saat build, lihat vite.web.ts. Data pengguna tidak lewat sini, itu urusan IndexedDB dan sinkron.
 */
const VERSI = '__VERSI__', BERKAS = ['__BERKAS__'], AWALAN = 'todu-', SIMPANAN = AWALAN + VERSI;
/** Internet yang lambat tidak boleh menahan app yang sudah tersimpan. */
const PALING_LAMA = 3000;
const cari = alamat => caches.match(alamat, { ignoreVary: true });

self.addEventListener('install', e => e.waitUntil((async () => {
  const baru = await caches.open(SIMPANAN);
  await Promise.all(BERKAS.map(async b => {
    // Nama berkas di /assets/ berganti kalau isinya berubah, jadi yang namanya sama cukup disalin dari versi sebelumnya.
    const lama = b.startsWith('/assets/') && (await cari(b)), isi = lama || (await fetch(b, { cache: 'reload' }));
    if (!isi.ok) throw new Error(`${b} ${isi.status}`);
    await baru.put(b, isi);
  }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  // Satu versi sebelumnya disisakan, karena tab yang masih terbuka mungkin belum memuat semua gambarnya.
  const semua = (await caches.keys()).filter(k => k.startsWith(AWALAN) && k !== SIMPANAN);
  await Promise.all(semua.slice(0, -1).map(k => caches.delete(k)));
  await self.clients.claim();
})()));

/** Selalu dari internet kalau bisa, supaya versi baru langsung terpakai. */
async function halaman(permintaan) {
  let jawaban;
  try {
    jawaban = await Promise.race([fetch(permintaan), new Promise((_, gagal) => setTimeout(gagal, PALING_LAMA))]);
    if (jawaban.ok || jawaban.type === 'opaqueredirect') return jawaban;
  } catch { /* Tidak ada internet, atau terlalu lama. */ }
  return (await (await caches.open(SIMPANAN)).match('/', { ignoreVary: true })) ?? jawaban ?? Response.error();
}

self.addEventListener('fetch', e => {
  const { request } = e;
  // Supabase dan Gemini tidak pernah disimpan.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  e.respondWith(request.mode === 'navigate' ? halaman(request) : cari(request).then(ada => ada ?? fetch(request)));
});
