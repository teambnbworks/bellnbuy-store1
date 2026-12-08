-- BELLnBUY integration for the existing Supabase schema.
-- Additive only: preserves the existing products, orders, images and variants tables.

create extension if not exists pgcrypto;

alter table public.products
  add column if not exists material text not null default 'Premium Cotton · 240 GSM',
  add column if not exists sizes text[] not null default array['S','M','L','XL'],
  add column if not exists colors text[] not null default array['Black','White'],
  add column if not exists images text[] not null default '{}',
  add column if not exists stock integer not null default 0;

alter table public.orders
  alter column customer_email drop not null,
  add column if not exists payment_method text not null default 'COD',
  add column if not exists customer_note text,
  add column if not exists notification_sent_at timestamptz;

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('new','confirmed','processing','shipped','delivered','cancelled'));

create index if not exists products_active_created_idx
  on public.products (is_active, created_at desc);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists order_items_order_idx on public.order_items (order_id);

create or replace function public.is_bellnbuy_admin()
returns boolean
language sql
stable
security invoker
set search_path = pg_catalog
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Remove the old broad policies. Authenticated does not mean administrator.
drop policy if exists "Authenticated users can delete order items" on public.order_items;
drop policy if exists "Authenticated users can update order items" on public.order_items;
drop policy if exists "Authenticated users can view order items" on public.order_items;
drop policy if exists "Customers can create order items" on public.order_items;
drop policy if exists "Authenticated users can delete orders" on public.orders;
drop policy if exists "Authenticated users can update orders" on public.orders;
drop policy if exists "Authenticated users can view orders" on public.orders;
drop policy if exists "Customers can create orders" on public.orders;
drop policy if exists "Authenticated users can delete product images" on public.product_images;
drop policy if exists "Authenticated users can insert product images" on public.product_images;
drop policy if exists "Authenticated users can update product images" on public.product_images;
drop policy if exists "Authenticated users can view product images" on public.product_images;
drop policy if exists "Authenticated users can delete product variants" on public.product_variants;
drop policy if exists "Authenticated users can insert product variants" on public.product_variants;
drop policy if exists "Authenticated users can update product variants" on public.product_variants;
drop policy if exists "Authenticated users can view product variants" on public.product_variants;
drop policy if exists "Authenticated users can delete products" on public.products;
drop policy if exists "Authenticated users can insert products" on public.products;
drop policy if exists "Authenticated users can update products" on public.products;
drop policy if exists "Authenticated users can view products" on public.products;

create policy "Public can view active products" on public.products
  for select to anon, authenticated
  using (is_active = true or public.is_bellnbuy_admin());
create policy "Admins manage products" on public.products
  for all to authenticated
  using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());

create policy "Public can view active product images" on public.product_images
  for select to anon, authenticated
  using (exists (
    select 1 from public.products p
    where p.id = product_images.product_id
      and (p.is_active = true or public.is_bellnbuy_admin())
  ));
create policy "Admins manage product images" on public.product_images
  for all to authenticated
  using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());

create policy "Public can view active product variants" on public.product_variants
  for select to anon, authenticated
  using (exists (
    select 1 from public.products p
    where p.id = product_variants.product_id
      and (p.is_active = true or public.is_bellnbuy_admin())
  ));
create policy "Admins manage product variants" on public.product_variants
  for all to authenticated
  using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());

create policy "Admins view orders" on public.orders
  for select to authenticated using (public.is_bellnbuy_admin());
create policy "Admins update orders" on public.orders
  for update to authenticated
  using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());
create policy "Admins view order items" on public.order_items
  for select to authenticated using (public.is_bellnbuy_admin());

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  customer_name text not null check (length(trim(customer_name)) between 2 and 80),
  rating integer not null check (rating between 1 and 5),
  review_text text not null check (length(trim(review_text)) between 5 and 1200),
  is_approved boolean not null default false,
  created_at timestamptz not null default now(),
  unique(order_id, product_id)
);
alter table public.reviews enable row level security;
drop policy if exists "Public can read approved reviews" on public.reviews;
drop policy if exists "Admins moderate reviews" on public.reviews;
create policy "Public can read approved reviews" on public.reviews
  for select to anon, authenticated
  using (is_approved = true or public.is_bellnbuy_admin());
create policy "Admins moderate reviews" on public.reviews
  for all to authenticated
  using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());

