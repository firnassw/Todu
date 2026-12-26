import { App } from '@capacitor/app';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { JalanLatar, Muncul, Pengingat, TugasNotifikasi, Tunda } from '../aturan/pengingat';
import type { IsiWidget } from '../aturan/widget';

/** Tombol "Selesai" di notifikasi atau centang di widget, yang belum diterapkan ke data. */
export type AksiHp = TugasNotifikasi & { waktu: number };
/** Tulisan dari menu Bagikan. dari: nama paket app asalnya, kalau Android memberitahukannya. */
export type Titipan = { teks: string; dari: string };
export type CatatanHp = { muncul: Muncul[]; sinkron: JalanLatar[]; tunda: Tunda[]; aksi: AksiHp[] };
/** xiaomi: HP Xiaomi, Redmi, atau POCO, yang punya izin "Mulai otomatis" sendiri. */
export type KeadaanHp = { notifikasi: boolean; baterai: boolean; alarm: boolean; xiaomi: boolean };

/** Bagian yang ditulis khusus Android, lihat android/app/src/main/java/app/todu/PluginTodu.kt. */
type PluginTodu = {
  keadaan(): Promise<KeadaanHp>;
  mintaNotifikasi(): Promise<KeadaanHp>;
  bukaBaterai(): Promise<void>;
  bukaMulaiOtomatis(): Promise<void>;
  jadwalkan(o: { daftar: Pengingat[] }): Promise<void>;
  /** isi: IsiWidget dalam JSON. */
  widget(o: { isi: string }): Promise<void>;
  percobaan(): Promise<void>;
  catatan(): Promise<CatatanHp>;
  /** Menghapus catatan tombol sampai waktu itu, setelah diterapkan. */
  aksiBeres(o: { sampai: number }): Promise<void>;
  /** Tulisan yang baru dibagikan ke Todu, hanya diberikan sekali. Teksnya kosong kalau tidak ada. */
  titipan(): Promise<Titipan>;
  /** aksi: tombol di notifikasi ditekan selagi app terlihat. titipan: ada tulisan yang dibagikan. */
  addListener(kejadian: 'aksi' | 'titipan', dipanggil: () => void): Promise<PluginListenerHandle>;
  simpanBerkas(o: { nama: string; isi: string }): Promise<void>;
  papanKlip(): Promise<{ teks: string; html: string }>;
};

/** Di laptop, layar khusus HP bisa dilihat dengan ?hp=1 di alamat. Hanya berlaku di npm run dev. */
const tiruan = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('hp');
export const diHp = Capacitor.isNativePlatform() || tiruan;

function buatTiruan(): PluginTodu {
  const k: KeadaanHp = { notifikasi: false, baterai: false, alarm: true, xiaomi: true }, kosong = async () => {};
  return {
    keadaan: async () => ({ ...k }), mintaNotifikasi: async () => { k.notifikasi = true; return { ...k }; }, bukaBaterai: async () => { k.baterai = true; },
    bukaMulaiOtomatis: kosong, jadwalkan: async o => { Object.assign(globalThis, { pengingatTiruan: o.daftar }); }, widget: async o => { Object.assign(globalThis, { widgetTiruan: JSON.parse(o.isi) }); }, percobaan: kosong, catatan: async () => ({ muncul: [], sinkron: [], tunda: [], aksi: [], ...(globalThis as { catatanTiruan?: Partial<CatatanHp> }).catatanTiruan }), simpanBerkas: kosong, papanKlip: async () => ({ teks: '', html: '' }),
    aksiBeres: async o => { Object.assign(globalThis, { aksiBeresTiruan: o.sampai, catatanTiruan: {} }); },
    titipan: async () => { const g = globalThis as { titipanTiruan?: Titipan }, t = g.titipanTiruan; delete g.titipanTiruan; return t ?? { teks: '', dari: '' }; },
    addListener: async (kejadian, dipanggil) => { addEventListener(`${kejadian}-tiruan`, dipanggil); return { remove: async () => removeEventListener(`${kejadian}-tiruan`, dipanggil) }; },
  };
}

export const hp: PluginTodu = tiruan ? buatTiruan() : registerPlugin<PluginTodu>('Todu');

/** Isi papan klip, atau null kalau tidak diizinkan. */
export async function bacaPapanKlip(): Promise<{ teks: string; html?: string } | null> {
  try { return diHp ? await hp.papanKlip() : { teks: await navigator.clipboard.readText() }; } catch { return null; }
}

let terakhir = '';
/** Mengganti semua pengingat yang belum muncul. Kalau isinya sama, HP tidak perlu dibangunkan. */
export async function jadwalkan(daftar: Pengingat[]) {
  const isi = JSON.stringify(daftar);
  if (!diHp || isi === terakhir) return;
  await hp.jadwalkan({ daftar });
  terakhir = isi;
}

let widgetTerakhir = '';
export async function perbaruiWidget(isi: IsiWidget) {
  const teks = JSON.stringify(isi);
  if (!diHp || teks === widgetTerakhir) return;
  await hp.widget({ isi: teks });
  widgetTerakhir = teks;
}

/** Dipanggil saat app dibuka lagi, dan saat Android mengabari kejadiannya selagi app terlihat. */
export function pasangKejadian(kejadian: 'aksi' | 'titipan', periksa: () => void) {
  if (!diHp) return () => {};
  let berhenti = false, pegangan: PluginListenerHandle | null = null;
  const lihat = () => { if (!document.hidden) periksa(); };
  lihat();
  document.addEventListener('visibilitychange', lihat);
  hp.addListener(kejadian, lihat).then(p => { if (berhenti) p.remove(); else pegangan = p; });
  return () => { berhenti = true; document.removeEventListener('visibilitychange', lihat); pegangan?.remove(); };
}

const KUNCI_IZIN = 'todu-izin';
/** Langkah notifikasi di panduan sudah dilewati di HP ini. Tidak ikut tersinkron, karena izinnya milik tiap HP. */
export const sudahIzin = () => localStorage.getItem(KUNCI_IZIN) !== null;
export const catatIzin = () => localStorage.setItem(KUNCI_IZIN, '1');

/** Tombol kembali HP menutup lembar yang terbuka dulu, lalu mundur satu layar, lalu keluar dari app. */
export function pasangTombolKembali() {
  if (!Capacitor.isNativePlatform()) return () => {};
  let berhenti = false, pegangan: PluginListenerHandle | null = null;
  App.addListener('backButton', ({ canGoBack }) => {
    const lembar = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
    if (lembar) lembar.dispatchEvent(new Event('cancel', { cancelable: true }));
    else if (canGoBack && !['', '#/hari-ini'].includes(location.hash)) history.back();
    else App.minimizeApp();
  }).then(p => { if (berhenti) p.remove(); else pegangan = p; });
  return () => { berhenti = true; pegangan?.remove(); };
}
