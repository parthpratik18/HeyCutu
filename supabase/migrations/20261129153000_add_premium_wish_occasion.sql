alter table public.premium_wish_orders
  add column if not exists occasion text not null default 'birthday'
  check (occasion in ('birthday', 'anniversary'));

comment on column public.premium_wish_orders.occasion is
  'Customer-selected greeting occasion: birthday or anniversary';
