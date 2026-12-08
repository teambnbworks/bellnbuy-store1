-- The storefront does not call get_order_status; remove its anonymous API exposure.
revoke execute on function public.get_order_status(text,text) from anon, authenticated;