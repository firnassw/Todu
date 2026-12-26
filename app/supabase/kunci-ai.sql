-- API key Gemini tiap pengguna. Isinya dienkripsi Supabase Vault, dan hanya fungsi server "ai" yang bisa membacanya.
-- Aman dijalankan ulang.

create schema if not exists pribadi;
revoke all on schema pribadi from public, anon, authenticated;

create table if not exists pribadi.kunci_ai (
  pemilik uuid primary key references auth.users (id) on delete cascade,
  rahasia uuid not null,
  dihapus timestamptz
);
alter table pribadi.kunci_ai enable row level security;
revoke all on pribadi.kunci_ai from public, anon, authenticated;

-- Barisnya hilang berarti key-nya ikut hilang dari Vault, juga kalau akunnya dihapus.
create or replace function pribadi.buang_rahasia() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where id = old.rahasia;
  return null;
end $$;
revoke all on function pribadi.buang_rahasia() from public, anon, authenticated;

drop trigger if exists buang_rahasia on pribadi.kunci_ai;
create trigger buang_rahasia after delete on pribadi.kunci_ai
  for each row execute function pribadi.buang_rahasia();

-- simpan dan pulihkan mengembalikan 4 karakter terakhir, baca mengembalikan key-nya.
-- hapus masih bisa dipulihkan selama satu menit, untuk tombol Batalkan. Setelah itu buang menghapusnya dari Vault.
create or replace function public.kunci_ai(p_aksi text, p_pemilik uuid, p_kunci text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  baris pribadi.kunci_ai;
begin
  delete from pribadi.kunci_ai k where k.dihapus < now() - interval '1 minute';
  select * into baris from pribadi.kunci_ai k where k.pemilik = p_pemilik for update;

  if p_aksi = 'simpan' then
    if baris.pemilik is null then
      insert into pribadi.kunci_ai (pemilik, rahasia) values (p_pemilik, vault.create_secret(p_kunci, 'kunci-ai-' || p_pemilik));
    else
      perform vault.update_secret(baris.rahasia, p_kunci);
      update pribadi.kunci_ai k set dihapus = null where k.pemilik = p_pemilik;
    end if;
    return right(p_kunci, 4);
  elsif p_aksi = 'baca' then
    return (select s.decrypted_secret from vault.decrypted_secrets s where s.id = baris.rahasia and baris.dihapus is null);
  elsif p_aksi = 'hapus' then
    update pribadi.kunci_ai k set dihapus = now() where k.pemilik = p_pemilik and k.dihapus is null;
    return null;
  elsif p_aksi = 'pulihkan' then
    update pribadi.kunci_ai k set dihapus = null where k.pemilik = p_pemilik;
    return (select right(s.decrypted_secret, 4) from vault.decrypted_secrets s where s.id = baris.rahasia);
  elsif p_aksi = 'buang' then
    delete from pribadi.kunci_ai k where k.pemilik = p_pemilik and k.dihapus is not null;
    return null;
  end if;
  raise exception 'aksi tidak dikenal';
end $$;

revoke all on function public.kunci_ai(text, uuid, text) from public, anon, authenticated;
grant execute on function public.kunci_ai(text, uuid, text) to service_role;
