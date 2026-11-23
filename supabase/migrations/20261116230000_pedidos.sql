-- Modelo del PDF, pp. 7–13. Revisar/aplicar únicamente al remoto de esta aplicación.
create table public.cliente (
  id_cliente uuid primary key references auth.users(id) on delete restrict
);
create table public.producto (
  id_producto uuid primary key default gen_random_uuid(),
  nombre text not null unique check (length(trim(nombre)) between 1 and 200),
  precio_catalogo numeric(12,2) not null check (precio_catalogo >= 0)
);
create table public.pedido (
  id_pedido uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.cliente(id_cliente) on delete restrict,
  fecha_hora timestamptz not null default now(),
  estado text not null default 'pendiente' check (estado in ('pendiente','preparacion','en_camino','entregado','cancelado')),
  total numeric(12,2) not null default 0 check (total >= 0),
  costo_envio numeric(12,2) not null check (costo_envio in (0,15)),
  direccion text not null check (length(trim(direccion)) between 1 and 500),
  metodo_entrega text not null check (metodo_entrega in ('delivery','pickup')),
  metodo_pago text not null check (metodo_pago in ('card','cash')),
  request_id uuid not null,
  unique(cliente_id, request_id)
);
create index pedido_cliente_idx on public.pedido(cliente_id, fecha_hora desc);
create table public.detalle_pedido (
  id_detalle uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedido(id_pedido) on delete restrict,
  producto_id uuid not null references public.producto(id_producto) on delete restrict,
  cantidad integer not null check (cantidad between 1 and 100),
  precio_aplicado numeric(12,2) not null check (precio_aplicado >= 0),
  unique(pedido_id, producto_id)
);
create index detalle_producto_idx on public.detalle_pedido(producto_id);

alter table public.cliente enable row level security;
alter table public.producto enable row level security;
alter table public.pedido enable row level security;
alter table public.detalle_pedido enable row level security;
revoke all on public.cliente, public.producto, public.pedido, public.detalle_pedido from public, anon, authenticated;
grant select on public.producto to anon, authenticated;
grant select on public.cliente, public.pedido, public.detalle_pedido to authenticated;
create policy catalogo_lectura on public.producto for select to anon, authenticated using (true);
create policy cliente_propio on public.cliente for select to authenticated using (id_cliente = (select auth.uid()));
create policy pedido_propio on public.pedido for select to authenticated using (cliente_id = (select auth.uid()));
create policy detalle_propio on public.detalle_pedido for select to authenticated using (
  exists (select 1 from public.pedido p where p.id_pedido = pedido_id and p.cliente_id = (select auth.uid()))
);
-- No hay políticas de escritura: las mutaciones solo pasan por estas funciones.
create function public.crear_pedido(p_lineas jsonb, p_direccion text, p_entrega text, p_pago text, p_request_id uuid)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare
  v_user uuid := auth.uid(); v_id uuid; v_line jsonb; v_precio numeric(12,2); v_producto uuid; v_cantidad integer;
begin
  if v_user is null then raise exception 'Inicia sesión para crear un pedido'; end if;
  if p_lineas is null or jsonb_typeof(p_lineas) <> 'array' then raise exception 'Líneas inválidas'; end if;
  if jsonb_array_length(p_lineas) not between 1 and 100 then raise exception 'Se requieren entre 1 y 100 líneas'; end if;
  if p_entrega is null or p_entrega not in ('delivery','pickup') or p_pago is null or p_pago not in ('card','cash')
    or p_direccion is null or length(trim(p_direccion)) not between 1 and 500 or p_request_id is null then
    raise exception 'Datos del pedido inválidos';
  end if;
  insert into public.cliente values (v_user) on conflict do nothing;
  insert into public.pedido(cliente_id, direccion, metodo_entrega, metodo_pago, costo_envio, request_id)
    values(v_user, trim(p_direccion), p_entrega, p_pago, case when p_entrega = 'delivery' then 15 else 0 end, p_request_id)
    on conflict (cliente_id, request_id) do nothing returning id_pedido into v_id;
  if v_id is null then
    select id_pedido into v_id from public.pedido where cliente_id = v_user and request_id = p_request_id;
    return v_id;
  end if;
  for v_line in select value from jsonb_array_elements(p_lineas) loop
    if jsonb_typeof(v_line) <> 'object' or jsonb_typeof(v_line->'cantidad') <> 'number'
      or (v_line->>'cantidad') !~ '^[0-9]{1,3}$' then raise exception 'Cantidad inválida'; end if;
    v_cantidad := (v_line->>'cantidad')::integer;
    if v_cantidad not between 1 and 100 then raise exception 'Cantidad fuera de rango'; end if;
    v_producto := (v_line->>'producto_id')::uuid;
    select precio_catalogo into v_precio from public.producto where id_producto = v_producto for share;
    if not found then raise exception 'Producto inexistente'; end if;
    insert into public.detalle_pedido(pedido_id, producto_id, cantidad, precio_aplicado)
      values(v_id, v_producto, v_cantidad, v_precio);
  end loop;
  update public.pedido set total = (select sum(cantidad * precio_aplicado) from public.detalle_pedido where pedido_id = v_id)
    where id_pedido = v_id;
  return v_id;
end $$;

create function public.cambiar_cantidad(p_pedido uuid, p_detalle uuid, p_cantidad integer)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare v_pedido public.pedido;
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  select * into v_pedido from public.pedido where id_pedido = p_pedido and cliente_id = auth.uid() for update;
  if not found then raise exception 'Pedido no disponible'; end if;
  if v_pedido.estado <> 'pendiente' then raise exception 'Solo puedes modificar un pedido pendiente'; end if;
  if p_cantidad is null or p_cantidad not between 1 and 100 then raise exception 'Cantidad fuera de rango'; end if;
  update public.detalle_pedido set cantidad = p_cantidad where id_detalle = p_detalle and pedido_id = p_pedido;
  if not found then raise exception 'Línea no disponible'; end if;
  update public.pedido set total = (select sum(cantidad * precio_aplicado) from public.detalle_pedido where pedido_id = p_pedido)
    where id_pedido = p_pedido;
  return p_pedido;
end $$;

create function public.cancelar_pedido(p_pedido uuid)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare v_pedido public.pedido;
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  select * into v_pedido from public.pedido where id_pedido = p_pedido and cliente_id = auth.uid() for update;
  if not found then raise exception 'Pedido no disponible'; end if;
  if v_pedido.estado <> 'pendiente' then raise exception 'Solo puedes cancelar un pedido pendiente'; end if;
  update public.pedido set estado = 'cancelado' where id_pedido = p_pedido;
  return p_pedido;
end $$;
revoke all on function public.crear_pedido(jsonb,text,text,text,uuid), public.cambiar_cantidad(uuid,uuid,integer), public.cancelar_pedido(uuid) from public, anon;
grant execute on function public.crear_pedido(jsonb,text,text,text,uuid), public.cambiar_cantidad(uuid,uuid,integer), public.cancelar_pedido(uuid) to authenticated;
