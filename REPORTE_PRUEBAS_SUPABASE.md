# Reporte de pruebas reales de Supabase — Burgerhaus & Café

Fecha de revisión: 16 de noviembre de 2026, zona America/La_Paz.
Proyecto conservado: **bioaxsjlbfhsgpwtuoqb**. Ejecución QA: `6d45a3e0-dd00-4a3f-b6f6-1346f0a8eecc`.

## Resultado y alcance

**68 comprobaciones automáticas Cloud/Edge aprobadas y 0 fallidas.** Incluyen una comprobación conjunta de **9 casos PK/FK/CHECK** ejecutados realmente por SQL con rollback. Además, pasaron **31 comprobaciones SQL locales**, la sintaxis de 10 archivos, validación de clave y bundle. No se suman los 9 casos SQL otra vez al total automático.

El intento de **registro público es una prueba separada no aprobada/completada**: HTTP 400, bloqueado por Auth; mensaje sanitizado: Email address "[correo oculto]" is invalid. Identidad creada por ese intento: no. No se contabiliza como registro válido dentro de las 68 aprobadas. La recepción y confirmación por correo siguen pendientes.

No se creó otro proyecto, ni tablas, ni migraciones. Se conservaron credenciales, catálogo y RLS. Las cuentas A/B/personal se crearon mediante administración privada solo para QA; las consultas de permisos y la aplicación utilizaron publishable y sesiones reales. No se asignó personal a cuentas reales.

## Tabla de resultados solicitada

| Tabla | Registros antes | Pruebas realizadas | Resultado | Registros después |
|---|---:|---|---|---:|
| cliente | 0 | Auth, compra, PK, FK, ausencia de duplicados y privacidad | Auth/compra/permisos aprobados; registro público no confirmado | 0 |
| producto | 14 | 14 lecturas/precios, correspondencia con fuente y SDK del navegador | Aprobado en esta ejecución | 14 |
| pedido | 0 | Compra, idempotencia, total, envío y persistencia entre sesiones | Aprobado en esta ejecución | 0 |
| detalle_pedido | 0 | Dos productos, cantidades, FK y suma de líneas | Aprobado en esta ejecución | 0 |
| personal | 0 | Fixture temporal, lectura autorizada y estados; cliente rechazado | Aprobado en esta ejecución | 0 |

Los conteos finales son **posteriores a la limpieza autorizada de QA**. Un cero al finalizar no significa que no se guardó la compra: se verificó que permanecía entre sesiones antes de eliminar exclusivamente los fixtures.

| Tabla | Antes | Durante, antes de limpiar | Después de limpiar |
|---|---:|---:|---:|
| cliente | 0 | 2 | 0 |
| producto | 14 | 14 | 14 |
| pedido | 0 | 23 | 0 |
| detalle_pedido | 0 | 24 | 0 |
| personal | 0 | 1 | 0 |

Igualdad de conteos iniciales/finales: **true**. Catálogo completo idéntico: **true**. Se validó proyecto, runId y marca privada en cada identidad antes de borrar datos QA.

## Los 14 productos consultados realmente

Esta tabla procede de SELECT real, no de datos simulados. Se compararon nombre/precio con las 14 filas del catálogo fuente `supabase/seed.sql`, sin volver a cargarlo ni editarlo. El SDK del navegador devolvió también las 14 filas. El sitio distribuye estos elementos entre tarjetas principales, detalle y extras; no se afirma que todos sean tarjetas de la portada.

| Nombre | ID real | Precio Bs |
|---|---|---:|
| Aguacate | 8de23d5c-19b7-4749-a32c-bf95bdb068c8 | 8.00 |
| Bacon | 594f3cf5-554b-4558-88f8-ce1228331f83 | 10.00 |
| Bacon BBQ Burger | 8a37d0a0-a41e-49c7-8223-eca7c233d366 | 48.00 |
| Carne Extra | c30c30b8-70c5-4ee2-bf32-97dcbf3ec2b6 | 12.00 |
| Chicken Crispy | 760c8b51-289c-4a88-ad3f-786330c17d75 | 40.00 |
| Combo Bacon BBQ | 8344069e-c808-4833-90eb-4aa9d364dfe8 | 62.00 |
| Combo Doble Cheese | b0b346f5-af65-478d-abcc-5a07fcff2568 | 58.00 |
| Doble Cheese Burger | 5691a29d-2148-4a9d-a417-de7f2d93980b | 45.00 |
| Doble Queso | 7d299c9a-cbbb-4c4e-8ba1-ada3b441dbce | 5.00 |
| Hamburguesa Clásica | f6c3d9ac-5761-4af8-8b58-e2da7740db7a | 35.00 |
| Teriyaki Burger | c4d64bba-533f-4a65-9e99-57a63d8dd49c | 44.00 |
| The Haus Double | 22e25130-d7e7-4948-b45e-29a79ca3cb08 | 90.00 |
| Tocino Adicional | 74457e77-c7b6-4a70-801e-5a6e4b9f637f | 8.00 |
| Veggie Burger | 423d44ea-d640-44d7-879b-4204da8ef4a6 | 38.00 |

