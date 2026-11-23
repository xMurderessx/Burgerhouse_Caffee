-- Política de personal confirmada por el propietario: lectura global y transición secuencial.
create table public.personal (
  usuario_id uuid primary key references auth.users(id) on delete restrict
);
alter table public.personal enable row level security;
revoke all on public.personal from public, anon, authenticated;
-- Solo un operador de confianza en el servidor puede asignar personal.
create function public.es_personal() returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select exists(select 1 from public.personal where usuario_id = auth.uid())
$$;
revoke all on function public.es_personal() from public, anon;
grant execute on function public.es_personal() to authenticated;
create policy personal_pedidos on public.pedido for select to authenticated using ((select public.es_personal()));
create policy personal_detalles on public.detalle_pedido for select to authenticated using ((select public.es_personal()));
create function public.cambiar_estado_personal(p_pedido uuid, p_estado text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare v_estado text;
begin
  if not public.es_personal() then raise exception 'Se requiere personal autorizado'; end if;
  select estado into v_estado from public.pedido where id_pedido = p_pedido for update;
  if not found then raise exception 'Pedido no disponible'; end if;
  if p_estado is null or not (
    (v_estado = 'pendiente' and p_estado in ('preparacion','cancelado')) or
    (v_estado = 'preparacion' and p_estado in ('en_camino','cancelado')) or
    (v_estado = 'en_camino' and p_estado = 'entregado')
  ) then raise exception 'Transición de estado no permitida'; end if;
  update public.pedido set estado = p_estado where id_pedido = p_pedido;
  return p_pedido;
end $$;
revoke all on function public.cambiar_estado_personal(uuid,text) from public, anon;
grant execute on function public.cambiar_estado_personal(uuid,text) to authenticated;
