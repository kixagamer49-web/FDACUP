-- Copa Ferrari - Supabase schema
-- Run this in Supabase SQL editor.

create table if not exists settings (
  id text primary key,
  value jsonb not null
);

create table if not exists teams (
  id text primary key,
  name text not null,
  color text default '#888888',
  short text default '',
  logo text default ''
);

create table if not exists drivers (
  id text primary key,
  name text not null,
  number integer not null default 0,
  team_id text references teams(id) on delete set null,
  country text default ''
);

create table if not exists races (
  round integer primary key,
  name text not null,
  circuit text default '',
  date text default '',
  status text default 'upcoming'
);

create table if not exists results (
  id bigint generated always as identity primary key,
  race_round integer not null references races(round) on delete cascade,
  driver_id text references drivers(id) on delete set null,
  pos integer,
  status text default 'FIN',
  gap text default '',
  best_lap text default '',
  max_speed numeric default 0,
  pits integer default 0,
  points numeric default 0,
  ingame_name text default '',
  ingame_team text default ''
);

create table if not exists name_mappings (
  id bigint generated always as identity primary key,
  type text not null check (type in ('driver','team')),
  ingame_name text not null,
  canonical_id text not null
);

create table if not exists cup_seeds (
  seed integer primary key,
  driver_id text references drivers(id) on delete set null
);

create table if not exists cup_matches (
  id text primary key,
  bracket text not null,
  round_name text not null,
  match_no integer not null,
  race_round integer,
  driver_a text references drivers(id) on delete set null,
  driver_b text references drivers(id) on delete set null,
  winner text references drivers(id) on delete set null,
  manual_winner boolean default false,
  next_win text,
  next_lose text
);

-- Row Level Security
alter table settings enable row level security;
alter table teams enable row level security;
alter table drivers enable row level security;
alter table races enable row level security;
alter table results enable row level security;
alter table name_mappings enable row level security;
alter table cup_seeds enable row level security;
alter table cup_matches enable row level security;

-- Make rerunning this script safe
drop policy if exists "public read settings" on settings;
drop policy if exists "public read teams" on teams;
drop policy if exists "public read drivers" on drivers;
drop policy if exists "public read races" on races;
drop policy if exists "public read results" on results;
drop policy if exists "public read name_mappings" on name_mappings;
drop policy if exists "public read cup_seeds" on cup_seeds;
drop policy if exists "public read cup_matches" on cup_matches;
drop policy if exists "auth write settings" on settings;
drop policy if exists "auth write teams" on teams;
drop policy if exists "auth write drivers" on drivers;
drop policy if exists "auth write races" on races;
drop policy if exists "auth write results" on results;
drop policy if exists "auth write name_mappings" on name_mappings;
drop policy if exists "auth write cup_seeds" on cup_seeds;
drop policy if exists "auth write cup_matches" on cup_matches;

-- Public read
create policy "public read settings" on settings for select using (true);
create policy "public read teams" on teams for select using (true);
create policy "public read drivers" on drivers for select using (true);
create policy "public read races" on races for select using (true);
create policy "public read results" on results for select using (true);
create policy "public read name_mappings" on name_mappings for select using (true);
create policy "public read cup_seeds" on cup_seeds for select using (true);
create policy "public read cup_matches" on cup_matches for select using (true);

-- Authenticated write (admin). For stricter control, restrict to a specific user id:
-- using (auth.uid() = 'YOUR-USER-UUID-HERE')
create policy "auth write settings" on settings for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "auth write teams" on teams for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "auth write drivers" on drivers for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "auth write races" on races for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "auth write results" on results for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "auth write name_mappings" on name_mappings for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "auth write cup_seeds" on cup_seeds for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "auth write cup_matches" on cup_matches for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Enable realtime (idempotent)
do $$
declare t text;
begin
  foreach t in array array['settings','teams','drivers','races','results','name_mappings','cup_seeds','cup_matches'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
