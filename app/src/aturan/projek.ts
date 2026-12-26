import type { Kemunculan, Langkah, Projek, Tugas } from '../data/db';
import { hariTutup, idKesibukan, kelasTanggal, kesibukanHari, kesibukanTanggal, POIN, type DataJadwal } from './kelas';
import { idKemunculan } from './tugas';
import { keDate, keTanggal, selisihHari, tambahHari, tanggalPendek, type Tanggal } from './waktu';

export type Ukuran = 1 | 2 | 3;
export type DataProjek = DataJadwal & { tugas: Tugas[]; kemunculan: Kemunculan[]; akhirSemester: Tanggal | null; projek: Projek[]; langkah: Langkah[] };

const jumlahPoin = (l: { ukuran: number }[]) => l.reduce((n, x) => n + x.ukuran, 0);
const hariMinggu = (t: Tanggal) => keDate(t).getDay() === 0;
const urutTanggal = (a: Tanggal, b: Tanggal) => (a < b ? -1 : a > b ? 1 : 0);

/* Kapasitas */

/** Tanggal yang punya deadline tugas, termasuk semua minggu dari tugas mingguan. */
function hariDeadline(data: DataProjek, sampai: Tanggal) {
  const hasil = new Set<Tanggal>(), catatan = new Map(data.kemunculan.map(k => [k.id, k]));
  const akhir = data.akhirSemester && data.akhirSemester < sampai ? data.akhirSemester : sampai;
  for (const t of data.tugas) {
    if (!t.tanggal) continue;
    if (!t.ulangi) { if (!t.selesaiPada) hasil.add(t.tanggal); continue; }
    for (let d = t.tanggal; d <= akhir; d = tambahHari(d, 7)) {
      const k = catatan.get(idKemunculan(t.id, d));
      if (!k?.selesaiPada && !k?.dilewati) hasil.add(k?.pindah ?? d);
    }
  }
  return hasil;
}

/** Minggu ujian menghentikan langkah projek, kecuali projek yang deadline-nya jatuh di minggu itu. */
function ujianMenghentikan(data: DataProjek, t: Tanggal, deadline: Tanggal) {
  if (data.kesibukan.some(k => k.id === t)) return false;
  const ujian = data.kalender?.libur.filter(l => l.jenis === 'ujian' && l.dari <= t && t <= l.sampai) ?? [];
  return ujian.length > 0 && !ujian.some(l => l.dari <= deadline && deadline <= l.sampai);
}

/** Hari Minggu, tanggal libur, dan minggu ujian dilewati. */
const hariKerja = (data: DataProjek, t: Tanggal, deadline: Tanggal) => !hariMinggu(t) && hariTutup(data, t)?.jenis !== 'libur' && !ujianMenghentikan(data, t, deadline);

/**
 * Poin yang bisa dipakai projek tiap hari. Mengikuti kesibukan hari itu, dikurangi satu kalau besoknya ada pre-test,
 * dan satu lagi kalau ada tugas yang deadline-nya hari itu. Hari Minggu dan tanggal libur selalu kosong.
 * saatUjian: minggu ujian dihitung seperti minggu biasa, untuk projek yang deadline-nya di minggu itu.
 */
export function kapasitasHarian(data: DataProjek, dari: Tanggal, sampai: Tanggal, saatUjian = false): Map<Tanggal, number> {
  const hasil = new Map<Tanggal, number>(), deadline = hariDeadline(data, sampai), dipilih = new Set(data.kesibukan.map(k => k.id));
  for (let t = dari; t <= sampai; t = tambahHari(t, 1)) {
    if (hariMinggu(t)) { hasil.set(t, 0); continue; }
    const hari = keDate(t).getDay(), tutup = hariTutup(data, t), biasa = saatUjian && tutup?.jenis === 'ujian' && !dipilih.has(t);
    // Tanpa jadwal kuliah, app belum tahu hari mana yang sibuk, jadi semuanya dianggap longgar.
    const kosong = !data.jadwal.length && (!tutup || tutup.jenis === 'semester') && !dipilih.has(t) && !dipilih.has(idKesibukan(hari));
    const poin = kosong ? POIN.longgar : POIN[biasa ? kesibukanHari(data, hari) : kesibukanTanggal(data, t)];
    const pretest = kelasTanggal(data, tambahHari(t, 1)).some(k => !k.libur && k.matkul.pretest);
    hasil.set(t, Math.max(0, poin - Number(pretest) - Number(deadline.has(t))));
  }
  return hasil;
}

