-- BELLnBUY Supabase foundation
-- Run once in Supabase SQL Editor. Admin access is granted only to accounts
-- whose app_metadata.role is set to "admin" by a trusted server/admin process.

create extension if not exists pgcrypto;

create or replace function public.is_bellnbuy_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  slug text not null unique,
  description text not null default '',
  category text not null default 'Oversized Tees',
  price_pkr integer not null check (price_pkr >= 0),
  compare_at_price_pkr integer check (compare_at_price_pkr is null or compare_at_price_pkr >= price_pkr),
  material text not null default 'Premium Cotton · 240 GSM',
  sizes text[] not null default array['S','M','L','XL'],
  colors text[] not null default array['Black','White'],
  images text[] not null default '{}',
  stock integer not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  is_new_arrival boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_active_created_idx
  on public.products (is_active, created_at desc);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default (
    'BNB-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 10))
  ),
  customer_name text not null check (length(trim(customer_name)) between 2 and 100),
  phone text not null check (length(regexp_replace(phone, '[^0-9+]', '', 'g')) between 10 and 16),
  email text,
  shipping_address text not null check (length(trim(shipping_address)) between 8 and 500),
  city text not null default '',
  province text not null default '',
  postal_code text,
  payment_method text not null default 'COD' check (payment_method = 'COD'),
  subtotal_pkr integer not null check (subtotal_pkr >= 0),
  delivery_fee_pkr integer not null default 200 check (delivery_fee_pkr = 200),
  total_pkr integer not null check (total_pkr = subtotal_pkr + delivery_fee_pkr),
  status text not null default 'pending'
    check (status in ('pending','confirmed','processing','shipped','delivered','cancelled')),
  customer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price_pkr integer not null check (unit_price_pkr >= 0),
  quantity integer not null check (quantity between 1 and 20),
  size text not null,
  color text not null,
  line_total_pkr integer generated always as (unit_price_pkr * quantity) stored
);

create index if not exists order_items_order_idx on public.order_items (order_id);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  customer_name text not null check (length(trim(customer_name)) between 2 and 80),
  rating integer not null check (rating between 1 and 5),
  review_text text not null check (length(trim(review_text)) between 5 and 1200),
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists reviews_public_idx
  on public.reviews (product_id, created_at desc) where is_approved = true;

alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "Public can view active products" on public.products;
create policy "Public can view active products"
  on public.products for select
  using (is_active = true or public.is_bellnbuy_admin());

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products"
  on public.products for all
  using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());

drop policy if exists "Admins view orders" on public.orders;
create policy "Admins view orders"
  on public.orders for select
  using (public.is_bellnbuy_admin());

drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders"
  on public.orders for update
  using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());

drop policy if exists "Admins view order items" on public.order_items;
create policy "Admins view order items"
  on public.order_items for select
  using (public.is_bellnbuy_admin());

drop policy if exists "Public can read approved reviews" on public.reviews;
create policy "Public can read approved reviews"
  on public.reviews for select
  using (is_approved = true or public.is_bellnbuy_admin());

drop policy if exists "Public can submit reviews for moderation" on public.reviews;
create policy "Public can submit reviews for moderation"
  on public.reviews for insert
  with check (is_approved = false);

drop policy if exists "Admins moderate reviews" on public.reviews;
create policy "Admins moderate reviews"
  on public.reviews for update
  using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());

