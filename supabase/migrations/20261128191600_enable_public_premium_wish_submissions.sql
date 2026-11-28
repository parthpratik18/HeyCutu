grant insert on public.premium_wish_orders to anon, authenticated;

create policy "Public can create premium wish orders" on public.premium_wish_orders
 for insert to anon, authenticated
 with check (
   status = 'awaiting_payment'
   and customer_token is not null
   and access_token is null
   and approved_at is null
   and email_sent_at is null
   and admin_note is null
   and utr is null
   and (
     (wish_type = 'basic' and amount = 50 and image_path is null)
     or
     (wish_type = 'image' and amount = 70
       and image_path is not null
       and image_path like ('pending/' || id::text || '/%'))
   )
 );

create policy "Customers can upload premium wish images" on storage.objects
 for insert to anon, authenticated
 with check (
   bucket_id = 'premium-wish-uploads'
   and (storage.foldername(name))[1] = 'pending'
   and (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 );
