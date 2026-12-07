begin;
alter table public.cliente add column nombre text check(nombre is null or length(trim(nombre)) between 2 and 120);
alter table public.cliente add column telefono text check(telefono is null or (telefono ~ '^[+0-9 ()-]{7,25}$' and length(regexp_replace(telefono,'[^0-9]','','g')) >= 7));

create or replace function public.burgerhaus_vincular_cliente_auth()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare v_nombre text:=trim(new.raw_user_meta_data->>'nombre'); v_telefono text:=trim(new.raw_user_meta_data->>'telefono');
begin
 if new.email is not null and (v_nombre is null or length(v_nombre) not between 2 and 120 or v_telefono is null or v_telefono !~ '^[+0-9 ()-]{7,25}$' or length(regexp_replace(v_telefono,'[^0-9]','','g')) < 7) then
  raise exception 'Nombre y celular válidos son obligatorios para el registro';
 end if;
 insert into public.cliente(id_cliente,nombre,telefono) values(new.id,v_nombre,v_telefono) on conflict(id_cliente) do nothing;
 return new;
end $$;
revoke all on function public.burgerhaus_vincular_cliente_auth() from public,anon,authenticated;

create function public.actualizar_perfil(p_nombre text,p_telefono text)
returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise exception 'Inicia sesión para actualizar tu perfil'; end if;
 if p_nombre is null or length(trim(p_nombre)) not between 2 and 120 or p_telefono is null or trim(p_telefono) !~ '^[+0-9 ()-]{7,25}$' or length(regexp_replace(p_telefono,'[^0-9]','','g')) < 7 then
  raise exception 'Introduce tu nombre y un celular válido';
 end if;
 update public.cliente set nombre=trim(p_nombre),telefono=trim(p_telefono) where id_cliente=auth.uid();
 if not found then raise exception 'Perfil no disponible'; end if;
end $$;
revoke all on function public.actualizar_perfil(text,text) from public,anon;
grant execute on function public.actualizar_perfil(text,text) to authenticated;
commit;