-- The browser may call this RPC to place a COD order. Product prices are read
-- from the database, not trusted from the browser. Orders are never publicly readable.
create or replace function public.place_cod_order(
  p_customer_name text,
  p_phone text,
  p_shipping_address text,
  p_items jsonb,
  p_email text default null,
  p_city text default '',
  p_province text default '',
  p_postal_code text default null,
  p_customer_note text default null
)
returns table(order_id uuid, order_number text, subtotal_pkr integer, delivery_fee_pkr integer, total_pkr integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_subtotal integer := 0;
  v_delivery integer := 200;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_size text;
  v_color text;
begin
  if length(trim(coalesce(p_customer_name, ''))) < 2 then
    raise exception 'Please enter a valid customer name';
  end if;
  if length(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g')) not between 10 and 16 then
    raise exception 'Please enter a valid phone number';
  end if;
  if length(trim(coalesce(p_shipping_address, ''))) < 8 then
    raise exception 'Please enter a complete shipping address';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'Your cart is empty or contains too many items';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    select * into v_product
      from public.products
      where id = (v_item ->> 'product_id')::uuid and is_active = true
      for share;

    if not found then raise exception 'A product in your cart is no longer available'; end if;

    v_qty := (v_item ->> 'quantity')::integer;
    v_size := trim(coalesce(v_item ->> 'size', ''));
    v_color := trim(coalesce(v_item ->> 'color', ''));

    if v_qty < 1 or v_qty > 20 then raise exception 'Invalid item quantity'; end if;
    if not (v_size = any(v_product.sizes)) then raise exception 'Selected size is unavailable'; end if;
    if not (v_color = any(v_product.colors)) then raise exception 'Selected colour is unavailable'; end if;
    if v_product.stock < v_qty then raise exception 'Insufficient stock for ' || v_product.name; end if;

    v_subtotal := v_subtotal + (v_product.price_pkr * v_qty);
  end loop;

  insert into public.orders (
    customer_name, phone, email, shipping_address, city, province,
    postal_code, customer_note, subtotal_pkr, delivery_fee_pkr, total_pkr
  ) values (
    trim(p_customer_name), trim(p_phone), nullif(trim(coalesce(p_email,'')), ''),
    trim(p_shipping_address), coalesce(p_city,''), coalesce(p_province,''),
    nullif(trim(coalesce(p_postal_code,'')), ''), nullif(trim(coalesce(p_customer_note,'')), ''),
    v_subtotal, v_delivery, v_subtotal + v_delivery
  ) returning id, orders.order_number into v_order_id, v_order_number;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    select * into v_product
      from public.products
      where id = (v_item ->> 'product_id')::uuid and is_active = true
      for update;

    v_qty := (v_item ->> 'quantity')::integer;
    v_size := trim(v_item ->> 'size');
    v_color := trim(v_item ->> 'color');

    if v_product.stock < v_qty then raise exception 'Stock changed while placing your order'; end if;

    insert into public.order_items (
      order_id, product_id, product_name, unit_price_pkr, quantity, size, color
    ) values (
      v_order_id, v_product.id, v_product.name, v_product.price_pkr, v_qty, v_size, v_color
    );

    update public.products set stock = stock - v_qty, updated_at = now()
      where id = v_product.id;
  end loop;

  return query select v_order_id, v_order_number, v_subtotal, v_delivery, v_subtotal + v_delivery;
end;
$$;

revoke all on function public.place_cod_order(text,text,text,jsonb,text,text,text,text,text) from public;
grant execute on function public.place_cod_order(text,text,text,jsonb,text,text,text,text,text) to anon, authenticated;

-- Product images are public to view, but only admins can upload or modify them.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images"
  on storage.objects for select
  using (bucket_id = 'product-images');

drop policy if exists "Admins upload product images" on storage.objects;
create policy "Admins upload product images"
  on storage.objects for insert
  with check (bucket_id = 'product-images' and public.is_bellnbuy_admin());

drop policy if exists "Admins update product images" on storage.objects;
create policy "Admins update product images"
  on storage.objects for update
  using (bucket_id = 'product-images' and public.is_bellnbuy_admin())
  with check (bucket_id = 'product-images' and public.is_bellnbuy_admin());

drop policy if exists "Admins delete product images" on storage.objects;
create policy "Admins delete product images"
  on storage.objects for delete
  using (bucket_id = 'product-images' and public.is_bellnbuy_admin());


-- Explicit Data API grants: RLS and SQL privileges are both required.
grant usage on schema public to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant select, update on public.reviews to authenticated;
grant execute on function public.is_bellnbuy_admin() to anon, authenticated;

-- Customer reviews must be tied to an actually delivered order.
alter table public.reviews
  add column if not exists order_id uuid references public.orders(id) on delete cascade;

create unique index if not exists reviews_one_per_order_product
  on public.reviews(order_id, product_id)
  where order_id is not null;

drop policy if exists "Public can submit reviews for moderation" on public.reviews;

create or replace function public.submit_order_review(
  p_order_number text,
  p_phone text,
  p_product_id uuid,
  p_customer_name text,
  p_rating integer,
  p_review_text text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_order_id uuid;
  v_review_id uuid;
begin
  if length(trim(coalesce(p_customer_name, ''))) not between 2 and 80 then
    raise exception 'Please enter your name';
  end if;
  if p_rating not between 1 and 5 then
    raise exception 'Rating must be between 1 and 5';
  end if;
  if length(trim(coalesce(p_review_text, ''))) not between 5 and 1200 then
    raise exception 'Please enter a review between 5 and 1200 characters';
  end if;

  select o.id into v_order_id
  from public.orders o
  join public.order_items oi on oi.order_id = o.id
  where o.order_number = upper(trim(p_order_number))
    and regexp_replace(o.phone, '[^0-9]', '', 'g') =
        regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')
    and o.status = 'delivered'
    and oi.product_id = p_product_id
  limit 1;

  if v_order_id is null then
    raise exception 'A delivered order containing this product could not be verified';
  end if;

  insert into public.reviews (
    order_id, product_id, customer_name, rating, review_text, is_approved
  ) values (
    v_order_id, p_product_id, trim(p_customer_name), p_rating,
    trim(p_review_text), false
  ) returning id into v_review_id;

  return v_review_id;
exception
  when unique_violation then
    raise exception 'A review for this product has already been submitted for this order';
end;
$$;

revoke all on function public.submit_order_review(text,text,uuid,text,integer,text) from public;
grant execute on function public.submit_order_review(text,text,uuid,text,integer,text) to anon, authenticated;

-- Customers can check only their own order by supplying both order number and phone.
create or replace function public.get_order_status(
  p_order_number text,
  p_phone text
)
returns table(
  order_number text,
  status text,
  created_at timestamptz,
  subtotal_pkr integer,
  delivery_fee_pkr integer,
  total_pkr integer
)
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select o.order_number, o.status, o.created_at,
         o.subtotal_pkr, o.delivery_fee_pkr, o.total_pkr
  from public.orders o
  where o.order_number = upper(trim(p_order_number))
    and regexp_replace(o.phone, '[^0-9]', '', 'g') =
        regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')
  limit 1;
$$;

revoke all on function public.get_order_status(text,text) from public;
grant execute on function public.get_order_status(text,text) to anon, authenticated;


-- Initial catalogue. Replace the temporary editorial photos with official product
-- photography from the admin dashboard before opening the store to customers.
insert into public.products
  (name, slug, description, category, price_pkr, material, sizes, colors, images, stock, is_active, is_new_arrival)
values
  ('Oversized Essential Tee', 'oversized-essential-tee',
   'A clean everyday essential with a relaxed oversized silhouette.',
   'Oversized Tees', 1349, 'Premium Cotton · 240 GSM',
   array['S','M','L','XL'], array['Black','White'],
   array['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200'], 20, true, true),
  ('Signature Oversized Tee', 'signature-oversized-tee',
   'A relaxed drop-shoulder fit with a minimal everyday look.',
   'Oversized Tees', 1499, 'Premium Cotton · 240 GSM',
   array['S','M','L','XL'], array['Black','White'],
   array['https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1200'], 20, true, true),
  ('Minimal Everyday Tee', 'minimal-everyday-tee',
   'Minimal by design and versatile by nature.',
   'Essentials', 1349, 'Premium Cotton · 240 GSM',
   array['S','M','L','XL'], array['Black','White'],
   array['https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=1200'], 20, true, true),
  ('Classic Drop Shoulder Tee', 'classic-drop-shoulder-tee',
   'A timeless drop-shoulder staple with a comfortable relaxed fit.',
   'Oversized Tees', 1499, 'Premium Cotton · 240 GSM',
   array['S','M','L','XL'], array['Black','White'],
   array['https://images.unsplash.com/photo-1503341455253-b2e723bb3dbb?w=1200'], 20, true, true),
  ('Urban Essential Tee', 'urban-essential-tee',
   'A versatile streetwear essential made for everyday movement.',
   'Essentials', 1349, 'Premium Cotton · 240 GSM',
   array['S','M','L','XL'], array['Black','White'],
   array['https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1200'], 20, true, true),
  ('Premium Daily Tee', 'premium-daily-tee',
   'An elevated daily essential with a clean, understated finish.',
   'Essentials', 1499, 'Premium Cotton · 240 GSM',
   array['S','M','L','XL'], array['Black','White'],
   array['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200'], 20, true, true)
on conflict (slug) do nothing;


-- A guest can request the store notification only once for a recently placed order.
alter table public.orders
  add column if not exists notification_sent_at timestamptz;
