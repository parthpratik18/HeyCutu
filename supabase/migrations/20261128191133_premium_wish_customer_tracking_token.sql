alter table public.premium_wish_orders add column if not exists customer_token uuid unique;
revoke update on public.premium_wish_orders from anon;