/**
 * Menaruh langkah di kapasitas harian, mundur dari tanggal selesainya. Langkah yang tidak muat sehari dibagi ke hari sebelumnya.
 * lebih: poin yang tidak kebagian tempat. boleh: hari yang bisa dipakai langkah itu.
 */
export function pakaiKapasitas<T extends { tanggal: Tanggal; ukuran: number }>(kapasitas: Map<Tanggal, number>, langkah: T[], boleh: (t: Tanggal, l: T) => boolean = () => true) {
  const sisa = new Map(kapasitas), hari = [...kapasitas.keys()].sort(urutTanggal);
  let lebih = 0;
  for (const l of [...langkah].sort((a, b) => urutTanggal(b.tanggal, a.tanggal))) {
    let butuh = l.ukuran;
    for (let n = hari.length - 1; n >= 0 && butuh; n--) {
      const ada = hari[n] > l.tanggal ? 0 : sisa.get(hari[n])!;
      if (!ada || !boleh(hari[n], l)) continue;
      const ambil = Math.min(butuh, ada);
      sisa.set(hari[n], ada - ambil);
      butuh -= ambil;
    }
    lebih += butuh;
  }
  return { sisa, lebih };
}

/** Langkah milik sendiri yang masih harus dikerjakan mulai besok, dari semua projek. Hanya ini yang memakai kapasitas. */
const langkahSendiri = (data: DataProjek, besok: Tanggal, kecuali: (l: Langkah) => boolean) => {
  const deadline = new Map(data.projek.map(p => [p.id, p.deadline]));
  return data.langkah.filter(l => deadline.has(l.projekId) && !l.anggota && !l.selesaiPada && l.tanggal && l.tanggal >= besok && !kecuali(l))
    .map(l => ({ tanggal: l.tanggal!, ukuran: l.ukuran, deadline: deadline.get(l.projekId)! }));
};

/** Beban semua projek mulai besok. lebih: poin yang melebihi kapasitas harian. */
export function bebanProjek(data: DataProjek, hariIni: Tanggal) {
  const besok = tambahHari(hariIni, 1), langkah = langkahSendiri(data, besok, () => false), akhir = langkah.reduce((t, l) => (l.tanggal > t ? l.tanggal : t), besok);
  return pakaiKapasitas(kapasitasHarian(data, besok, akhir, true), langkah, (t, l) => !ujianMenghentikan(data, t, l.deadline));
}

/** Kapasitas yang belum dipakai projek lain, dari besok sampai satu tanggal, untuk projek dengan deadline itu. */
function sisaKapasitas(data: DataProjek, besok: Tanggal, sampai: Tanggal, deadline: Tanggal, kecuali: (l: Langkah) => boolean) {
  const lain = langkahSendiri(data, besok, kecuali), akhir = lain.reduce((t, l) => (l.tanggal > t ? l.tanggal : t), sampai);
  const { sisa } = pakaiKapasitas(kapasitasHarian(data, besok, akhir, true), lain, (t, l) => !ujianMenghentikan(data, t, l.deadline));
  return new Map([...sisa].filter(([t]) => t <= sampai).map(([t, n]) => [t, ujianMenghentikan(data, t, deadline) ? 0 : n]));
}

/* Membagi langkah */

/** tanggal terisi berarti dipilih pengguna, jadi tidak dihitung ulang. */
export type LangkahDibagi = { ukuran: Ukuran; anggota: string | null; tanggal?: Tanggal | null };
export type HasilBagi = { tanggal: Tanggal[]; /** Poin milik sendiri. */ butuh: number; /** Poin yang masih kosong sampai H-1. */ tersedia: number };

/**
 * Memberi tanggal untuk langkah yang berurutan, dari besok sampai sehari sebelum deadline.
 * Langkahnya disebar rata menurut kapasitas, dan tiap langkah sendiri selalu mendapat paling sedikit poin yang dibutuhkannya.
 * Langkah anggota lain mendapat tanggal sesuai urutannya, tanpa memakai kapasitas.
 */
