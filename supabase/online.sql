-- Rami online: the referee. It deals, hides each hand, checks every move and counts the score.
-- Run once in Supabase, after setup.sql: SQL Editor, New query, paste everything, Run.
-- Running it again is safe and keeps the tables being played.
--
-- Cards are numbers: 0-103 are two packs (suit = n % 52 / 13, rank = n % 13 + 1), 104-107 are jokers.
-- Seats count from 1 here and from 0 in what the page receives.

create extension if not exists pg_cron;
create schema if not exists rami;
revoke all on schema rami from public, anon, authenticated;

create table if not exists rami.rooms (
  id text primary key,
  n int not null, team boolean not null, lim int not null,
  phase text not null default 'lobby',      -- lobby, deal, play, round, over
  names text[] not null, toks text[] not null,
  score int[] not null,                     -- per side: two teams, or one per player
  pls int[] not null,                       -- placé penalties of this round, per side
  stock int[] not null default '{}', pile int[] not null default '{}',
  down boolean[] not null, moved boolean[] not null, fr boolean[] not null,
  starter int not null default 1, turn int not null default 1,
  drawn boolean not null default false, must int,
  turn_at timestamptz not null default now(),
  rounds jsonb not null default '[]', log jsonb not null default '[]',
  v int not null default 1,
  updated_at timestamptz not null default now(), ended_at timestamptz
);
create table if not exists rami.hands (
  room text references rami.rooms on delete cascade, seat int, cards int[] not null, primary key (room, seat)
);
create table if not exists rami.melds (
  room text references rami.rooms on delete cascade, pos int, seat int not null, cards int[] not null, primary key (room, pos)
);
alter table rami.rooms add column if not exists icons int[] not null default '{}';  -- each seat's picture, by number
alter table rami.rooms add column if not exists high jsonb;                         -- best first meld of the round {p, x}
alter table rami.rooms enable row level security;
alter table rami.hands enable row level security;
alter table rami.melds enable row level security;
-- When each player's phone last called, and how it went quiet: 'out' pressed leave, 'away' closed or left the page.
create table if not exists rami.seen (
  room text references rami.rooms on delete cascade, seat int, at timestamptz not null default now(), gone text, primary key (room, seat)
);
alter table rami.seen enable row level security;

-- One word per seat: on, out, away, or off when the phone stopped calling without a word (connection lost).
create or replace function rami.here(p_room text, n int) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_agg(coalesce(x.gone, case when x.at < now() - interval '15 seconds' then 'off' else 'on' end) order by s)
  from generate_series(1, n) s left join rami.seen x on x.room = p_room and x.seat = s $$;

-- May the others play for the one everybody waits for? After 90 seconds, or at once if they left the game.
create or replace function rami.late(r rami.rooms) returns boolean
language sql stable set search_path = '' as $$
  select r.turn_at < now() - interval '90 seconds' or exists (select 1 from rami.seen x where x.room = r.id and x.gone = 'out'
    and x.seat = case when r.phase = 'deal' then (r.starter + r.n - 2) % r.n + 1 else r.turn end) $$;

-- Is this a formet? Returns the cards in order and what they are worth, or nulls.
create or replace function rami.norm(c int[], out cards int[], out pts int)
language plpgsql immutable set search_path = '' as $$
declare
  k int := cardinality(c);
  nat int[] := array(select x from unnest(c) x where x < 104 order by x % 52);
  jok int[] := array(select x from unnest(c) x where x >= 104 order by x);
  nn int := cardinality(nat); ranks int; suits int; ace boolean; hi boolean; lo int; mx int; extra int; p int; x int; ji int; res int[]; s int;
begin
  if k is null or k < 3 or k > 13 or nn <= cardinality(jok) then return; end if;
  select count(distinct q % 13), count(distinct q % 52 / 13), bool_or(q % 13 = 0) into ranks, suits, ace from unnest(nat) q;
  if ranks = 1 and suits = nn and k <= 4 then
    p := nat[1] % 13 + 1;
    cards := nat || jok; pts := k * case when p = 1 then 11 else least(p, 10) end;
    return;
  end if;
  if suits <> 1 or ranks <> nn then return; end if;
  foreach hi in array array[true, false] loop
    select min(r), max(r) into lo, mx from (select case when hi and q % 13 = 0 then 14 else q % 13 + 1 end r from unnest(nat) q) t;
    extra := k - (mx - lo + 1);
    if extra >= 0 then
      p := least(extra, 14 - mx); mx := mx + p; lo := lo - (extra - p);
      if lo >= 1 then
        res := '{}'; s := 0; ji := 1;
        for p in lo..mx loop
          x := (select q from unnest(nat) q where q % 13 + 1 = case when p = 14 then 1 else p end and (p <> 1 or not hi) limit 1);
          if x is null then x := jok[ji]; ji := ji + 1; end if;
          res := res || x; s := s + case when p = 14 then 11 when p > 10 then 10 else p end;
        end loop;
        cards := res; pts := s;
        return;
      end if;
    end if;
  end loop;
