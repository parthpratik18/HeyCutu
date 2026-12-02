create table if not exists public.shared_wishes (
  slug text primary key,
  wish_type text not null check (wish_type in ('birthday', 'anniversary', 'festival', 'valentines')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 10000),
  created_at timestamptz not null default now(),
  constraint shared_wishes_slug_format check (slug ~ '^[a-z0-9_]{3,80}$')
);

create index if not exists shared_wishes_created_at_idx
  on public.shared_wishes (created_at desc);

alter table public.shared_wishes enable row level security;
revoke all on public.shared_wishes from anon, authenticated;
grant all on public.shared_wishes to service_role;
