// Edge Function "ai". Semua aturannya ada di layanan.ts, di sini hanya sambungan ke Supabase.
// verify_jwt dimatikan karena loginnya diperiksa sendiri di bawah, lewat server Auth.
import { layanan, type Gudang } from './layanan.ts';
import { GagalAi } from './pecah.ts';

const alamat = Deno.env.get('SUPABASE_URL')!;
const baru = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default as string | undefined, lama = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const kunciServer: Record<string, string> = baru ? { apikey: baru } : { apikey: lama!, Authorization: `Bearer ${lama}` };

const siapa = async (r: Request) => {
  const tanda = r.headers.get('authorization');
  if (!tanda?.startsWith('Bearer ')) return null;
  const j = await fetch(`${alamat}/auth/v1/user`, { headers: { apikey: kunciServer.apikey, Authorization: tanda } });
  if (j.status >= 500) throw new GagalAi('sibuk', 'Server sedang sibuk');
  return j.ok ? ((await j.json()) as { id: string }).id : null;
};

const gudang: Gudang = async (p_aksi, p_pemilik, p_kunci) => {
  const r = await fetch(`${alamat}/rest/v1/rpc/kunci_ai`, { method: 'POST', headers: { ...kunciServer, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_aksi, p_pemilik, p_kunci }) });
  if (!r.ok) { console.error('kunci_ai', p_aksi, r.status); throw new GagalAi('sibuk', 'Server sedang sibuk'); }
  return r.json();
};

Deno.serve(layanan({ siapa, gudang, nanti: kerja => EdgeRuntime.waitUntil(kerja) }));
