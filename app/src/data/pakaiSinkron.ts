import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import type { DbTodu } from './db';
import { SesiHabis } from './server';
import { jumlahMenunggu, sinkronkan, type Server } from './sinkron';

export type StatusSinkron = { jalan: boolean; gagal: boolean; menunggu: number };

const TIAP = 30_000;
const TUNDA = 800;

/** Sinkron saat app dibuka, internet kembali, ada perubahan, dan tiap 30 detik selama app terlihat. */
export function useSinkron(db: DbTodu, server: Server | null, sesiHabis: () => void): StatusSinkron {
  const [status, setStatus] = useState<StatusSinkron>({ jalan: !!server, gagal: false, menunggu: 0 });

  useEffect(() => {
    if (!server) return;
    let berhenti = false, sedang = false, lagi = false, tunda = 0;
    const atur = (s: Partial<StatusSinkron>) => { if (!berhenti) setStatus(lama => ({ ...lama, ...s })); };

    const jalankan = async () => {
      if (berhenti) return;
      if (!navigator.onLine) return atur({ jalan: false, gagal: true });
      if (sedang) { lagi = true; return; }
      sedang = true;
      do {
        lagi = false;
        atur({ jalan: true });
        try {
          await sinkronkan(db, server);
          atur({ jalan: false, gagal: false });
        } catch (e) {
          if (e instanceof SesiHabis && !berhenti) sesiHabis();
          else if (navigator.onLine) console.warn('Sinkron gagal, dicoba lagi nanti.', e);
          atur({ jalan: false, gagal: true });
          lagi = false;
        }
      } while (lagi && !berhenti);
      sedang = false;
    };

    const terlihat = () => { if (!document.hidden) jalankan(); };
    const pantau = liveQuery(() => jumlahMenunggu(db)).subscribe(menunggu => {
      atur({ menunggu });
      clearTimeout(tunda);
      if (menunggu) tunda = window.setTimeout(jalankan, TUNDA);
    });
    const berkala = setInterval(terlihat, TIAP);
    document.addEventListener('visibilitychange', terlihat);
    addEventListener('online', jalankan);
    jalankan();

    return () => {
      berhenti = true;
      pantau.unsubscribe();
      clearTimeout(tunda);
      clearInterval(berkala);
      document.removeEventListener('visibilitychange', terlihat);
      removeEventListener('online', jalankan);
    };
  }, [db, server, sesiHabis]);

  return status;
}