-- Least-privilege grants accompany the RLS policies.
revoke all on public.orders, public.order_items from anon, authenticated;
revoke all on public.products, public.product_images, public.product_variants, public.reviews from anon, authenticated;
grant select on public.products, public.product_images, public.product_variants, public.reviews to anon, authenticated;
grant select, insert, update, delete on public.products, public.product_images, public.product_variants, public.reviews to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant usage on schema public to anon, authenticated;
grant execute on function public.is_bellnbuy_admin() to anon, authenticated;

-- Public order creation is limited to this validated, price-authoritative RPC.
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
set search_path = pg_catalog, public, pg_temp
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
  v_unit_price integer;
begin
  if length(trim(coalesce(p_customer_name, ''))) not between 2 and 100 then
    raise exception 'Please enter a valid customer name';
  end if;
  if length(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g')) not between 10 and 16 then
    raise exception 'Please enter a valid phone number';
  end if;
  if length(trim(coalesce(p_shipping_address, ''))) not between 8 and 500 then
    raise exception 'Please enter a complete shipping address';
  end if;
  if length(trim(coalesce(p_city, ''))) < 2 then
    raise exception 'Please enter your city';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'Your cart is empty or contains too many items';
  end if;

  v_order_number := 'BNB-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 10));
  insert into public.orders (
    order_number, customer_name, customer_email, customer_phone,
    delivery_address, delivery_city, delivery_province, delivery_postal_code,
    subtotal, delivery_fee, total_amount, status, payment_method, customer_note
  ) values (
    v_order_number, trim(p_customer_name), nullif(trim(coalesce(p_email,'')), ''),
    trim(p_phone), trim(p_shipping_address), trim(p_city), coalesce(p_province,''),
    nullif(trim(coalesce(p_postal_code,'')), ''), 0, v_delivery, v_delivery,
    'new', 'COD', nullif(trim(coalesce(p_customer_note,'')), '')
  ) returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if coalesce(v_item ->> 'product_id','') !~* '^[0-9a-f-]{36}$' then
      raise exception 'Invalid product in cart';
    end if;
    v_qty := (v_item ->> 'quantity')::integer;
    v_size := trim(coalesce(v_item ->> 'size',''));
    v_color := trim(coalesce(v_item ->> 'color',''));
    if v_qty < 1 or v_qty > 20 then raise exception 'Invalid item quantity'; end if;

    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and is_active = true
      for update;
    if not found then raise exception 'A product in your cart is no longer available'; end if;
    if not (v_size = any(v_product.sizes)) then raise exception 'Selected size is unavailable'; end if;
    if not (v_color = any(v_product.colors)) then raise exception 'Selected colour is unavailable'; end if;
    if v_product.stock < v_qty then raise exception 'Insufficient stock for %', v_product.name; end if;

    v_unit_price := round(v_product.price)::integer;
    v_subtotal := v_subtotal + (v_unit_price * v_qty);
    update public.products set stock = stock - v_qty, updated_at = now() where id = v_product.id;
    insert into public.order_items (
      order_id, product_id, product_name, size, color, quantity, unit_price, total_price
    ) values (
      v_order_id, v_product.id, v_product.name, v_size, v_color, v_qty,
      v_unit_price, v_unit_price * v_qty
    );
  end loop;

  update public.orders
    set subtotal = v_subtotal, delivery_fee = v_delivery,
        total_amount = v_subtotal + v_delivery, updated_at = now()
    where id = v_order_id;

  return query select v_order_id, v_order_number, v_subtotal, v_delivery, v_subtotal + v_delivery;
end;
$$;
revoke all on function public.place_cod_order(text,text,text,jsonb,text,text,text,text,text) from public;
grant execute on function public.place_cod_order(text,text,text,jsonb,text,text,text,text,text) to anon, authenticated;

create or replace function public.get_order_status(p_order_number text, p_phone text)
returns table(order_number text, status text, created_at timestamptz, subtotal numeric, delivery_fee numeric, total_amount numeric)
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select o.order_number, o.status, o.created_at, o.subtotal, o.delivery_fee, o.total_amount
  from public.orders o
  where o.order_number = upper(trim(p_order_number))
    and regexp_replace(o.customer_phone, '[^0-9]', '', 'g') =
        regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')
  limit 1;
$$;
revoke all on function public.get_order_status(text,text) from public;
grant execute on function public.get_order_status(text,text) to anon, authenticated;

create or replace function public.submit_order_review(
  p_order_number text, p_phone text, p_product_id uuid,
  p_customer_name text, p_rating integer, p_review_text text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare v_order_id uuid; v_review_id uuid;
begin
  if length(trim(coalesce(p_customer_name,''))) not between 2 and 80 then raise exception 'Please enter your name'; end if;
  if p_rating not between 1 and 5 then raise exception 'Rating must be between 1 and 5'; end if;
  if length(trim(coalesce(p_review_text,''))) not between 5 and 1200 then raise exception 'Please enter a review'; end if;
  select o.id into v_order_id
  from public.orders o join public.order_items oi on oi.order_id=o.id
  where o.order_number=upper(trim(p_order_number))
    and regexp_replace(o.customer_phone,'[^0-9]','','g')=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g')
    and o.status='delivered' and oi.product_id=p_product_id
  limit 1;
  if v_order_id is null then raise exception 'A delivered order containing this product could not be verified'; end if;
  insert into public.reviews(order_id,product_id,customer_name,rating,review_text)
  values(v_order_id,p_product_id,trim(p_customer_name),p_rating,trim(p_review_text))
  returning id into v_review_id;
  return v_review_id;
exception when unique_violation then
  raise exception 'A review for this product has already been submitted for this order';
end;
$$;
revoke all on function public.submit_order_review(text,text,uuid,text,integer,text) from public;
grant execute on function public.submit_order_review(text,text,uuid,text,integer,text) to anon, authenticated;

-- Product photos are public to view; only the allowlisted administrator may change them.
insert into storage.buckets(id,name,public)
values('product-images','product-images',true)
on conflict(id) do update set public=true;
drop policy if exists "Admin can delete product images" on storage.objects;
drop policy if exists "Admin can update product images" on storage.objects;
drop policy if exists "Admin can upload product images" on storage.objects;
drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images" on storage.objects
  for select to anon, authenticated using(bucket_id='product-images');
create policy "Admins upload product images" on storage.objects
  for insert to authenticated with check(bucket_id='product-images' and public.is_bellnbuy_admin());
create policy "Admins update product images" on storage.objects
  for update to authenticated using(bucket_id='product-images' and public.is_bellnbuy_admin())
  with check(bucket_id='product-images' and public.is_bellnbuy_admin());
create policy "Admins delete product images" on storage.objects
  for delete to authenticated using(bucket_id='product-images' and public.is_bellnbuy_admin());

-- This is an internal event-trigger function, never an RPC for browser roles.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;

-- Starter catalogue with temporary editorial images. Replace these with actual BELLnBUY photos.
insert into public.products
  (name,slug,description,price,category,product_type,is_featured,is_new_arrival,is_active,material,sizes,colors,images,stock)
values
  ('Oversized Essential Tee','oversized-essential-tee','A clean everyday essential with a relaxed oversized silhouette.',1349,'Oversized Tees','T-Shirt',true,true,true,'Premium Cotton · 240 GSM',array['S','M','L','XL'],array['Black','White'],array['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200'],20),
  ('Signature Oversized Tee','signature-oversized-tee','A relaxed drop-shoulder fit with a minimal everyday look.',1499,'Oversized Tees','T-Shirt',false,true,true,'Premium Cotton · 240 GSM',array['S','M','L','XL'],array['Black','White'],array['https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1200'],20),
  ('Minimal Everyday Tee','minimal-everyday-tee','Minimal by design and versatile by nature.',1349,'Essentials','T-Shirt',false,true,true,'Premium Cotton · 240 GSM',array['S','M','L','XL'],array['Black','White'],array['https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=1200'],20),
  ('Classic Drop Shoulder Tee','classic-drop-shoulder-tee','A timeless drop-shoulder staple with a comfortable relaxed fit.',1499,'Oversized Tees','T-Shirt',false,true,true,'Premium Cotton · 240 GSM',array['S','M','L','XL'],array['Black','White'],array['https://images.unsplash.com/photo-1503341455253-b2e723bb3dbb?w=1200'],20),
  ('Urban Essential Tee','urban-essential-tee','A versatile streetwear essential made for everyday movement.',1349,'Essentials','T-Shirt',false,true,true,'Premium Cotton · 240 GSM',array['S','M','L','XL'],array['Black','White'],array['https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1200'],20),
  ('Premium Daily Tee','premium-daily-tee','An elevated daily essential with a clean, understated finish.',1499,'Essentials','T-Shirt',false,true,true,'Premium Cotton · 240 GSM',array['S','M','L','XL'],array['Black','White'],array['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=1200'],20)
on conflict(slug) do nothing;