export function bagiLangkah(data: DataProjek, langkah: LangkahDibagi[], deadline: Tanggal, hariIni: Tanggal, projekId?: string): HasilBagi {
  const besok = tambahHari(hariIni, 1), akhir = tambahHari(deadline, -1), sendiri = langkah.filter(l => !l.anggota), butuh = jumlahPoin(sendiri);
  if (akhir < besok) return { tanggal: langkah.map(l => l.tanggal ?? (akhir > hariIni ? akhir : hariIni)), butuh, tersedia: 0 };

  const kosong = sisaKapasitas(data, besok, akhir, deadline, l => l.projekId === projekId), tersedia = [...kosong.values()].reduce((a, b) => a + b, 0);
  const dikunci = sendiri.filter(l => l.tanggal) as { tanggal: Tanggal; ukuran: number }[];
  const { sisa } = pakaiKapasitas(kosong, dikunci), hari = [...sisa.keys()].sort(urutTanggal);
  const total = [...sisa.values()].reduce((a, b) => a + b, 0), bebas = langkah.filter(l => !l.tanggal);
  const punyaku = jumlahPoin(bebas.filter(l => !l.anggota)), lain = jumlahPoin(bebas) - punyaku;

  // Kalau kapasitasnya lega, semua langkah direntangkan sama rata. Kalau pas-pasan, langkah sendiri didahulukan.
  // Kalau tidak ada sama sekali, langkahnya tetap disebar ke semua hari kerja, supaya tidak menumpuk di hari terakhir.
  const kerja = hari.filter(t => hariKerja(data, t, deadline)), jatah = total ? sisa : new Map(kerja.map(t => [t, 1])), penuh = total || kerja.length, lega = !total || total >= punyaku + lain;
  const rentangKu = lega ? penuh / (punyaku + lain || 1) : Math.min(1, total / (punyaku || 1)), rentangLain = lega ? rentangKu : Math.max(0, total - punyaku) / (lain || 1);
  const hariKe = (target: number) => {
    let n = 0;
    for (const t of hari) { n += jatah.get(t) ?? 0; if (n >= target) return t; }
    return kerja.at(-1) ?? akhir;
  };
  let posisi = 0;
  const tanggal = langkah.map(l => {
    if (l.tanggal) return l.tanggal;
    posisi += l.ukuran * (l.anggota ? rentangLain : rentangKu);
    return hariKe(Math.max(1, total ? Math.round(posisi + 1e-9) : Math.ceil(posisi - 1e-9)));
  });
  return { tanggal, butuh, tersedia };
}

/** Tanggal untuk satu langkah tambahan: hari pertama yang masih muat setelah langkah sebelumnya. */
export function tanggalLangkahBaru(data: DataProjek, l: LangkahDibagi, sesudah: Tanggal | null, deadline: Tanggal, hariIni: Tanggal, langkahId?: string): Tanggal {
  const besok = tambahHari(hariIni, 1), akhir = tambahHari(deadline, -1), mulai = sesudah && sesudah > besok ? sesudah : besok;
  if (akhir < mulai) return akhir > hariIni ? akhir : hariIni;
  const sisa = sisaKapasitas(data, besok, akhir, deadline, x => x.id === langkahId);
  let n = 0, terakhir = akhir;
  for (let t = mulai; t <= akhir; t = tambahHari(t, 1)) {
    if (!hariKerja(data, t, deadline)) continue;
    terakhir = t;
    n += sisa.get(t) ?? 0;
    if (l.anggota || n >= l.ukuran) return t;
  }
  return terakhir;
}

/** Tanggal untuk pecahan satu langkah: dibagi antara langkah sebelumnya dan tanggal langkah asalnya. Yang sudah telat ditaruh mulai besok. */
export function tanggalPecahan(data: DataProjek, asal: Langkah, baru: LangkahDibagi[], deadline: Tanggal, hariIni: Tanggal): Tanggal[] {
  const tanpa = { ...data, langkah: data.langkah.filter(l => l.id !== asal.id) }, sebelum = tanpa.langkah.filter(l => l.projekId === asal.projekId && l.urutan < asal.urutan && l.tanggal).map(l => l.tanggal!).sort(urutTanggal).at(-1);
  const dari = sebelum && sebelum > hariIni ? sebelum : hariIni;
  if (asal.tanggal && asal.tanggal > hariIni && asal.tanggal >= dari) return bagiLangkah(tanpa, baru, tambahHari(asal.tanggal, 1), dari).tanggal;
  let lalu = dari > hariIni ? dari : null;
  return baru.map(l => (lalu = l.tanggal ?? tanggalLangkahBaru(tanpa, l, lalu, deadline, hariIni)));
}

/* Keadaan projek */

export type KeadaanProjek = {
  langkah: Langkah[]; poin: number; persen: number; /** Bagian waktu yang sudah lewat, dari langkah pertama sampai deadline. */ waktu: number; sisaHari: number;
  selesai: boolean; telat: Langkah[]; berikutnya: Langkah | null; /** Kapan langkah terakhirnya selesai. */ selesaiTanggal: Tanggal | null;
  status: string; bermasalah: boolean;
};

