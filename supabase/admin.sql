create table public.packs (
  id bigint generated always as identity primary key,
  list text not null,
  name text not null,
  levels text[] not null default '{}',
  unique (list, name)
);
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.packs enable row level security;
alter table public.admins enable row level security;

create function public.is_admin() returns boolean language sql security definer set search_path = '' as
$$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;
grant execute on function public.is_admin() to anon, authenticated;

create policy "lectura publica" on public.packs for select to anon, authenticated using (true);
create policy "admins" on public.packs for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins" on public.levels for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins" on public.records for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.packs to anon;
grant select, insert, update, delete on public.packs, public.levels, public.records to authenticated, service_role;