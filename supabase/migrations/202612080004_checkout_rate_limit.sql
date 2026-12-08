-- Guest checkout abuse controls: cap successful orders to three per phone per 15 minutes.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.order_attempts (
  id uuid primary key default gen_random_uuid(),
  phone_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists order_attempts_phone_time_idx
  on private.order_attempts(phone_hash, created_at desc);
revoke all on private.order_attempts from public, anon, authenticated;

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
set search_path = pg_catalog, public, private, pg_temp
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
  v_phone text;
  v_phone_hash text;
  v_recent_orders integer;
begin
  if length(trim(coalesce(p_customer_name, ''))) not between 2 and 100 then
    raise exception 'Please enter a valid customer name';
  end if;
  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if length(v_phone) not between 10 and 16 then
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

  v_phone_hash := encode(digest(v_phone, 'sha256'), 'hex');
  perform pg_advisory_xact_lock(hashtextextended(v_phone_hash, 0));
  delete from private.order_attempts where created_at < now() - interval '1 day';
  select count(*) into v_recent_orders
  from private.order_attempts
  where phone_hash = v_phone_hash
    and created_at > now() - interval '15 minutes';
  if v_recent_orders >= 3 then
    raise exception 'Too many orders were placed from this phone. Please wait 15 minutes or contact the store.';
  end if;
  insert into private.order_attempts(phone_hash) values(v_phone_hash);

  v_order_number := 'BNB-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 10));
  insert into public.orders (
    order_number, customer_name, customer_email, customer_phone,
    delivery_address, delivery_city, delivery_province, delivery_postal_code,
    subtotal, delivery_fee, total_amount, status, payment_method, customer_note
  ) values (
    v_order_number, trim(p_customer_name), nullif(trim(coalesce(p_email,'')), ''),
    v_phone, trim(p_shipping_address), trim(p_city), coalesce(p_province,''),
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