end $$;

-- Taking a joker off the table. In a run: with the very card it stands for. In a set (A A joker) it stands for
-- no suit in particular, so every missing card must be given. Returns the new formet and the joker, or nulls.
create or replace function rami.swap(m int[], c int[], out cards int[], out jok int)
language plpgsql immutable set search_path = '' as $$
declare nat int[] := array(select x from unnest(m) x where x < 104); i int; a int[]; q record;
begin
  if exists (select 1 from unnest(c) x where x >= 104) then return; end if;
  if (select count(distinct x % 13) from unnest(nat) x) = 1 then
    select * into q from rami.norm(nat || c);
    if q.cards is not null and cardinality(q.cards) = 4 and cardinality(nat) < cardinality(m) then
      cards := q.cards; jok := (select x from unnest(m) x where x >= 104 limit 1);
    end if;
    return;
  end if;
  if cardinality(c) <> 1 then return; end if;
  for i in 1..cardinality(m) loop
    continue when m[i] < 104;
    a := m; a[i] := c[1];
    select * into q from rami.norm(a);
    if q.cards = a then cards := a; jok := m[i]; return; end if;
  end loop;
end $$;

create or replace function rami.side(r rami.rooms, seat int) returns int
language sql immutable set search_path = '' as $$ select case when r.team then (seat - 1) % 2 + 1 else seat end $$;

-- What a hand costs: as 11, faces 10, joker 20.
create or replace function rami.worth(c int[]) returns int
language sql immutable set search_path = '' as $$
  select coalesce(sum(case when x >= 104 then 20 when x % 13 = 0 then 11 else least(x % 13 + 1, 10) end), 0)::int from unnest(c) x $$;

-- Could this card have been placed on the table, added to a formet or given for its joker?
create or replace function rami.placeable(p_room text, c int) returns boolean
language sql stable set search_path = '' as $$
  select c < 104 and exists (select 1 from rami.melds m where m.room = p_room and ((rami.norm(m.cards || c)).cards is not null or (rami.swap(m.cards, array[c])).cards is not null)) $$;

-- Friche alone: four doubles, or three doubles and a joker. A double is the very same card twice.
create or replace function rami.bad_hand(c int[]) returns boolean
language sql immutable set search_path = '' as $$
  select d >= 4 or (d >= 3 and exists (select 1 from unnest(c) x where x >= 104))
  from (select count(*) d from (select 1 from unnest(c) x where x < 104 group by x % 52 having count(*) = 2) q) t $$;

create or replace function rami.say(r rami.rooms, seat int, a text, x int default null) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(e order by o), '[]') from (
    select e, o from jsonb_array_elements(r.log || jsonb_build_object('p', seat - 1, 'a', a, 'x', x)) with ordinality t(e, o) order by o desc limit 6) q $$;

