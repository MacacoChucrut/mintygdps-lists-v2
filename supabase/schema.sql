create table public.levels (
  id bigint generated always as identity primary key,
  list text not null check (list in ('demonlist','pemonlist','challengelist','unratedlist','impossiblelist')),
  position numeric not null,
  path text not null,
  gd_id bigint,
  name text not null,
  creators text[] not null default '{}',
  verifier text not null,
  verification text not null default '',
  showcase text not null default '',
  fps text not null default '',
  world_record text not null default '',
  initial_placement text not null default '',
  tags text[] not null default '{}',
  unique (list, path)
);

create table public.records (
  id bigint generated always as identity primary key,
  level_id bigint not null references public.levels(id) on delete cascade,
  username text not null,
  link text not null default '#'
);

alter table public.levels enable row level security;
alter table public.records enable row level security;
create policy "lectura publica" on public.levels for select to anon, authenticated using (true);
create policy "lectura publica" on public.records for select to anon, authenticated using (true);
grant select on public.levels, public.records to anon, authenticated;
grant select, insert, update, delete on public.levels, public.records to service_role;