begin;

-- La función pública de compra deja de depender de la RPC antigua.
-- Se mantienen pedidos históricos sin inventar su información de contacto.
create function public.validar_contacto_pedido()
returns trigger language plpgsql set search_path=pg_catalog as $$
begin
  if new.nombre_cliente is null or length(trim(new.nombre_cliente)) not between 2 and 120
    or new.telefono_cliente is null or trim(new.telefono_cliente) !~ '^[+0-9 ()-]{7,25}$'
    or length(regexp_replace(new.telefono_cliente,'[^0-9]','','g')) < 7 then
    raise exception 'Introduce un nombre y un teléfono válidos';
  end if;
  return new;
end $$;
revoke all on function public.validar_contacto_pedido() from public,anon,authenticated;
create trigger pedido_contacto_obligatorio before insert or update of nombre_cliente,telefono_cliente on public.pedido
for each row execute function public.validar_contacto_pedido();

alter table public.detalle_pedido add column personalizaciones jsonb not null default '[]'::jsonb
  check (personalizaciones in ('[]'::jsonb,'["sin_cebolla"]'::jsonb));
alter table public.detalle_pedido drop constraint detalle_pedido_pedido_id_producto_id_key;
alter table public.detalle_pedido add constraint detalle_variante_unica unique(pedido_id,producto_id,personalizaciones);

-- Las variantes comparten el límite de 100 unidades por producto.
create function public.validar_cantidad_acumulada()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
  perform 1 from public.pedido where id_pedido=new.pedido_id for update;
  if new.cantidad + coalesce((select sum(cantidad) from public.detalle_pedido
    where pedido_id=new.pedido_id and producto_id=new.producto_id and id_detalle<>new.id_detalle),0) > 100 then
    raise exception 'Máximo 100 unidades por producto, sumando sus personalizaciones';
  end if;
  return new;
end $$;
revoke all on function public.validar_cantidad_acumulada() from public,anon,authenticated;
create trigger detalle_cantidad_acumulada before insert or update on public.detalle_pedido
for each row execute function public.validar_cantidad_acumulada();

create or replace function public.crear_pedido_contacto(p_lineas jsonb,p_direccion text,p_entrega text,p_pago text,p_request_id uuid,p_nombre text,p_telefono text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare
  v_user uuid:=auth.uid(); v_id uuid; v_line jsonb; v_producto public.producto;
  v_cantidad integer; v_personalizaciones jsonb;
begin
  if v_user is null then raise exception 'No se pudo verificar al comprador'; end if;
  if p_nombre is null or length(trim(p_nombre)) not between 2 and 120
    or p_telefono is null or trim(p_telefono) !~ '^[+0-9 ()-]{7,25}$'
    or length(regexp_replace(p_telefono,'[^0-9]','','g')) < 7 then
    raise exception 'Introduce un nombre y un teléfono válidos';
  end if;
  if p_lineas is null or jsonb_typeof(p_lineas)<>'array' then raise exception 'Líneas inválidas'; end if;
  if jsonb_array_length(p_lineas) not between 1 and 100 then raise exception 'Se requieren entre 1 y 100 líneas'; end if;
  if p_entrega is null or p_entrega not in ('delivery','pickup') or p_pago is null or p_pago not in ('card','cash')
    or p_direccion is null or length(trim(p_direccion)) not between 1 and 500 or p_request_id is null then
    raise exception 'Datos del pedido inválidos';
  end if;
  insert into public.cliente(id_cliente) values(v_user) on conflict do nothing;
  insert into public.pedido(cliente_id,direccion,metodo_entrega,metodo_pago,costo_envio,request_id,nombre_cliente,telefono_cliente)
    values(v_user,trim(p_direccion),p_entrega,p_pago,case when p_entrega='delivery' then 15 else 0 end,p_request_id,trim(p_nombre),trim(p_telefono))
    on conflict(cliente_id,request_id) do nothing returning id_pedido into v_id;
  if v_id is null then
    select id_pedido into v_id from public.pedido where cliente_id=v_user and request_id=p_request_id;
    return v_id;
  end if;
  for v_line in select value from jsonb_array_elements(p_lineas) loop
    if jsonb_typeof(v_line)<>'object' or jsonb_typeof(v_line->'cantidad')<>'number'
      or (v_line->>'cantidad') !~ '^[0-9]{1,3}$' then raise exception 'Cantidad inválida'; end if;
    v_cantidad:=(v_line->>'cantidad')::integer;
    if v_cantidad not between 1 and 100 then raise exception 'Máximo 100 unidades por producto'; end if;
    select * into v_producto from public.producto where id_producto=(v_line->>'producto_id')::uuid for share;
    if not found then raise exception 'Producto inexistente'; end if;
    v_personalizaciones:=coalesce(v_line->'personalizaciones','[]'::jsonb);
    if v_personalizaciones not in ('[]'::jsonb,'["sin_cebolla"]'::jsonb)
      or (v_personalizaciones<>'[]'::jsonb and v_producto.nombre<>'The Haus Double') then
      raise exception 'Personalización no disponible para este producto';
    end if;
    insert into public.detalle_pedido(pedido_id,producto_id,cantidad,precio_aplicado,personalizaciones)
      values(v_id,v_producto.id_producto,v_cantidad,v_producto.precio_catalogo,v_personalizaciones);
  end loop;
  update public.pedido set total=(select sum(cantidad*precio_aplicado) from public.detalle_pedido where pedido_id=v_id)
    where id_pedido=v_id;
  return v_id;
end $$;
revoke all on function public.crear_pedido_contacto(jsonb,text,text,text,uuid,text,text) from public,anon;
grant execute on function public.crear_pedido_contacto(jsonb,text,text,text,uuid,text,text) to authenticated;

-- No se elimina la firma antigua: queda cerrada y con error explícito, incluso
-- ante un permiso concedido accidentalmente en el futuro.
create or replace function public.crear_pedido(p_lineas jsonb,p_direccion text,p_entrega text,p_pago text,p_request_id uuid)
returns uuid language plpgsql set search_path=pg_catalog as $$
begin
  raise exception 'Función antigua deshabilitada: utiliza crear_pedido_contacto con nombre y teléfono';
end $$;
revoke all on function public.crear_pedido(jsonb,text,text,text,uuid) from public,anon,authenticated,service_role;
commit;