-- What one seat may see. Other hands are only counted, until the round is over.
create or replace function rami.view(r rami.rooms, seat int) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'v', r.v, 'n', r.n, 'team', r.team, 'limit', r.lim, 'phase', r.phase, 'names', to_jsonb(r.names), 'icons', (select jsonb_agg(r.icons[s] order by s) from generate_series(1, r.n) s), 'seat', seat - 1, 'here', rami.here(r.id, r.n))
  || case when seat is null or r.phase = 'lobby' then '{}'::jsonb else jsonb_build_object(
    'score', r.score, 'pls', r.pls, 'stock', cardinality(r.stock), 'pile', cardinality(r.pile), 'top', r.pile[cardinality(r.pile)], 'heap', to_jsonb(r.pile[greatest(1, cardinality(r.pile) - 3):]),
    'down', r.down, 'fr', r.fr, 'starter', r.starter - 1, 'turn', r.turn - 1, 'drawn', r.drawn,
    'must', case when seat = r.turn then r.must end,
    'late', rami.late(r),
    'rounds', r.rounds, 'log', r.log, 'high', r.high,
    'hand', coalesce((select to_jsonb(cards) from rami.hands h where h.room = r.id and h.seat = view.seat), '[]'),
    'bad', r.phase = 'play' and not r.moved[seat] and not exists (select 1 from rami.melds m where m.room = r.id) and coalesce((select rami.bad_hand(cards) from rami.hands h where h.room = r.id and h.seat = view.seat), false),
    'counts', (select jsonb_agg(coalesce(cardinality(h.cards), 0) order by s) from generate_series(1, r.n) s left join rami.hands h on h.room = r.id and h.seat = s),
    'melds', coalesce((select jsonb_agg(jsonb_build_object('p', m.seat - 1, 'c', m.cards) order by m.pos) from rami.melds m where m.room = r.id), '[]'),
    'shown', case when r.phase in ('round', 'over') then (select jsonb_agg(h.cards order by h.seat) from rami.hands h where h.room = r.id) end) end $$;

create or replace function rami.save(inout r rami.rooms) language plpgsql set search_path = '' as $$
begin
  r.v := r.v + 1; r.updated_at := now();
  update rami.rooms set phase = r.phase, names = r.names, toks = r.toks, score = r.score, pls = r.pls, stock = r.stock, pile = r.pile,
    down = r.down, moved = r.moved, fr = r.fr, starter = r.starter, turn = r.turn, drawn = r.drawn, must = r.must, turn_at = r.turn_at,
    rounds = r.rounds, log = r.log, icons = r.icons, high = r.high, v = r.v, updated_at = r.updated_at, ended_at = r.ended_at where id = r.id;
end $$;

create or replace function rami.deal(inout r rami.rooms) language plpgsql volatile set search_path = '' as $$
declare deck int[] := array(select x from generate_series(0, 107) x order by gen_random_uuid()); s int; k int; i int := 1;
begin
  delete from rami.hands where room = r.id;
  delete from rami.melds where room = r.id;
  for s in 1..r.n loop
    k := case when s = r.starter then 15 else 14 end;
    insert into rami.hands values (r.id, s, deck[i:i + k - 1]);
    i := i + k;
  end loop;
  r.stock := deck[i:108]; r.pile := '{}'; r.turn := r.starter; r.drawn := true; r.must := null; r.high := null; r.turn_at := now(); r.phase := 'play';
  r.down := array_fill(false, array[r.n]); r.moved := r.down; r.fr := r.down; r.pls := array_fill(0, array[cardinality(r.score)]);
end $$;

-- The round is over. closer null: friche, nobody scores except for placé, and the same player starts again.
create or replace function rami.finish(inout r rami.rooms, closer int, spare int) language plpgsql set search_path = '' as $$
declare w int := case when closer is not null then rami.side(r, closer) end; v int[] := r.pls; s int; d int; t int; others int := 0;
begin
  if w is not null then
    for s in 1..cardinality(r.score) loop
      continue when s = w;
      select count(*) filter (where r.down[q]), count(*) into d, t from generate_series(1, r.n) q where rami.side(r, q) = s;
      others := others + d;
      v[s] := v[s] + spare * 50 + case when d = 0 then 200 else (t - d) * 100 + (select sum(rami.worth(h.cards)) from rami.hands h where h.room = r.id and rami.side(r, h.seat) = s and r.down[h.seat]) end;
    end loop;
    if others = 0 then v[w] := v[w] - 20; end if;
  end if;
  for s in 1..cardinality(r.score) loop r.score[s] := r.score[s] + v[s]; end loop;
  r.rounds := r.rounds || jsonb_build_object('v', v, 'w', w - 1, 'j', r.starter - 1, 'f', w is null, 'c', closer - 1, 's', spare);
  r.pls := array_fill(0, array[cardinality(r.score)]);
  r.must := null; r.turn_at := now();
  if (select max(x) from unnest(r.score) x) >= r.lim then r.phase := 'over'; r.ended_at := now(); else r.phase := 'round'; end if;
end $$;

