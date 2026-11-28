create table if not exists public.premium_wish_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  customer_name text not null check (char_length(customer_name) between 1 and 100),
  customer_email text not null check (char_length(customer_email) <= 320),
  recipient_name text not null check (char_length(recipient_name) between 1 and 100),
  sender_name text,
  wish_type text not null check (wish_type in ('basic','image')),
  amount integer not null check ((wish_type = 'basic' and amount = 50) or (wish_type = 'image' and amount = 70)),
  wish_message text not null check (char_length(wish_message) between 1 and 2000),
  utr text,
  image_path text,
  status text not null default 'awaiting_payment' check (status in ('awaiting_payment','pending_review','approved','rejected')),
  access_token uuid unique,
  admin_note text,
  email_sent_at timestamptz,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.premium_wish_orders enable row level security;
revoke all on public.premium_wish_orders from anon, authenticated;
grant insert on public.premium_wish_orders to anon, authenticated;
grant select, update on public.premium_wish_orders to authenticated;
create policy "Public can create premium wish orders" on public.premium_wish_orders
 for insert to anon, authenticated
 with check (status = 'awaiting_payment' and access_token is null and approved_at is null and email_sent_at is null and admin_note is null and utr is null and ((wish_type = 'basic' and amount = 50) or (wish_type = 'image' and amount = 70)));
create policy "Admins can view premium wish orders" on public.premium_wish_orders
 for select to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
create policy "Admins can update premium wish orders" on public.premium_wish_orders
 for update to authenticated using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin') with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('premium-wish-uploads','premium-wish-uploads',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types=array['image/jpeg','image/png','image/webp'];
create policy "Customers can upload premium wish images" on storage.objects
 for insert to anon, authenticated with check (bucket_id = 'premium-wish-uploads' and (storage.foldername(name))[1] = 'pending');
create policy "Admins can view premium wish images" on storage.objects
 for select to authenticated using (bucket_id = 'premium-wish-uploads' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
