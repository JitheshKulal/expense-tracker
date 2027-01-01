-- Adds "skip this month". Run once in Supabase: SQL Editor > New query > paste > Run.
-- Run it before deploying the app version that uses it. Your CRON_SECRET does not change.

alter table public.entries add column if not exists skipped boolean not null default false;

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
