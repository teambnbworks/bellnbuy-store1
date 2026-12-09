alter table public.orders
  add column if not exists terms_accepted boolean not null default false,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists whatsapp_confirmation_sent_at timestamptz,
  add column if not exists advance_payment_received boolean not null default false,
  add column if not exists advance_payment_amount numeric(12,2) not null default 0,
  add column if not exists advance_payment_received_at timestamptz,
  add column if not exists order_closed_at timestamptz;

create or replace function public.place_cod_order_v2(
  p_customer_name text,
  p_phone text,
  p_shipping_address text,
  p_items jsonb,
  p_email text,
  p_city text,
  p_province text,
  p_postal_code text,
  p_customer_note text,
  p_terms_accepted boolean
)
returns table(order_id uuid, order_number text, subtotal_pkr integer, delivery_fee_pkr integer, total_pkr integer)
language plpgsql
security definer
set search_path to 'pg_catalog','public','private','pg_temp'
as $function$
declare
  v_order record;
begin
  if p_terms_accepted is distinct from true then
    raise exception 'Please accept the Terms & Conditions before placing your order';
  end if;
  select * into v_order
  from public.place_cod_order(
    p_customer_name, p_phone, p_shipping_address, p_items,
    p_email, p_city, p_province, p_postal_code, p_customer_note
  );
  update public.orders
    set terms_accepted = true, terms_accepted_at = now(), updated_at = now()
    where id = v_order.order_id;
  return query select v_order.order_id, v_order.order_number,
    v_order.subtotal_pkr, v_order.delivery_fee_pkr, v_order.total_pkr;
end;
$function$;

revoke all on function public.place_cod_order_v2(text,text,text,jsonb,text,text,text,text,text,boolean) from public;
grant execute on function public.place_cod_order_v2(text,text,text,jsonb,text,text,text,text,text,boolean) to anon, authenticated;
