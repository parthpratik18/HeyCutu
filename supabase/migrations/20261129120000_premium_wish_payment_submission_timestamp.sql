alter table public.premium_wish_orders
  add column if not exists payment_submitted_at timestamptz;

comment on column public.premium_wish_orders.payment_submitted_at is
  'Timestamp when the customer submitted a UPI payment reference for manual review.';
