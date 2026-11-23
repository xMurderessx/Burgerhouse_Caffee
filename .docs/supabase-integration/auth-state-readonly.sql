-- Sin identidades ni datos personales. No modifica la base.
select jsonb_build_object(
  'auth_sin_cliente', (select count(*) from auth.users u left join public.cliente c on c.id_cliente=u.id where c.id_cliente is null),
  'cliente_sin_auth', (select count(*) from public.cliente c left join auth.users u on u.id=c.id_cliente where u.id is null),
  'trigger', (select pg_get_triggerdef(oid) from pg_trigger where tgname='burgerhaus_cliente_auth_insert' and tgrelid='auth.users'::regclass),
  'funcion', pg_get_functiondef('public.burgerhaus_vincular_cliente_auth()'::regprocedure),
  'rls', (select jsonb_object_agg(relname,relrowsecurity) from pg_class where oid in ('public.cliente'::regclass,'public.pedido'::regclass,'public.detalle_pedido'::regclass,'public.personal'::regclass,'public.producto'::regclass)),
  'anon_puede_insertar_personal', has_table_privilege('anon','public.personal','INSERT'),
  'usuario_puede_insertar_personal', has_table_privilege('authenticated','public.personal','INSERT')
) as estado_auth;