create or replace function rami.throw_card(inout r rami.rooms, seat int, c int) language plpgsql set search_path = '' as $$
declare h int[]; s int := rami.side(r, seat); rest int;
begin
  select cards into h from rami.hands where room = r.id and hands.seat = throw_card.seat;
  if c is null or not c = any (h) then raise exception 'card'; end if;
  if rami.placeable(r.id, c) then r.pls[s] := r.pls[s] + 30; r.log := rami.say(r, seat, 'place', c); end if;
  h := array_remove(h, c);
  update rami.hands set cards = h where room = r.id and hands.seat = throw_card.seat;
  r.pile := r.pile || c; r.moved[seat] := true;
  select count(*) into rest from unnest(h) x where x < 104;
  if rest = 0 and r.down[seat] then
    r.log := rami.say(r, seat, 'close');
    r := rami.finish(r, seat, cardinality(h) + case when c >= 104 then 1 else 0 end);
  else
    r.turn := seat % r.n + 1; r.drawn := false; r.must := null; r.turn_at := now();
  end if;
end $$;

create or replace function rami.draw_card(inout r rami.rooms, seat int) language plpgsql volatile set search_path = '' as $$
begin
  if cardinality(r.stock) = 0 and cardinality(r.pile) > 1 then
    r.stock := array(select x from unnest(r.pile[1:cardinality(r.pile) - 1]) x order by gen_random_uuid());
    r.pile := r.pile[cardinality(r.pile):];
  end if;
  if cardinality(r.stock) = 0 then r := rami.finish(r, null, 0); return; end if;
  update rami.hands set cards = cards || r.stock[1] where room = r.id and hands.seat = draw_card.seat;
  r.stock := r.stock[2:]; r.drawn := true;
end $$;

-- Took the discard and could not go down with it: the card goes back, and the mistake costs 30.
create or replace function rami.untake(inout r rami.rooms, seat int) language plpgsql set search_path = '' as $$
declare w int := rami.side(r, seat);
begin
  r.pls[w] := r.pls[w] + 30; r.log := rami.say(r, seat, 'back', r.must);
  update rami.hands set cards = array_remove(cards, r.must) where room = r.id and hands.seat = untake.seat;
  r.pile := r.pile || r.must; r.must := null; r.drawn := false;
end $$;

create or replace function rami.clean_name(p text) returns text language plpgsql immutable set search_path = '' as $$
begin
  p := left(trim(regexp_replace(coalesce(p, ''), '[[:cntrl:]]', '', 'g')), 18);
  if p = '' then raise exception 'name'; end if;
  return p;
end $$;

-- ===== What the page can call =====

create or replace function public.rami_create(p_name text, p_n int, p_team boolean, p_limit int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare i text; t text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); sides int;
begin
  if p_n is null or p_n not between 2 and 4 or p_team is null or (p_team and p_n <> 4) or p_limit is null or p_limit not between 100 and 20000 then raise exception 'settings'; end if;
  if (select count(*) from rami.rooms) >= 2000 then raise exception 'full'; end if;
  loop -- a six-digit code people can read out
    i := (100000 + floor(random() * 900000))::int::text;
    exit when not exists (select 1 from rami.rooms where id = i);
  end loop;
  sides := case when p_team then 2 else p_n end;
  insert into rami.rooms (id, n, team, lim, names, toks, score, pls, down, moved, fr)
  values (i, p_n, p_team, p_limit, array[rami.clean_name(p_name)] || array_fill(null::text, array[p_n - 1]),
    array[encode(sha256(t::bytea), 'hex')] || array_fill(null::text, array[p_n - 1]), array_fill(0, array[sides]), array_fill(0, array[sides]),
    array_fill(false, array[p_n]), array_fill(false, array[p_n]), array_fill(false, array[p_n]));
  return jsonb_build_object('id', i, 'token', t);
end $$;

create or replace function public.rami_join(p_id text, p_name text, p_seat int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r rami.rooms; t text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); s int := p_seat + 1;
begin
  select * into r from rami.rooms where id = p_id for update;
  if not found then raise exception 'gone'; end if;
  if r.phase <> 'lobby' then raise exception 'started'; end if;
  if s is null or s not between 1 and r.n or r.toks[s] is not null then raise exception 'taken'; end if;
  r.names[s] := rami.clean_name(p_name); r.toks[s] := encode(sha256(t::bytea), 'hex');
  if array_position(r.toks, null) is null then
    r.phase := 'deal'; r.starter := 1 + floor(random() * r.n)::int; r.turn := r.starter; r.turn_at := now();
  end if;
  r := rami.save(r);
  return jsonb_build_object('id', r.id, 'token', t);
