alter table public.players
  add column bio text not null default '' check (char_length(bio) <= 160),
  add column youtube text not null default '' check (youtube ~ '^(https://(www\.)?(youtube\.com|youtu\.be)/.*)?$'),
  add column discord text not null default '' check (char_length(discord) <= 40);
grant select (bio, youtube, discord) on public.players to anon;
grant insert (bio, youtube, discord), update (bio, youtube, discord) on public.players to authenticated;