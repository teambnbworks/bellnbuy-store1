revoke all on function public.place_cod_order(text,text,text,jsonb,text,text,text,text,text) from public, anon, authenticated;
revoke all on function public.place_cod_order_v2(text,text,text,jsonb,text,text,text,text,text,boolean) from public, authenticated;
grant execute on function public.place_cod_order_v2(text,text,text,jsonb,text,text,text,text,text,boolean) to anon;
