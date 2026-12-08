-- Production hardening for BELLnBUY
-- Keep guest checkout and verified guest reviews available to anon,
-- while removing unnecessary direct access from authenticated sessions.
begin;
alter table private.order_attempts enable row level security;
revoke all on schema private from public, anon, authenticated;
revoke all on table private.order_attempts from public, anon, authenticated;
update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif','image/gif']
where id = 'product-images';
revoke execute on function public.get_order_status(text,text) from authenticated;
revoke execute on function public.place_cod_order(text,text,text,jsonb,text,text,text,text,text) from authenticated;
revoke execute on function public.submit_order_review(text,text,uuid,text,integer,text) from authenticated;
commit;