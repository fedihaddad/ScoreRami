-- Score Rami: live scores shared by QR code.
-- Run once in Supabase: SQL Editor, New query, paste everything, Run.
-- Running it again is safe and keeps the games.

create extension if not exists pg_cron;

create table if not exists public.games (
  id          text primary key,
  secret_hash bytea not null,
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  ended_at    timestamptz
);

-- Nobody reads or writes the table directly, only through the two functions below.
alter table public.games enable row level security;
revoke all on public.games from anon, authenticated;

-- The phone that keeps the score. Only the holder of the secret can change a game.
create or replace function public.publish_game(p_id text, p_secret text, p_data jsonb, p_ended boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  h bytea := sha256(convert_to(p_secret, 'UTF8'));
begin
  if p_id is null or p_id !~ '^[a-z0-9]{12,32}$' or p_secret is null or length(p_secret) not between 24 and 100 then
    raise exception 'bad id or secret';
  end if;
  if p_data is null or octet_length(p_data::text) > 60000 then
    raise exception 'bad data';
  end if;
  if not exists (select 1 from public.games where id = p_id)
     and (select count(*) from public.games) >= 5000 then
    raise exception 'too many games';
  end if;
  insert into public.games as g (id, secret_hash, data, ended_at)
  values (p_id, h, p_data, case when p_ended then now() end)
  on conflict (id) do update
    set data = excluded.data,
        updated_at = now(),
        ended_at = case when p_ended then coalesce(g.ended_at, now()) end
    where g.secret_hash = h;
  if not found then
    raise exception 'not allowed';
  end if;
end $$;

-- The phones that scan the QR code. They must know the game's id; games cannot be listed.
create or replace function public.get_game(p_id text)
returns table (data jsonb, updated_at timestamptz, ended_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select g.data, g.updated_at, g.ended_at from public.games g
  where g.id = p_id
    and (g.ended_at is null or g.ended_at > now() - interval '2 hours')
    and g.updated_at > now() - interval '24 hours'
$$;

revoke all on function public.publish_game(text, text, jsonb, boolean) from public;
revoke all on function public.get_game(text) from public;
grant execute on function public.publish_game(text, text, jsonb, boolean) to anon, authenticated;
grant execute on function public.get_game(text) to anon, authenticated;

-- Every 10 minutes: delete games finished 2 hours ago, or left untouched for 24 hours.
select cron.schedule('score-rami-cleanup', '*/10 * * * *', $$
  delete from public.games
  where ended_at < now() - interval '2 hours' or updated_at < now() - interval '24 hours'
$$);
