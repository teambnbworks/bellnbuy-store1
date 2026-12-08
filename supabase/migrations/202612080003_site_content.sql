create table if not exists public.site_content (
  content_key text primary key,
  label text not null,
  section text not null,
  content_type text not null check (content_type in ('text','textarea','image')),
  content_value text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;

drop policy if exists "Public can read site content" on public.site_content;
create policy "Public can read site content" on public.site_content
  for select to anon, authenticated using (true);

drop policy if exists "Admins insert site content" on public.site_content;
create policy "Admins insert site content" on public.site_content
  for insert to authenticated with check (public.is_bellnbuy_admin());

drop policy if exists "Admins update site content" on public.site_content;
create policy "Admins update site content" on public.site_content
  for update to authenticated using (public.is_bellnbuy_admin())
  with check (public.is_bellnbuy_admin());

drop policy if exists "Admins delete site content" on public.site_content;
create policy "Admins delete site content" on public.site_content
  for delete to authenticated using (public.is_bellnbuy_admin());
