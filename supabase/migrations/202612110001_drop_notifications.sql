create table if not exists public.drop_notifications (
  id uuid primary key default gen_random_uuid(),
  contact text not null,
  contact_type text not null check (contact_type in ('email', 'whatsapp')),
  created_at timestamptz not null default now(),
  constraint drop_notifications_contact_length check (char_length(btrim(contact)) between 6 and 254)
);

create unique index if not exists drop_notifications_contact_type_unique
  on public.drop_notifications (contact_type, lower(btrim(contact)));

alter table public.drop_notifications enable row level security;

grant insert on public.drop_notifications to anon, authenticated;
grant select on public.drop_notifications to authenticated;

drop policy if exists "Public can subscribe to drop notifications" on public.drop_notifications;
create policy "Public can subscribe to drop notifications"
  on public.drop_notifications
  for insert to anon, authenticated
  with check (
    (contact_type = 'email' and contact ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$')
    or (contact_type = 'whatsapp' and contact ~ '^\+?[0-9][0-9 -]{8,17}$')
  );

drop policy if exists "BELLnBUY admins can view drop notifications" on public.drop_notifications;
create policy "BELLnBUY admins can view drop notifications"
  on public.drop_notifications
  for select to authenticated
  using (public.is_bellnbuy_admin());