end $$;

create or replace function public.rami_get(p_id text, p_token text, p_v int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r rami.rooms; s int;
begin
  select * into r from rami.rooms where id = p_id;
  if not found then raise exception 'gone'; end if;
  s := case when p_token is not null then array_position(r.toks, encode(sha256(convert_to(p_token, 'UTF8')), 'hex')) end;
  if s is not null then
    -- A goodbye younger than 2 seconds stands: this call may have left the phone before it.
    insert into rami.seen values (r.id, s) on conflict (room, seat) do update set at = now(), gone = null
      where seen.at < now() - case when seen.gone is null then interval '4 seconds' else interval '2 seconds' end;
  end if;
  if p_v = r.v then return jsonb_build_object('same', true, 'late', rami.late(r), 'here', rami.here(r.id, r.n)); end if;
  return rami.view(r, s);
end $$;

create or replace function public.rami_act(p_id text, p_token text, p_act text, p_arg jsonb default '{}') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  r rami.rooms; s int; h int[]; used int[] := '{}'; c int[]; one int; total int := 0; q record; m rami.melds; e jsonb; j int; dealer int; p int;
begin
  select * into r from rami.rooms where id = p_id for update;
  if not found then raise exception 'gone'; end if;
  s := case when p_token is not null then array_position(r.toks, encode(sha256(convert_to(p_token, 'UTF8')), 'hex')) end;
  if s is null then raise exception 'seat'; end if;
  if p_act in ('out', 'away') then
    insert into rami.seen values (r.id, s, now(), p_act) on conflict (room, seat) do update set at = now(), gone = excluded.gone;
    return '{}';
  end if;
  dealer := (r.starter + r.n - 2) % r.n + 1;
  select cards into h from rami.hands where room = r.id and seat = s;

  if p_act = 'icon' then
    j := (p_arg ->> 'i')::int;
    if j is null or j not between 0 and 99 then raise exception 'settings'; end if;
    if cardinality(r.icons) < r.n then r.icons := array_fill(null::int, array[r.n]); end if;
    r.icons[s] := j;
  elsif p_act = 'deal' then
    if r.phase <> 'deal' then raise exception 'phase'; end if;
    if s <> dealer and not rami.late(r) then raise exception 'turn'; end if;
    r := rami.deal(r);
  elsif p_act = 'next' then
    if r.phase = 'over' then
      r.score := array_fill(0, array[cardinality(r.score)]); r.rounds := '[]'; r.ended_at := null;
    elsif r.phase <> 'round' then raise exception 'phase'; end if;
    if jsonb_array_length(r.rounds) = 0 or not (r.rounds -> -1 ->> 'f')::boolean then r.starter := r.starter % r.n + 1; end if;
    r.phase := 'deal'; r.turn := r.starter; r.turn_at := now(); r.log := '[]';
  elsif r.phase <> 'play' then raise exception 'phase';
  elsif p_act = 'friche' then
    if exists (select 1 from rami.melds where room = r.id) then raise exception 'late'; end if;
    if not r.moved[s] and rami.bad_hand(h) then r.log := rami.say(r, s, 'bad'); r := rami.finish(r, null, 0);
    else
      r.fr[s] := not r.fr[s];
      if false <> all (r.fr) then r.log := rami.say(r, s, 'friche'); r := rami.finish(r, null, 0); end if;
    end if;
  elsif p_act = 'skip' then
    if not rami.late(r) then raise exception 'early'; end if;
    p := r.turn;
    if r.must is not null then r := rami.untake(r, p); end if;
    if not r.drawn then r := rami.draw_card(r, p); end if;
    if r.phase = 'play' then
      r.log := rami.say(r, p, 'skip');
      select x into one from rami.hands g, unnest(g.cards) x where g.room = r.id and g.seat = p
        order by x >= 104, rami.placeable(r.id, x), least(x % 13 + 1, 10) desc limit 1;
      r := rami.throw_card(r, p, one);
    end if;
  elsif s <> r.turn then raise exception 'turn';
  elsif p_act = 'draw' then
    if r.drawn then raise exception 'drawn'; end if;
    r := rami.draw_card(r, s);
  elsif p_act = 'take' then
    if r.drawn then raise exception 'drawn'; end if;
    one := r.pile[cardinality(r.pile)];
    if one is null then raise exception 'card'; end if;
    update rami.hands set cards = cards || one where room = r.id and seat = s;
    r.pile := r.pile[1:cardinality(r.pile) - 1]; r.drawn := true;
    if r.down[s] then r.log := rami.say(r, s, 'take', one); else r.must := one; end if;
  elsif p_act = 'untake' then
    if r.must is null then raise exception 'card'; end if;
    r := rami.untake(r, s);
  elsif not r.drawn then raise exception 'draw';
  elsif p_act = 'down' then
    if jsonb_typeof(p_arg -> 'm') is distinct from 'array' or jsonb_array_length(p_arg -> 'm') not between 1 and 5 then raise exception 'meld'; end if;
    select coalesce(max(pos), 0) into j from rami.melds where room = r.id;
    for e in select * from jsonb_array_elements(p_arg -> 'm') loop
      c := array(select x::int from jsonb_array_elements_text(e) x);
      select * into q from rami.norm(c);
      if q.cards is null then raise exception 'meld'; end if;
      used := used || c; total := total + q.pts; j := j + 1;
      insert into rami.melds values (r.id, j, s, q.cards);
    end loop;
    if not used <@ h or (select count(distinct x) from unnest(used) x) <> cardinality(used) then raise exception 'card'; end if;
    if cardinality(used) >= cardinality(h) then raise exception 'keep'; end if;
    -- The first to go down needs 71; everyone after must beat the best so far.
    if not r.down[s] and total < coalesce((r.high ->> 'x')::int + 1, 71) then raise exception 'min'; end if;
    if r.must is not null and not r.must = any (used) then raise exception 'must'; end if;
    update rami.hands set cards = array(select x from unnest(h) with ordinality t(x, o) where x <> all (used) order by o) where room = r.id and seat = s;
    if not r.down[s] then
      r.log := rami.say(r, s, 'down', total);
      r.high := jsonb_build_object('p', s - 1, 'x', total);
    end if;
    r.down[s] := true; r.must := null;
  elsif p_act in ('add', 'swap') then
    if not r.down[s] then raise exception 'notdown'; end if;
    select * into m from rami.melds where room = r.id and pos = (select pos from rami.melds where room = r.id order by pos offset greatest((p_arg ->> 'm')::int, 0) limit 1);
    if not found then raise exception 'meld'; end if;
    c := array(select x::int from jsonb_array_elements_text(p_arg -> 'c') x);
    if cardinality(c) = 0 or not c <@ h or (select count(distinct x) from unnest(c) x) <> cardinality(c) then raise exception 'card'; end if;
    if p_act = 'swap' then
      select * into q from rami.swap(m.cards, c);
      one := q.jok;
    else
      if cardinality(c) >= cardinality(h) then raise exception 'keep'; end if;
      select * into q from rami.norm(m.cards || c);
    end if;
    if q.cards is null then raise exception 'meld'; end if;
    update rami.melds set cards = q.cards where room = r.id and pos = m.pos;
    h := array(select x from unnest(h) with ordinality t(x, o) where x <> all (c) order by o);
    if p_act = 'swap' then h := h || one; r.log := rami.say(r, s, 'swap', c[1]); else r.log := rami.say(r, s, 'add', c[1]); end if;
    update rami.hands set cards = h where room = r.id and seat = s;
  elsif p_act = 'discard' then
    if r.must is not null then raise exception 'must'; end if;
    r := rami.throw_card(r, s, (p_arg ->> 'c')::int);
  else raise exception 'act';
  end if;
  r := rami.save(r);
  return rami.view(r, s);
end $$;

revoke all on all functions in schema rami from public, anon, authenticated;
revoke all on function public.rami_create(text, int, boolean, int), public.rami_join(text, text, int), public.rami_get(text, text, int), public.rami_act(text, text, text, jsonb) from public;
grant execute on function public.rami_create(text, int, boolean, int), public.rami_join(text, text, int), public.rami_get(text, text, int), public.rami_act(text, text, text, jsonb) to anon, authenticated;

-- Every 10 minutes: delete tables finished 2 hours ago, or untouched for 24 hours.
select cron.schedule('rami-online-cleanup', '*/10 * * * *', $$
  delete from rami.rooms where ended_at < now() - interval '2 hours' or updated_at < now() - interval '24 hours'
$$);
