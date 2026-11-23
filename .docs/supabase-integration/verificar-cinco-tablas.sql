-- Solo lectura. No expone datos privados de clientes, pedidos ni credenciales.
select jsonb_build_object(
  'conteos', jsonb_build_object(
    'cliente', (select count(*) from public.cliente),
    'detalle_pedido', (select count(*) from public.detalle_pedido),
    'pedido', (select count(*) from public.pedido),
    'personal', (select count(*) from public.personal),
    'producto', (select count(*) from public.producto)
  ),
  'catalogo', (select jsonb_agg(jsonb_build_object('id',id_producto,'nombre',nombre,'precio',precio_catalogo) order by nombre) from public.producto),
  'columnas', (select jsonb_agg(jsonb_build_object('tabla',table_name,'columna',column_name,'tipo',data_type,'nullable',is_nullable,'default',column_default) order by table_name,ordinal_position)
    from information_schema.columns where table_schema='public' and table_name in ('cliente','detalle_pedido','pedido','personal','producto')),
  'restricciones', (select jsonb_agg(jsonb_build_object('tabla',c.conrelid::regclass::text,'nombre',c.conname,'tipo',c.contype,'validada',c.convalidated,'definicion',pg_get_constraintdef(c.oid)) order by c.conrelid::regclass::text,c.conname)
    from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public' and c.conrelid in ('public.cliente'::regclass,'public.detalle_pedido'::regclass,'public.pedido'::regclass,'public.personal'::regclass,'public.producto'::regclass)),
  'rls', (select jsonb_agg(jsonb_build_object('tabla',c.relname,'activa',c.relrowsecurity) order by c.relname)
    from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('cliente','detalle_pedido','pedido','personal','producto')),
  'politicas', (select jsonb_agg(jsonb_build_object('tabla',tablename,'nombre',policyname,'roles',roles,'operacion',cmd,'using',qual,'with_check',with_check) order by tablename,policyname)
    from pg_policies where schemaname='public' and tablename in ('cliente','detalle_pedido','pedido','personal','producto')),
  'permisos_api', (select jsonb_agg(jsonb_build_object('tabla',c.relname,'rol',r.nombre,'permiso',p.nombre,'concedido',has_table_privilege(r.nombre,c.oid,p.nombre)) order by c.relname,r.nombre,p.nombre)
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    cross join (values ('anon'::text),('authenticated'::text)) r(nombre)
    cross join (values ('SELECT'::text),('INSERT'::text),('UPDATE'::text),('DELETE'::text)) p(nombre)
    where n.nspname='public' and c.relname in ('cliente','detalle_pedido','pedido','personal','producto')),
  'funciones', (select jsonb_agg(jsonb_build_object('nombre',p.proname,'argumentos',pg_get_function_arguments(p.oid),'security_definer',p.prosecdef,'configuracion',p.proconfig,'anon_ejecuta',has_function_privilege('anon',p.oid,'EXECUTE'),'autenticado_ejecuta',has_function_privilege('authenticated',p.oid,'EXECUTE')) order by p.proname)
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('crear_pedido','cambiar_cantidad','cancelar_pedido','es_personal','cambiar_estado_personal','estimar_pedido','burgerhaus_vincular_cliente_auth')),
  'integridad', jsonb_build_object(
    'clientes_sin_auth', (select count(*) from public.cliente c left join auth.users u on u.id=c.id_cliente where u.id is null),
    'personal_sin_auth', (select count(*) from public.personal p left join auth.users u on u.id=p.usuario_id where u.id is null),
    'pedidos_sin_cliente', (select count(*) from public.pedido p left join public.cliente c on c.id_cliente=p.cliente_id where c.id_cliente is null),
    'detalles_sin_pedido', (select count(*) from public.detalle_pedido d left join public.pedido p on p.id_pedido=d.pedido_id where p.id_pedido is null),
    'detalles_sin_producto', (select count(*) from public.detalle_pedido d left join public.producto p on p.id_producto=d.producto_id where p.id_producto is null),
    'totales_inconsistentes', (select count(*) from public.pedido p where p.total <> coalesce((select sum(d.cantidad*d.precio_aplicado) from public.detalle_pedido d where d.pedido_id=p.id_pedido),0))
  )
) as verificacion;