## Evidencia de compra, pedido y detalles

Pedido creado por el checkout real: **`c64e76cc-63b4-4a1b-a456-08c2dfd48610`**.
Fecha almacenada UTC: `2026-11-17T00:07:36.038871+00:00` (la interfaz muestra horario de Bolivia).
Estado inicial: `pendiente`. Cliente: QA A; coincidencia con la sesión Auth comprobada, identificador privado omitido del informe.

| ID del detalle | Producto | Cantidad inicial | Precio aplicado Bs | Importe Bs |
|---|---|---:|---:|---:|
| 0280a422-0092-4d42-8e68-534bc531cbca | Doble Cheese Burger | 2 | 45.00 | 90.00 |
| 1822715c-6767-4c8d-bc63-0721259dbaa0 | Hamburguesa Clásica | 1 | 35.00 | 35.00 |

Subtotal guardado en `pedido.total`: **Bs 125.00**. Envío separado: **Bs 15.00**. Importe mostrado: **Bs 140.00**. Cada detalle contiene el UUID de ese mismo pedido y la FK del producto real. Después se cambió la cantidad de Doble Cheese Burger a 3: el subtotal fue Bs 170 y el importe con envío Bs 185, manteniendo ambos productos.

El navegador alteró el precio visible a Bs 0,01: Supabase conservó el precio autorizado del catálogo. Se pulsó confirmar dos veces y se perdió intencionalmente la respuesta después del commit; el reintento devolvió el mismo UUID y una sola nueva fila de pedido.

La prueba no se limitó a una transacción revertida: el pedido se consultó tras recarga, logout, cierre de contexto del navegador y nuevo login sin almacenamiento previo. También apareció en el historial paginado y en la vista del personal. B no pudo leerlo, modificarlo ni cancelarlo. Personal avanzó pendiente → preparación → en camino → entregado. Se probó aparte cancelación del dueño en pendiente y del personal en preparación.

- [Fila y detalles sanitizados antes de limpiar](.docs/supabase-integration/EVIDENCIA_PEDIDO.json).
- [Captura real de historial/detalle con datos privados enmascarados](.docs/supabase-integration/imagenes/qa-pedido.png).
- [Resultado automático de navegador/API](.docs/supabase-integration/VERIFICACION_REMOTA.md).

El pedido y las cuentas citadas eran ficticios y **ya se eliminaron** tras comprobar persistencia. No se presentan como compras reales que sigan disponibles en el panel.

## Cliente y personal vinculados a Auth

El diseño existente crea `cliente.id_cliente` al realizar la primera compra, no al abrir el formulario de registro. Es la misma identidad UUID de auth.users. A y B compraron y se obtuvieron dos clientes; los reintentos no crearon clientes duplicados. La cuenta de personal de QA no necesitaba comprar para tener su fila en personal. Su PK es `usuario_id`, FK de auth.users.

Una cuenta normal no pudo enumerar personal, autoinsertarse allí ni obtener privilegios editando metadatos como role=admin. La fixture de personal se autorizó temporalmente desde acceso privado de operador y se limpió al finalizar. No hubo cambios en cuentas administrativas reales.

