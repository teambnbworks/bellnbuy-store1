create table if not exists public.admin_sales_settings (
  id boolean primary key default true check (id = true),
  sales_reset_at timestamptz not null default '1970-01-01T00:00:00Z',
  updated_at timestamptz not null default now()
);
insert into public.admin_sales_settings (id) values (true) on conflict (id) do nothing;
alter table public.admin_sales_settings enable row level security;
drop policy if exists "Admins view sales settings" on public.admin_sales_settings;
create policy "Admins view sales settings" on public.admin_sales_settings for select to authenticated using (public.is_bellnbuy_admin());
drop policy if exists "Admins update sales settings" on public.admin_sales_settings;
create policy "Admins update sales settings" on public.admin_sales_settings for update to authenticated using (public.is_bellnbuy_admin()) with check (public.is_bellnbuy_admin());
drop policy if exists "Admins delete orders" on public.orders;
create policy "Admins delete orders" on public.orders for delete to authenticated using (public.is_bellnbuy_admin());
