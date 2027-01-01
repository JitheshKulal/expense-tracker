-- Email reminders. Run in Supabase: SQL Editor > New query > paste > Run.
-- The result shows your CRON_SECRET once: copy it into Vercel.
-- Running this again makes a new secret and the old one stops working.

-- Only a hash of the secret is stored. No app user can read this table.
create table if not exists public.reminder_access (
  user_id uuid primary key references auth.users on delete cascade,
  secret_hash text not null
);
alter table public.reminder_access enable row level security;
revoke all on public.reminder_access from anon, authenticated;

-- Read-only: recurring items, entries still to pay and month names. No income.
create or replace function public.reminder_data(secret text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'name', i.name, 'amount', i.amount, 'mode', i.mode,
        'dueDay', i.due_day, 'variable', i.variable, 'active', i.active))
      from public.items i where i.user_id = a.user_id and i.active), '[]'::jsonb),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'itemId', e.item_id, 'month', e.month, 'name', e.name, 'amount', e.amount,
        'mode', e.mode, 'dueDay', e.due_day, 'paid', e.paid, 'skipped', e.skipped))
      from public.entries e where e.user_id = a.user_id and not e.paid and not e.skipped), '[]'::jsonb),
    'months', coalesce((
      select jsonb_agg(m.id) from public.months m where m.user_id = a.user_id), '[]'::jsonb)
  )
  from public.reminder_access a
  where a.secret_hash = encode(sha256(convert_to(secret, 'UTF8')), 'hex')
$$;

revoke all on function public.reminder_data(text) from public;
grant execute on function public.reminder_data(text) to anon;

-- Make a secret for the (only) account and show it.
with fresh as (
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as secret
), saved as (
  insert into public.reminder_access (user_id, secret_hash)
  select u.id, encode(sha256(convert_to(f.secret, 'UTF8')), 'hex')
  from fresh f, (select id from auth.users order by created_at limit 1) u
  on conflict (user_id) do update set secret_hash = excluded.secret_hash
  returning user_id
)
select f.secret as "CRON_SECRET" from fresh f, saved;