export function keadaanProjek(p: Projek, semua: Langkah[], hariIni: Tanggal): KeadaanProjek {
  const langkah = semua.filter(l => l.projekId === p.id).sort((a, b) => a.urutan - b.urutan), sisa = langkah.filter(l => !l.selesaiPada), beres = langkah.filter(l => l.selesaiPada);
  const poin = jumlahPoin(langkah), selesai = langkah.length > 0 && !sisa.length, telat = sisa.filter(l => l.tanggal && l.tanggal < hariIni), sisaHari = selisihHari(hariIni, p.deadline);
  const mulai = p.mulai ?? langkah.flatMap(l => l.tanggal ?? []).sort(urutTanggal)[0] ?? hariIni, rentang = selisihHari(mulai, p.deadline);
  const waktu = rentang > 0 ? Math.round((selisihHari(mulai, hariIni) / rentang) * 100) : hariIni >= p.deadline ? 100 : 0;
  const lewat = !selesai && sisaHari < 0;
  return {
    langkah, poin, selesai, telat, sisaHari, berikutnya: sisa[0] ?? null,
    persen: selesai ? 100 : Math.min(99, Math.round((jumlahPoin(beres) / (poin || 1)) * 100)),
    waktu: Math.min(100, Math.max(0, waktu)),
    selesaiTanggal: selesai ? keTanggal(new Date(Math.max(...beres.map(l => l.selesaiPada!)))) : null,
    status: selesai ? 'Selesai' : telat.length ? `Ketinggalan ${telat.length} langkah` : lewat ? 'Lewat deadline' : langkah.length ? 'Sesuai jadwal' : 'Belum ada langkah',
    bermasalah: telat.length > 0 || lewat,
  };
}

/** Yang butuh perhatian dulu, lalu deadline terdekat. Yang selesai paling belakang, dari yang terbaru. */
export function urutProjek(projek: Projek[], langkah: Langkah[], hariIni: Tanggal) {
  return projek.map(p => ({ projek: p, keadaan: keadaanProjek(p, langkah, hariIni) })).sort((a, b) =>
    Number(a.keadaan.selesai) - Number(b.keadaan.selesai)
    || (a.keadaan.selesai ? urutTanggal(b.keadaan.selesaiTanggal!, a.keadaan.selesaiTanggal!) : Number(b.keadaan.bermasalah) - Number(a.keadaan.bermasalah) || urutTanggal(a.projek.deadline, b.projek.deadline))
    || a.projek.nama.localeCompare(b.projek.nama, 'id'));
}

/** Tahap menurut urutan langkahnya. */
export const tahapan = (langkah: { tahap: string }[]) => [...new Set(langkah.map(l => l.tahap))];

/** "hari ini", "besok", "17 hari lagi", atau "telat 2 hari" */
export function jarakHari(t: Tanggal, hariIni: Tanggal) {
  const n = selisihHari(hariIni, t);
  return n === 0 ? 'hari ini' : n === 1 ? 'besok' : n > 0 ? `${n} hari lagi` : `telat ${-n} hari`;
}

/** Untuk langkah berikutnya: "hari ini", "telat 2 hari", atau "Kam 7 Jan" */
export const waktuLangkah = (t: Tanggal | null, hariIni: Tanggal) => (!t ? 'tanpa tanggal' : t <= hariIni ? jarakHari(t, hariIni) : tanggalPendek(keDate(t)));

/** "Hari ini, kamu" atau "Kam 7 Jan, Dito" */
export const ketLangkah = (l: { tanggal: Tanggal | null; anggota: string | null }, hariIni: Tanggal) => `${!l.tanggal ? 'Tanpa tanggal' : l.tanggal === hariIni ? 'Hari ini' : tanggalPendek(keDate(l.tanggal))}, ${l.anggota ?? 'kamu'}`;

export const ketDeadline = (p: Projek, k: KeadaanProjek, hariIni: Tanggal) => {
  if (!k.selesaiTanggal) return `${tanggalPendek(keDate(p.deadline))}, ${jarakHari(p.deadline, hariIni)}`;
  const n = selisihHari(k.selesaiTanggal, p.deadline);
  return `${tanggalPendek(keDate(k.selesaiTanggal))}, ${n > 0 ? `${n} hari lebih cepat` : n === 0 ? 'tepat waktu' : `${-n} hari setelah deadline`}`;
};

/** Nama anggota dari tulisan "Dito, Rani". Yang menunjuk diri sendiri dan yang kembar dibuang. */
export const bacaAnggota = (teks: string) => [...new Set(teks.split(/[,;\n]|\s+dan\s+/i).map(a => a.replace(/\s+/g, ' ').trim().slice(0, 20)).filter(a => a && !/^(aku|saya|kamu|sendiri|gue|gw)$/i.test(a)))].slice(0, 8);
