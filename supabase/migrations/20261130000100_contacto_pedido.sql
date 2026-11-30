-- Datos de contacto por pedido; heredan las políticas RLS de pedido.
begin;
alter table public.pedido add column nombre_cliente text;
alter table public.pedido add column telefono_cliente text;
alter table public.pedido add constraint pedido_nombre_valido check (nombre_cliente is null or length(trim(nombre_cliente)) between 2 and 120);
alter table public.pedido add constraint pedido_telefono_valido check (telefono_cliente is null or telefono_cliente ~ '^[+0-9 ()-]{7,25}$');

create function public.crear_pedido_contacto(p_lineas jsonb, p_direccion text, p_entrega text, p_pago text, p_request_id uuid, p_nombre text, p_telefono text)
returns uuid language plpgsql security definer set search_path = pg_catalog as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'No se pudo verificar al comprador'; end if;
  if p_nombre is null or length(trim(p_nombre)) not between 2 and 120
    or p_telefono is null or trim(p_telefono) !~ '^[+0-9 ()-]{7,25}$'
    or length(regexp_replace(p_telefono, '[^0-9]', '', 'g')) < 7 then
    raise exception 'Revisa el nombre y el teléfono de contacto';
  end if;
  v_id := public.crear_pedido(p_lineas, p_direccion, p_entrega, p_pago, p_request_id);
  update public.pedido set nombre_cliente = trim(p_nombre), telefono_cliente = trim(p_telefono)
    where id_pedido = v_id and cliente_id = auth.uid() and nombre_cliente is null;
  return v_id;
end $$;
revoke all on function public.crear_pedido_contacto(jsonb,text,text,text,uuid,text,text) from public, anon;
grant execute on function public.crear_pedido_contacto(jsonb,text,text,text,uuid,text,text) to authenticated;
commit;
