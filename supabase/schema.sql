-- Run once in Supabase: SQL Editor > New query > paste > Run.
-- Money columns are integer paise.

create table if not exists public.items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  name text not null,
  amount bigint not null,
  category text not null check (category in ('expense', 'investment')),
  mode text not null check (mode in ('auto', 'manual')),
  channel text not null default '',
  due_day int check (due_day between 1 and 31),
  variable boolean not null default false,
  active boolean not null default true,
  sort int not null default 0,
  primary key (user_id, id)
);

create table if not exists public.entries (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  item_id text,
  month text not null,
  name text not null,
  amount bigint,
  category text not null check (category in ('expense', 'investment')),
  mode text not null check (mode in ('auto', 'manual')),
  channel text not null default '',
  due_day int check (due_day between 1 and 31),
  paid boolean not null default false,
  paid_on date,
  sort int not null default 0,
  primary key (user_id, id)
);

create table if not exists public.months (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  income bigint,
  primary key (user_id, id)
);

-- Added after the first release; safe to run again.
alter table public.entries add column if not exists skipped boolean not null default false;

-- Row level security: each signed-in user can only touch their own rows.
do $$
declare t text;
begin
  foreach t in array array['items', 'entries', 'months'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
       using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
