-- Aprobada expresamente por el propietario el 23 de noviembre de 2026.
begin;

create function public.burgerhaus_vincular_cliente_auth()
returns trigger
language plpgsql security definer set search_path = pg_catalog
as $$
begin
  -- cliente solo admite id_cliente: no copiar correo, nombre, roles ni metadatos.
  insert into public.cliente(id_cliente) values (new.id) on conflict (id_cliente) do nothing;
  return new;
end;
$$;

revoke all on function public.burgerhaus_vincular_cliente_auth() from public, anon, authenticated;

create trigger burgerhaus_cliente_auth_insert
after insert on auth.users
for each row execute function public.burgerhaus_vincular_cliente_auth();

-- Vincula identidades anteriores sin duplicar clientes ni asignar personal.
insert into public.cliente(id_cliente)
select id from auth.users
on conflict (id_cliente) do nothing;

commit;
