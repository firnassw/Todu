-- Database Todu di Supabase. Tempel seluruhnya di SQL Editor, lalu Run. Aman dijalankan ulang.
--
-- Satu tabel menampung semua jenis data (tugas, matkul, projek, dan seterusnya).
-- App selalu membaca dari perangkat, server hanya menyimpan dan meneruskan,
-- jadi menambah jenis data baru nanti tidak perlu mengubah database lagi.

create table if not exists public.baris (
  pemilik   uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  tabel     text        not null check (length(tabel) between 1 and 40),
  id        text        not null check (length(id) between 1 and 64),
  isi       jsonb       not null check (octet_length(isi::text) <= 65536),
  diubah    bigint      not null,
  dihapus   bigint,
  tersimpan timestamptz not null default now(),
  primary key (pemilik, tabel, id)
);

create index if not exists baris_tarik on public.baris (pemilik, tersimpan);

-- Kalau satu item diubah di dua perangkat, perubahan terakhir yang dipakai.
create or replace function public.baris_terima() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Perangkat yang jamnya terlalu maju tidak boleh menang terus.
  new.diubah := least(new.diubah, floor(extract(epoch from clock_timestamp()) * 1000)::bigint);
  if tg_op = 'UPDATE' and new.diubah <= old.diubah then
    return null;
  end if;
  new.tersimpan := clock_timestamp();
  return new;
end $$;

drop trigger if exists baris_terima on public.baris;
create trigger baris_terima before insert or update on public.baris
  for each row execute function public.baris_terima();

-- Data tiap akun terpisah. Tanpa login, tidak ada yang bisa dibaca atau ditulis.
alter table public.baris enable row level security;
revoke all on public.baris from anon, authenticated;
grant select, insert, update on public.baris to authenticated;

drop policy if exists "baca milik sendiri" on public.baris;
create policy "baca milik sendiri" on public.baris for select to authenticated
  using ((select auth.uid()) = pemilik);

drop policy if exists "tambah milik sendiri" on public.baris;
create policy "tambah milik sendiri" on public.baris for insert to authenticated
  with check ((select auth.uid()) = pemilik);

drop policy if exists "ubah milik sendiri" on public.baris;
create policy "ubah milik sendiri" on public.baris for update to authenticated
  using ((select auth.uid()) = pemilik) with check ((select auth.uid()) = pemilik);
