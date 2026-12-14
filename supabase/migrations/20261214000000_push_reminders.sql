-- Web push reminders: one row per browser or home-screen app that has turned
-- reminders on. The app keeps the schedule (enabled reminders, their wording
-- and the person's time zone) up to date; send-reminders reads it every minute.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  tz text not null default 'Europe/London',
  schedule jsonb not null default '[]'::jsonb,
  -- Reminder type to the local date it last went out, so each goes once a day.
  last_sent jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

comment on table public.push_subscriptions is 'Web push subscriptions for reminder notifications.';

alter table public.push_subscriptions enable row level security;

create policy "Users read their own subscriptions" on public.push_subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users add their own subscriptions" on public.push_subscriptions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their own subscriptions" on public.push_subscriptions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users remove their own subscriptions" on public.push_subscriptions
  for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.push_subscriptions
  add constraint push_schedule_size check (pg_column_size(schedule) < 64 * 1024);

-- A secret that only the cron job and send-reminders know, so nobody else can trigger a run.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_cron_secret', 'Header value pg_cron sends to send-reminders');

-- Keys and secret for send-reminders. Service role only.
create or replace function public.push_config()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'cron_secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret'),
    'vapid_public', (select decrypted_secret from vault.decrypted_secrets where name = 'push_vapid_public'),
    'vapid_private', (select decrypted_secret from vault.decrypted_secrets where name = 'push_vapid_private')
  );
$$;

-- Stores the VAPID key pair made by send-reminders on its first run. Never replaces an existing pair.
create or replace function public.push_set_vapid(pub text, priv text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('push_vapid'));
  if not exists (select 1 from vault.secrets where name = 'push_vapid_private') then
    perform vault.create_secret(priv, 'push_vapid_private', 'Web push VAPID private key');
    perform vault.create_secret(pub, 'push_vapid_public', 'Web push VAPID public key');
  end if;
end;
$$;

-- The public key the app needs to subscribe. Safe for anyone to read.
create or replace function public.push_vapid_public_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'push_vapid_public';
$$;

revoke all on function public.push_config() from public, anon, authenticated;
revoke all on function public.push_set_vapid(text, text) from public, anon, authenticated;
grant execute on function public.push_config() to service_role;
grant execute on function public.push_set_vapid(text, text) to service_role;
grant execute on function public.push_vapid_public_key() to anon, authenticated;

-- Every minute, ask send-reminders to send whatever has fallen due.
create extension if not exists pg_net schema extensions;
create extension if not exists pg_cron;

select cron.schedule(
  'send-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://odzhfmmxfmwockciyzmz.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);
