import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { bacaTugas } from './aturan/bacaTugas';
import { kelasHariIni, kelasTanggal, kesibukanTanggal } from './aturan/kelas';
import { alamatTugas, kelompokDari, sisaWaktu, susunHariIni, susunItem, type Item, type Kelompok } from './aturan/tugas';
import { susunPengingat } from './aturan/pengingat';
import { susunWidget, WIDGET_KELUAR } from './aturan/widget';
import { apakahMalam, keDate, keTanggal, tambahHari } from './aturan/waktu';
import { DetailKelas } from './bagian/DetailKelas';
import { GantiDeadline } from './bagian/GantiDeadline';
import { Karakter, Latar, Merek } from './bagian/Gambar';
import { hidupkanBatu, pasangLirikan, senangkan } from './bagian/gerak';
import { InputCepat } from './bagian/InputCepat';
import { Judul } from './bagian/Judul';
import { pasangKaca } from './bagian/kaca';
import { Kepala, Menu, Pesan, useAlamat, type IsiPesan } from './bagian/Rangka';
import { ambilAksi } from './data/aksi';
import { apakahCoba, bacaSesi, keluar, KUNCI_AKUN, type Akun } from './data/akun';
import { isiContoh } from './data/contoh';
import { bacaSemua, DbTodu, simpanSuasana, type SemuaData } from './data/db';
import { catatIzin, diHp, hp, jadwalkan, pasangKejadian, pasangTombolKembali, perbaruiWidget, sudahIzin } from './data/hp';
import { bisaBatal } from './data/jadwal';
import { sekarang as jamSekarang, useSekarang } from './data/jam';
import { useSinkron, type StatusSinkron } from './data/pakaiSinkron';
import { serverSupabase, supabase } from './data/server';
import { tambahTugas, ubahItem } from './data/tugas';
import { HariIni, type Aksi } from './layar/HariIni';
import { Kuliah } from './layar/Kuliah';
import { Masuk } from './layar/Masuk';
import { BuatProjek } from './layar/BuatProjek';
import { DetailProjek } from './layar/DetailProjek';
import { lanjutPanduan, LANGKAH_NOTIFIKASI, Panduan } from './layar/Panduan';
import { Pengaturan } from './layar/Pengaturan';
import { Projek } from './layar/Projek';
import { TempelJadwal } from './layar/TempelJadwal';
import { UbahMatkul } from './layar/UbahMatkul';
import { teksDeadline, UbahTugas, type Deadline, type Draf } from './layar/UbahTugas';

const gagalJadwal = (e: unknown) => console.warn('Pengingat gagal dijadwalkan.', e);

/** Semua data akun, diperbarui tiap ada perubahan. */
function useData(db: DbTodu) {
  const [tersembunyi, setTersembunyi] = useState(false), terakhir = useRef<SemuaData>(undefined);
  useEffect(() => {
    // App yang ditutup dibekukan Android, dan bacaan yang terpotong mengunci database untuk sinkron latar.
    // Jadi selama tersembunyi datanya tidak dibaca lagi, dan disegarkan begitu app dibuka.
    if (!diHp) return;
    const cek = () => setTersembunyi(document.hidden);
    document.addEventListener('visibilitychange', cek);
    return () => document.removeEventListener('visibilitychange', cek);
  }, []);
  return useLiveQuery(async () => (tersembunyi && terakhir.current ? terakhir.current : (terakhir.current = await bacaSemua(db))), [db, tersembunyi]) ?? terakhir.current;
}

function useSuasana(malam: boolean) {
  useEffect(() => {
    document.documentElement.dataset.todu = malam ? 'Malam' : 'Pagi';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', malam ? '#1F3A78' : '#C0D2E0');
  }, [malam]);
}