El registro público desde el formulario sí se ejecutó, pero Auth rechazó el dominio ficticio. La documentación oficial explica que los dominios de ejemplo/prueba se rechazan en ese flujo; eso es compatible con el error observado y no es una FK rota. [Códigos de Auth](https://supabase.com/docs/guides/auth/debugging/error-codes). No se cambió la dirección por la de otra persona ni se desactivó confirmación para eludir el bloqueo. Para verificar registro completo hace falta un buzón propio autorizado. Si se usa SMTP predeterminado, sus destinatarios están limitados a miembros de la organización; no se comprobó ni modificó SMTP privado en esta revisión. [SMTP de Supabase](https://supabase.com/docs/guides/auth/auth-smtp).

## Esquema, claves y relaciones consultadas

Cadena comprobada: auth.users → cliente → pedido → detalle_pedido → producto. Personal se relaciona separadamente con auth.users. Se consultaron columnas, restricciones y validación de constraints en el catálogo PostgreSQL.

| Tabla | Tipo | Definición real |
|---|---|---|
| cliente | FK | FOREIGN KEY (id_cliente) REFERENCES auth.users(id) ON DELETE RESTRICT |
| cliente | PK | PRIMARY KEY (id_cliente) |
| detalle_pedido | FK | FOREIGN KEY (pedido_id) REFERENCES pedido(id_pedido) ON DELETE RESTRICT |
| detalle_pedido | UNIQUE | UNIQUE (pedido_id, producto_id) |
| detalle_pedido | PK | PRIMARY KEY (id_detalle) |
| detalle_pedido | FK | FOREIGN KEY (producto_id) REFERENCES producto(id_producto) ON DELETE RESTRICT |
| pedido | FK | FOREIGN KEY (cliente_id) REFERENCES cliente(id_cliente) ON DELETE RESTRICT |
| pedido | UNIQUE | UNIQUE (cliente_id, request_id) |
| pedido | PK | PRIMARY KEY (id_pedido) |
| personal | PK | PRIMARY KEY (usuario_id) |
| personal | FK | FOREIGN KEY (usuario_id) REFERENCES auth.users(id) ON DELETE RESTRICT |
| producto | UNIQUE | UNIQUE (nombre) |
| producto | PK | PRIMARY KEY (id_producto) |

Las relaciones y PK/UNIQUE anteriores se obtuvieron de `pg_constraint`; no se dedujeron solo del código. Las columnas, nulabilidad, defaults, CHECK y permisos completos están en la evidencia JSON.

| Consulta de integridad | Antes | Durante | Después |
|---|---:|---:|---:|
| clientes_sin_auth | 0 | 0 | 0 |
| detalles_sin_pedido | 0 | 0 | 0 |
| detalles_sin_producto | 0 | 0 | 0 |
| pedidos_sin_cliente | 0 | 0 | 0 |
| personal_sin_auth | 0 | 0 | 0 |
| totales_inconsistentes | 0 | 0 | 0 |

## SQL de verificación realmente ejecutado

El archivo [verificar-cinco-tablas.sql](.docs/supabase-integration/verificar-cinco-tablas.sql) contiene la consulta exacta de conteos, productos, information_schema.columns, pg_constraint, pg_policies, privilegios, funciones y LEFT JOIN para huérfanos. Se ejecutó en modo solo lectura antes, durante y después:

```powershell
node node_modules/supabase/dist/supabase.js db query --remote=bioaxsjlbfhsgpwtuoqb --read-only --file .docs/supabase-integration/verificar-cinco-tablas.sql --output-format json
```

Entre las subconsultas efectivamente ejecutadas:

```sql
SELECT count(*) FROM public.pedido;
SELECT count(*) FROM public.detalle_pedido;
SELECT count(*) FROM public.cliente;
SELECT count(*) FROM public.personal;
SELECT count(*) FROM public.producto;
-- Huérfanos: LEFT JOIN de detalle/pedido, detalle/producto,
-- pedido/cliente y cliente o personal/auth.users.
-- Invariante: pedido.total = SUM(cantidad * precio_aplicado).
```

Además se ejecutó [verificar-restricciones-qa.sql](.docs/supabase-integration/verificar-restricciones-qa.sql): nueve intentos reales que debían producir foreign_key_violation, unique_violation o check_violation, dentro de BEGIN/DO/ROLLBACK. Si cualquiera hubiera sido aceptado, la consulta habría fallado. No se dejó ningún producto ni fila de ese ensayo.

- [Resultado SQL inicial](.docs/supabase-integration/CINCO_TABLAS_ANTES.json).
- [Resultados antes/durante/después y aserciones](.docs/supabase-integration/CINCO_TABLAS_EVIDENCIA.json).

## RLS, funciones y permisos

| Tabla | RLS activa |
|---|---|
| cliente | Sí |
| detalle_pedido | Sí |
| pedido | Sí |
| personal | Sí |
| producto | Sí |

| Función | SECURITY DEFINER | Anónimo puede ejecutar | Autenticado puede ejecutar | Configuración |
|---|---|---|---|---|
| cambiar_cantidad | Sí | No | Sí | search_path=pg_catalog |
| cambiar_estado_personal | Sí | No | Sí | search_path=pg_catalog |
| cancelar_pedido | Sí | No | Sí | search_path=pg_catalog |
| crear_pedido | Sí | No | Sí | search_path=pg_catalog |
| es_personal | Sí | No | Sí | search_path=pg_catalog |

El permiso de ejecución no concede por sí mismo rol de personal: la función verifica la tabla privada y el estado del pedido. Los roles de API conservan solo los SELECT permitidos; INSERT/UPDATE/DELETE directos están denegados. Las mutaciones pasan por las RPC, que establecen identidad, precio y total en servidor. Se comprobó aislamiento de perfiles y de detalles relacionados, snapshot intacto en denegaciones y concurrencia cantidad/preparación.

## Pruebas separadas por origen

| Origen | Resultado real |
|---|---|
| SQL directo de solo lectura | Conteos/catálogo/PK/FK/columnas/RLS/permisos/funciones, tres snapshots y cero inconsistencias |
| SQL directo reversible | 9 restricciones negativas aprobadas; sin usar rollback como única prueba de persistencia |
| API pública con usuarios A/B/personal | Aislamiento, precios, cantidades, idempotencia, cancelación, estados y concurrencia aprobados |
| Navegador Edge local | Servidor QA de puerto efímero con los archivos de la aplicación y Supabase real; compra de dos productos, historial, cantidades, fechas, logout/cierre/login, paginación y personal aprobados |
| Registro público del navegador | HTTP 400; no aprobado como registro válido ni confirmación de correo |
| PostgreSQL WASM local | 31 comprobaciones aprobadas; no sustituye la evidencia Cloud |
| Publicación GitHub Pages | No realizada; solo se comprobó artefacto local bajo /Burgerhouse_Caffee/ |

## Errores y correcciones

No se encontraron huérfanos, totales inconsistentes ni un fallo de las cinco tablas en las operaciones ejecutadas. El bloqueo encontrado es el rechazo del correo ficticio durante signup público; sigue pendiente probar un registro completo con buzón propio.

Se mejoró el verificador existente para registrar snapshots antes/durante/después, comprobar dos productos, incluir negativos PK/FK/CHECK reales, distinguir signup público de admin.createUser y ocultar correo/dirección en JSON y capturas. Se añadió este generador de informe. No fue necesario cambiar el esquema, RLS, las credenciales ni el diseño de la página en esta tarea.

## Seguridad, limpieza y repetición

La limpieza usa exclusivamente identidades ficticias marcadas con el projectRef/runId y comprobadas mediante Auth. Conservó productos y restauró los conteos iniciales. No hubo reset, eliminación de tablas, migraciones, desactivación RLS, asignación de personal real, commits ni push. Los reportes omiten correo completo, teléfono, dirección, contraseña y tokens; los UUID de pedido/detalle/producto se conservan porque son evidencia solicitada de fixtures.

```powershell
npm.cmd test
npm.cmd run check:supabase
npm.cmd run test:remote -- --confirm-target bioaxsjlbfhsgpwtuoqb
npm.cmd run report:supabase
```

Las pruebas remotas necesitan sesión CLI autorizada; obtienen claves solo en memoria y stdin. No ejecutar dos simultáneas desde este checkout. La lista de recuperación, sin contraseñas ni tokens, está ignorada en .npm-cache/supabase-verification/fixtures.json.

## Pendientes y publicación

1. Probar registro y confirmación mediante un buzón propio autorizado; no compartir contraseña ni enlaces/tokens por chat. No se declara completado ese flujo.
2. Asignar personal real solo después de autorización expresa; la fixture temporal no queda disponible para uso normal.
3. Para Pages, seguir [GITHUB_PAGES.md](.docs/supabase-integration/GITHUB_PAGES.md): compilar el bundle con URL/publishable del mismo proyecto y publicar solo dist. Verificar origin: el checkout conserva un destino distinto del repositorio solicitado. No se cambió.
4. Configurar las redirecciones de la URL final cuando se autorice publicar y repetir compra/historial desde esa URL. La conexión a Cloud y los pedidos no dependen de reiniciar el servidor local.

La aplicación conserva los límites ya documentados: no hay cobro real con tarjeta y contacto/fotos no forman parte de estas cinco tablas. Esta revisión demuestra compras, relaciones, historial y permisos; no convierte la prueba de signup rechazada en un registro aprobado.
