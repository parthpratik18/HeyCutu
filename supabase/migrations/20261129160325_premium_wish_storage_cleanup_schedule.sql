create table if not exists public.premium_wish_cleanup_guard (
  id boolean primary key default true check (id = true),
  token_hash text not null,
  created_at timestamptz not null default now()
);
alter table public.premium_wish_cleanup_guard enable row level security;
revoke all on public.premium_wish_cleanup_guard from public, anon, authenticated;
grant all on public.premium_wish_cleanup_guard to service_role;

do $$
declare
  cleanup_token text;
begin
  select decrypted_secret into cleanup_token
  from vault.decrypted_secrets
  where name = 'heycutu_premium_wish_cleanup_token';
  if cleanup_token is null then
    cleanup_token := encode(extensions.gen_random_bytes(32), 'hex');
    perform vault.create_secret(
      cleanup_token,
      'heycutu_premium_wish_cleanup_token',
      'Authorization token for scheduled Premium Wish request and upload cleanup'
    );
  end if;
  insert into public.premium_wish_cleanup_guard(id, token_hash)
  values (true, encode(extensions.digest(cleanup_token, 'sha256'), 'hex'))
  on conflict (id) do update set token_hash = excluded.token_hash;
end $$;

select cron.unschedule('delete-premium-wish-requests-after-7-days');

select cron.schedule(
  'delete-premium-wish-requests-after-7-days',
  '*/15 * * * *',
  $job$
  select net.http_post(
    url := 'https://cactocxhfkmvdgurodxa.supabase.co/functions/v1/premium-wish-mailer',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object(
      'action', 'cleanup-expired',
      'token', (select decrypted_secret from vault.decrypted_secrets where name = 'heycutu_premium_wish_cleanup_token')
    ),
    timeout_milliseconds := 60000
  );
  $job$
);