export function App() {
  const [{ akun, catatan }, atur] = useState(() => ({ akun: bacaSesi(), catatan: '' }));

  const sesiHabis = useCallback(() => {
    const kini = bacaSesi();
    if (!kini || apakahCoba(kini)) return;
    localStorage.removeItem(KUNCI_AKUN);
    location.hash = '';
    atur({ akun: null, catatan: 'Sesimu berakhir, masuk lagi' });
  }, []);

  useEffect(() => {
    // Masuk atau keluar di tab lain langsung berlaku di tab ini.
    const tabLain = (e: StorageEvent) => { if (e.key === KUNCI_AKUN) atur({ akun: bacaSesi(), catatan: '' }); };
    addEventListener('storage', tabLain);
    const langganan = supabase?.auth.onAuthStateChange(kejadian => { if (kejadian === 'SIGNED_OUT') sesiHabis(); }).data.subscription;
    return () => { removeEventListener('storage', tabLain); langganan?.unsubscribe(); };
  }, [sesiHabis]);

  useEffect(pasangTombolKembali, []);
  useEffect(hidupkanBatu, []);
  useEffect(pasangLirikan, []);
  useLayoutEffect(pasangKaca, []);

  if (!akun) return <Luar catatan={catatan} berhasil={a => atur({ akun: a, catatan: '' })} />;
  return <Dalam key={akun.id} akun={akun} sesiHabis={sesiHabis} keluar={() => { keluar(); location.hash = ''; atur({ akun: null, catatan: '' }); }} />;
}

function Luar({ catatan, berhasil }: { catatan: string; berhasil: (a: Akun) => void }) {
  const malam = apakahMalam('otomatis', useSekarang());
  useSuasana(malam);
  // Setelah keluar, pengingat akun sebelumnya tidak boleh muncul lagi.
  useEffect(() => { jadwalkan([]).catch(gagalJadwal); perbaruiWidget(WIDGET_KELUAR).catch(gagalJadwal); }, []);
  return <><Latar malam={malam} /><Masuk catatan={catatan} berhasil={berhasil} /></>;
}

