-- Compatible con pedidos existentes. No inventa plazos: personal los asigna explícitamente.
alter table public.pedido add column codigo text generated always as ('BH-' || upper(replace(id_pedido::text,'-',''))) stored;
alter table public.pedido add constraint pedido_codigo_unique unique(codigo);
alter table public.pedido add column preparacion_minutos integer check(preparacion_minutos between 1 and 240);
alter table public.pedido add column transporte_minutos integer check(transporte_minutos between 0 and 240);
alter table public.pedido add column estimacion_asignada_en timestamptz;
alter table public.pedido add column estimacion_asignada_por uuid references auth.users(id) on delete restrict;
alter table public.pedido add column estimada_para timestamptz;
create function public.estimar_pedido(p_pedido uuid,p_preparacion integer,p_transporte integer)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare v_pedido public.pedido;
begin
 if not public.es_personal() then raise exception 'Se requiere personal autorizado'; end if;
 select * into v_pedido from public.pedido where id_pedido=p_pedido for update;
 if not found then raise exception 'Pedido no disponible'; end if;
 if v_pedido.estado in ('entregado','cancelado') then raise exception 'Pedido finalizado'; end if;
 if p_preparacion is null or p_preparacion not between 1 and 240 or p_transporte is null or p_transporte not between 0 and 240 then raise exception 'Minutos fuera de rango'; end if;
 if v_pedido.metodo_entrega='pickup' and p_transporte<>0 then raise exception 'Retiro no requiere transporte'; end if;
 update public.pedido set preparacion_minutos=p_preparacion,transporte_minutos=p_transporte,
 estimacion_asignada_en=now(),estimacion_asignada_por=auth.uid(),
 estimada_para=now()+make_interval(mins=>p_preparacion+p_transporte) where id_pedido=p_pedido;
 return p_pedido;
end $$;
revoke all on function public.estimar_pedido(uuid,integer,integer) from public,anon;
grant execute on function public.estimar_pedido(uuid,integer,integer) to authenticated;
