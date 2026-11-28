create table if not exists public.festival_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  festival_date text,
  description text not null default '',
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.festival_pages enable row level security;

grant select on public.festival_pages to anon, authenticated;
grant update on public.festival_pages to authenticated;

drop policy if exists "Public can view enabled festival pages" on public.festival_pages;
create policy "Public can view enabled festival pages"
on public.festival_pages for select
to anon, authenticated
using (is_enabled = true);

drop policy if exists "Admins can view all festival pages" on public.festival_pages;
create policy "Admins can view all festival pages"
on public.festival_pages for select
to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update festival pages" on public.festival_pages;
create policy "Admins can update festival pages"
on public.festival_pages for update
to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

insert into public.festival_pages (slug, title, festival_date, description, is_enabled)
values ('christmas', 'Christmas Magic', 'December 25', 'A snowy little Christmas surprise', true)
on conflict (slug) do nothing;
