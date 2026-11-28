revoke insert on public.premium_wish_orders from anon, authenticated;
drop policy if exists "Public can create premium wish orders" on public.premium_wish_orders;
drop policy if exists "Customers can upload premium wish images" on storage.objects;