function Dalam({ akun, sesiHabis, keluar }: { akun: Akun; sesiHabis: () => void; keluar: () => void }) {
  const db = useMemo(() => new DbTodu(akun.id), [akun.id]);
  const server = useMemo(() => (supabase && !apakahCoba(akun) ? serverSupabase(akun.id) : null), [akun]);
  const sinkron = useSinkron(db, server, sesiHabis);
  const sekarang = useSekarang(), { halaman, sisa } = useAlamat();
  const data = useData(db);
  const [pilihan, setPilihan] = useState<Kelompok | null>(null);
  const [menulis, setMenulis] = useState(false);
  const [ganti, setGanti] = useState<Item | null>(null);
  const [draf, setDraf] = useState<Draf>({ teks: '' });
  const [kelasDibuka, setKelasDibuka] = useState<string | null>(null);
  const [pesan, setPesan] = useState<IsiPesan | null>(null);

  useEffect(() => {
    // Minta browser tidak membuang data Todu saat ruang penyimpanan menipis.
    navigator.storage?.persist?.();
    if (import.meta.env.DEV && akun.id === 'coba-contoh@todu.test') isiContoh(db, jamSekarang());
  }, [db, akun.id]);

  useEffect(() => {
    if (!pesan) return;
    const t = setTimeout(() => setPesan(null), 8000);
    return () => clearTimeout(t);
  }, [pesan]);

  const panduanDicek = useRef(false);
  useEffect(() => {
    // Di laptop, akun yang masih kosong langsung dibawa ke panduan, dan panduan yang belum selesai dilanjutkan.
    // Akun lama di perangkat baru menunggu datanya diambil dulu, supaya tidak dikira kosong.
    if (!data || panduanDicek.current || (server && !data.pernahSinkron)) return;
    panduanDicek.current = true;
    const ke = lanjutPanduan(data), kosong = !data.kalender.mulai && !data.jadwal.length && !data.tugas.length && !data.projek.length;
    if (ke && (data.panduan || kosong) && innerWidth >= 1024 && ['', '#/hari-ini'].includes(location.hash)) location.replace(ke);
  }, [data, server]);

  const izinDicek = useRef(false);
  useEffect(() => {
    // Di HP, yang pertama dibuka setelah masuk adalah izin notifikasi. Cukup sekali di tiap HP.
    if (!diHp || !data || izinDicek.current || (server && !data.pernahSinkron)) return;
    izinDicek.current = true;
    if (sudahIzin() || !['', '#/hari-ini'].includes(location.hash)) return;
    hp.keadaan().then(k => { if (k.notifikasi && k.baterai) catatIzin(); else location.replace(`#/panduan/${LANGKAH_NOTIFIKASI}`); });
  }, [data, server]);

  useEffect(() => pasangKejadian('titipan', () => {
    // Pesan yang dibagikan dari app lain langsung dibuka sebagai draf tugas.
    hp.titipan().then(t => {
      if (!t.teks.trim()) return;
      setMenulis(false); setKelasDibuka(null); setGanti(null); setPesan(null);
      setDraf({ teks: '', titipan: t });
      if (location.hash.startsWith('#/hari-ini/tugas/baru')) return;
      location.hash = '#/hari-ini/tugas/baru';
    }).catch(e => console.warn('Pesan yang dibagikan tidak terbaca.', e));
  }), []);

  useEffect(() => pasangKejadian('aksi', () => {
    ambilAksi(db).then(beres => {
      if (!beres.length) return;
      senangkan();
      setPesan({ teks: beres.length === 1 ? `${beres[0].nama} selesai` : `${beres.length} tugas selesai`, batal: () => { for (const b of beres) b.batal(); } });
    }).catch(e => console.warn('Tombol notifikasi belum diterapkan.', e));
  }), [db]);

  const tulis = halaman === 'hari-ini' && sisa[0] === 'tulis';
  useEffect(() => {
    // Tombol tambah di widget langsung membuka input cepat.
    if (!tulis) return;
    setMenulis(true);
    location.replace('#/hari-ini');
  }, [tulis]);

  const kini = keTanggal(sekarang);
  useEffect(() => {
    // Pengingat di HP dihitung ulang tiap ada perubahan dan tiap ganti hari.
    if (!diHp || !data) return;
    const t = setTimeout(() => {
      hp.catatan().then(c => jadwalkan(susunPengingat(data, jamSekarang(), c.tunda))).catch(gagalJadwal);
      perbaruiWidget(susunWidget(data, jamSekarang())).catch(gagalJadwal);
    }, 1000);
    return () => clearTimeout(t);
  }, [data, kini]);

  const malam = apakahMalam(data?.suasana ?? 'otomatis', sekarang);
  useSuasana(malam);
  if (!data) return null;

  if (server && !data.pernahSinkron && sinkron.jalan) return <><Latar malam={malam} /><div className="app"><Kabar atas="Sebentar" judul="Mengambil tugasmu" teks="Tugas dan jadwal dari perangkat lain sedang diambil." /></div></>;

  const items = susunItem(data, sekarang), hariIni = keTanggal(sekarang);
  const tandai = (i: Item, selesaiPada: number | null) => ubahItem(db, i, { selesaiPada });
  const aksi: Aksi = {
    selesaikan: async (i, saatBatal) => { senangkan(); await tandai(i, jamSekarang().getTime()); setPesan({ teks: `${i.nama} selesai`, batal: () => { saatBatal(); tandai(i, null); } }); },
    batalkan: i => { tandai(i, null); setPesan(null); },
    kerjakan: i => { ubahItem(db, i, { sudahDitanya: true }); },
    gantiDeadline: setGanti,
    bukaKelas: setKelasDibuka,
    hapus: async i => { await ubahItem(db, i, { dilewati: true }); setPesan({ teks: `${i.nama} dihapus`, batal: () => ubahItem(db, i, { dilewati: false }) }); },
  };
  // Diganti, bukan ditambah ke riwayat, supaya tombol kembali tidak membuka isian yang sudah disimpan.
  const keHariIni = () => location.replace('#/hari-ini');
  const tersimpan = (d: Deadline | null, p: IsiPesan) => {
    keHariIni();
    setPilihan(kelompokDari({ tanggal: d?.tanggal ?? null, jam: d?.jam ?? null }, jamSekarang()));
    setPesan(p);
  };
  const tugasBaru = (d: Draf) => { setDraf(d); setKelasDibuka(null); location.hash = '#/hari-ini/tugas/baru'; };
  const cepat = {
    baca: (teks: string) => {
      const b = bacaTugas(teks, data, sekarang), m = data.matkul.find(m => m.id === b.matkulId);
      return [m?.singkatan, b.tanggal && teksDeadline({ tanggal: b.tanggal, jam: b.jam }), b.ulangi && 'Tiap minggu'].filter(t => !!t) as string[];
    },
    simpan: async (teks: string) => {
      const { tanggal, jam, ...isi } = bacaTugas(teks, data, jamSekarang());
      const batal = await bisaBatal(db, [db.tugas], () => tambahTugas(db, { ...isi, tanggal, jam, catatan: '', link: '' }));
      tersimpan(tanggal ? { tanggal, jam } : null, { teks: 'Tugas ditambah', batal });
    },
    lengkap: (teks: string) => tugasBaru({ teks }),
  };

  const adaDeadline = new Set(items.flatMap(i => (i.tanggal && !i.selesaiPada ? [i.tanggal] : [])));

  // Layar yang dibuka dari layar lain tidak memakai menu bawah di HP.
  const diTugas = halaman === 'hari-ini' && sisa[0] === 'tugas', tugasUbah = diTugas ? data.tugas.find(t => t.id === sisa[1]) : undefined;
  const jadwalUbah = halaman === 'kuliah' && sisa[0] === 'matkul' ? data.jadwal.find(j => j.id === sisa[1]) : undefined;
  const matkulUbah = data.matkul.find(m => m.id === jadwalUbah?.matkulId), diUbahTugas = !!tugasUbah || (diTugas && sisa[1] === 'baru');
  const projekBuka = halaman === 'projek' ? data.projek.find(p => p.id === sisa[0]) : undefined, projekBaru = halaman === 'projek' && sisa[0] === 'baru';
  const dalam = halaman === 'pengaturan' || halaman === 'panduan' || diUbahTugas || projekBaru || !!projekBuka || (halaman === 'kuliah' && (sisa[0] === 'tempel' || !!matkulUbah));
  // Hari Minggu tidak ada kuliah, jadi yang dibuka langsung Senin.
  const hariKuliah = /^\d{4}-\d\d-\d\d$/.test(sisa[0] ?? '') && keDate(sisa[0]).getDay() ? sisa[0] : keDate(hariIni).getDay() ? hariIni : tambahHari(hariIni, 1);
  const layar = halaman === 'panduan' ? <Panduan key={sisa[0]} ke={Number(sisa[0]) || 1} data={data} db={db} hariIni={hariIni} sekarang={sekarang} pesan={setPesan} />
    : halaman === 'pengaturan' ? <Pengaturan bagian={sisa[0]} rinci={sisa[1]} data={data} db={db} hariIni={hariIni} sekarang={sekarang} email={akun.email} keadaan={keadaanSinkron(!!server, sinkron)} pilihSuasana={s => { simpanSuasana(db, s); }} keluar={keluar} pesan={setPesan} />
    : diUbahTugas ? <UbahTugas key={tugasUbah?.id ?? `baru ${draf.titipan?.teks ?? ''}`} data={data} db={db} sekarang={sekarang} adaDeadline={adaDeadline} tugas={tugasUbah} dibuka={sisa[2]} draf={draf} pesan={setPesan} tutup={keHariIni} tersimpan={tersimpan} />
    : matkulUbah ? <UbahMatkul key={jadwalUbah!.id} data={data} jadwal={jadwalUbah!} matkul={matkulUbah} db={db} hariIni={hariIni} pesan={setPesan} />
    : halaman === 'kuliah' && dalam ? <TempelJadwal data={data} db={db} pesan={setPesan} />
    : halaman === 'kuliah' ? <Kuliah data={data} db={db} hariIni={hariIni} tanggal={hariKuliah} pesan={setPesan} />
    : projekBaru ? <BuatProjek data={data} db={db} hariIni={hariIni} adaDeadline={adaDeadline} pesan={setPesan} />
    : projekBuka ? <DetailProjek key={projekBuka.id} data={data} db={db} projek={projekBuka} hariIni={hariIni} sekarang={jamSekarang} adaDeadline={adaDeadline} pesan={setPesan} />
    : halaman === 'projek' ? <Projek projek={data.projek} langkah={data.langkah} hariIni={hariIni} />
    : <HariIni panduan={lanjutPanduan(data)} isi={susunHariIni(items, sekarang)} kelas={kelasHariIni(data, hariIni, sekarang)} sekarang={sekarang} pilihan={pilihan} pilih={setPilihan} aksi={aksi} />;
  const kelasDetail = kelasDibuka && kelasTanggal(data, hariIni).find(k => k.jadwal.id === kelasDibuka);

  return (
    <>
      <Latar malam={malam} />
      <div className={`app di-${halaman} ${dalam ? 'di-dalam' : ''}`}>
        {halaman === 'panduan' ? <header className="kepala"><Merek /></header> : (
          <>
            <Kepala sekarang={sekarang} kesibukan={kesibukanTanggal(data, hariIni)} />
            <Menu halaman={halaman} tambah={() => setMenulis(true)} />
          </>
        )}
        {layar}
        {halaman === 'hari-ini' && !dalam && <InputCepat {...cepat} />}
        <Pesan pesan={pesan} tutup={() => setPesan(null)} />
      </div>
      {menulis && <InputCepat melayang {...cepat} tutup={() => setMenulis(false)} />}
      {kelasDetail && <DetailKelas kelas={kelasDetail} tanggal={hariIni} tugas={items.filter(i => i.matkulId === kelasDetail.matkul.id && !i.selesaiPada)}
        buka={i => { setKelasDibuka(null); location.hash = alamatTugas(i)!; }} tambah={() => tugasBaru({ teks: '', matkulId: kelasDetail.matkul.id })} tutup={() => setKelasDibuka(null)} />}
      {ganti && (
        <GantiDeadline keterangan={`${ganti.nama}, ${sisaWaktu(ganti, sekarang).utama.toLowerCase()}.`} hariIni={hariIni}
          adaDeadline={adaDeadline} tutup={() => setGanti(null)}
          pakai={async tanggal => {
            await ubahItem(db, ganti, { pindah: tanggal, sudahDitanya: false });
            setGanti(null);
            setPesan({ teks: 'Deadline diganti', batal: () => ubahItem(db, ganti, { pindah: ganti.tanggal, sudahDitanya: ganti.sudahDitanya }) });
          }} />
      )}
    </>
  );
}

function keadaanSinkron(adaServer: boolean, { gagal, menunggu }: StatusSinkron) {
  if (!adaServer) return 'Akun percobaan, tanpa sinkron';
  if (menunggu) return gagal ? `${menunggu} perubahan menunggu internet` : 'Mengirim perubahan';
  return gagal ? 'Belum bisa tersambung ke server' : 'Semua data tersinkron';
}

const Kabar = ({ atas, judul, teks }: { atas: string; judul: string; teks: string }) => (
  <main className="hari-ini">
    <section className="dulu"><p className="atas-judul">{atas}</p><Judul>{judul}</Judul></section>
    <Karakter jenis="libur" />
    <section className="tugas"><p className="kartu kaca kosong">{teks}</p></section>
  </main>
);
