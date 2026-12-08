-- Reduce overlapping RLS policies and remove duplicate indexes.
drop policy if exists "Admins manage products" on public.products;
create policy "Admins insert products" on public.products
  for insert to authenticated with check (public.is_bellnbuy_admin());
create policy "Admins update products" on public.products
  for update to authenticated using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());
create policy "Admins delete products" on public.products
  for delete to authenticated using (public.is_bellnbuy_admin());

drop policy if exists "Admins manage product images" on public.product_images;
create policy "Admins insert product images" on public.product_images
  for insert to authenticated with check (public.is_bellnbuy_admin());
create policy "Admins update product images" on public.product_images
  for update to authenticated using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());
create policy "Admins delete product images" on public.product_images
  for delete to authenticated using (public.is_bellnbuy_admin());

drop policy if exists "Admins manage product variants" on public.product_variants;
create policy "Admins insert product variants" on public.product_variants
  for insert to authenticated with check (public.is_bellnbuy_admin());
create policy "Admins update product variants" on public.product_variants
  for update to authenticated using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());
create policy "Admins delete product variants" on public.product_variants
  for delete to authenticated using (public.is_bellnbuy_admin());

drop policy if exists "Admins moderate reviews" on public.reviews;
create policy "Admins update reviews" on public.reviews
  for update to authenticated using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());
create policy "Admins delete reviews" on public.reviews
  for delete to authenticated using (public.is_bellnbuy_admin());

drop index if exists public.order_items_order_idx;
drop index if exists public.orders_created_idx;

alter table public.products
  drop constraint if exists products_stock_check;
alter table public.products
  add constraint products_stock_check check (stock >= 0);

alter table public.orders
  drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check check (payment_method = 'COD');
alter table public.orders
  drop constraint if exists orders_delivery_fee_check;
alter table public.orders
  add constraint orders_delivery_fee_check check (delivery_fee = 200);

revoke all on function public.rls_auto_enable() from public, anon, authenticated;
