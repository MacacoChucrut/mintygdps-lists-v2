create table public.players (
  id bigint generated always as identity primary key,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  country text not null default '' check (country ~ '^([A-Z]{2})?$'),
  user_id uuid unique references auth.users(id) on delete set null
);
create unique index on public.players (lower(name));

-- Profiles for everyone already on the lists
insert into public.players (name)
select n from (select username n from public.records union all select verifier from public.levels
  union all select unnest(creators) from public.levels) t
where btrim(n) <> '' and char_length(n) <= 40
on conflict do nothing;

-- Names added by admins get a profile too
create function public.sync_record() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.players (name) values (new.username) on conflict do nothing;
  select name into new.username from public.players where lower(name) = lower(new.username);
  return new;
end $$;
create trigger sync_record before insert or update of username on public.records
  for each row execute function public.sync_record();

create function public.sync_level() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.players (name) select n from unnest(new.creators || new.verifier) n
    where btrim(n) <> '' and char_length(n) <= 40 on conflict do nothing;
  return new;
end $$;
create trigger sync_level before insert or update of verifier, creators on public.levels
  for each row execute function public.sync_level();

-- Renaming a player renames them everywhere
create function public.rename_player() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.records set username = new.name where lower(username) = lower(old.name);
  update public.levels set verifier = new.name where lower(verifier) = lower(old.name);
  update public.levels set creators = array_replace(creators, old.name, new.name) where old.name = any(creators);
  return new;
end $$;
create trigger rename_player after update of name on public.players
  for each row when (old.name is distinct from new.name) execute function public.rename_player();

create function public.link_player(player bigint, account uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'access denied'; end if;
  update public.players set user_id = null where user_id = account;
  update public.players set user_id = account where id = player;
end $$;

alter table public.players enable row level security;
create policy "public read" on public.players for select to anon, authenticated using (true);
create policy "own insert" on public.players for insert to authenticated with check (user_id = auth.uid());
create policy "own update" on public.players for update to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
revoke all on public.players from anon, authenticated;
grant select (id, name, country) on public.players to anon;
grant select, insert (name, country, user_id), update (name, country) on public.players to authenticated;

update public.records set username = username;