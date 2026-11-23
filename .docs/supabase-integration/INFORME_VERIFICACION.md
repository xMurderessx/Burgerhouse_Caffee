# Verificación y mejoras sobre la integración existente

Fecha: 16 de noviembre de 2026. Proyecto conservado: `bioaxsjlbfhsgpwtuoqb`, burgerhaus-cafe. Aplicación local: http://127.0.0.1:3000.

## Resultado

**57 comprobaciones reales de Cloud/Edge aprobadas, 0 fallidas en la ejecución final.** Además pasaron 31 comprobaciones SQL locales, la sintaxis de 9 archivos, rechazo local de clave privada, bundle en memoria, build real y empaquetado local. No se reejecutaron migraciones ni semillas, ni se crearon tablas/proyectos. No se cambiaron credenciales, RLS ni cuentas administrativas reales. No hubo commits, push ni publicación.

## Qué ya funcionaba

- Sesión CLI, referencia vinculada, URL y publishable del proyecto correcto.
- Ambas migraciones aplicadas, cinco tablas con RLS y 14 productos/extras.
- Login real, creación transaccional de pedidos/detalles, precios de catálogo calculados en servidor, idempotencia por usuario/request_id.
- Lectura por dueño y por personal autorizado, modificación de cantidades pendientes, cancelación y transiciones de personal.
- Servidor local y bundle; protección de archivos privados por HTTP.

## Hallazgos y cambios justificados

| Hallazgo | Cambio / decisión |
| --- | --- |
| Historial solo de 50 recientes sin navegación | Nueva consulta paginada con orden estable por fecha/UUID, 20 filas por página, anterior/siguiente y actualizar. |
| Faltaban fechas e importes en el listado | Listado con UUID, fecha/hora Bolivia, estado, unidades e importe con envío; fecha también en detalle. |
| Gestión de personal poco identificada | Se conserva la misma pantalla protegida por RLS/RPC; encabezado Administración de pedidos y explicación visible del rol. No se concede ningún permiso nuevo. |
| Pruebas dependían de paquetes en caché local | PGlite y Playwright Core añadidos como devDependencies con lockfile; comandos npm repetibles. Edge existente, sin descargar otro navegador. |
| Verificador no fijaba expresamente destino/procedencia de fixtures | Comando exige referencia exacta, contrasta URL y vinculación, marca cuentas con runId privado y valida procedencia antes de limpiar. Clave administrativa solo en memoria/stdin. |
| No había prueba completa de reintento de red ni de logout/cierre | Ampliada la prueba real: doble clic, respuesta perdida después del commit, reintento, nuevo login en contexto limpio y paginación. |
| Bundle ignorado no estaría en un checkout para Pages | Nuevo build local de artefacto público; plantilla de workflow inactiva y guía para compilar en CI. |
| Origin local no coincide con repositorio indicado | Verificado `VaditKiller/Burgerhouse-Caf-.git`; destino solicitado `xMurderessx/Burgerhouse_Caffee`. No se cambia ni se publica. |

`app.js`, cliente Auth, migraciones y catálogo se conservaron durante esta revisión: se ejercieron sus flujos existentes. Los cambios de aplicación se limitaron a `lib/supabase-api.js` y `Rastreo de pedido/rastreo.js`/`.css`. Cambiaron también `package.json`, lockfile, `.gitignore`, verificadores y documentación; se añadieron `scripts/test-local.mjs`, `scripts/test-remote.mjs` y `scripts/build-pages.mjs`.

## Pruebas realmente ejecutadas

```powershell
npm.cmd run supabase -- projects list
npm.cmd run supabase -- migration list --remote
npm.cmd run check:supabase
npm.cmd test
npm.cmd run build:pages
npm.cmd run test:remote -- --confirm-target bioaxsjlbfhsgpwtuoqb
npm.cmd start
git diff --check
```

También se consultaron metadatos de pg_class/pg_policies: RLS activo en las cinco tablas y seis políticas de SELECT. Las escrituras se mantienen restringidas a RPC; no se probaron permisos usando service_role como cliente. La clave administrativa solo creó/limpió fixtures y asignó personal al usuario ficticio de esta ejecución.

Se probaron cliente A, cliente B con pedido propio, personal autorizado y visitante. Se rechazaron lectura/modificación/cancelación ajenas, escritura arbitraria del dueño/total/precio, autoasignación y cambios indebidos de estado. Los metadatos públicos de usuario `role: admin` no concedieron acceso de personal. Se comprobó carrera concurrente entre cambio de cantidad e inicio de preparación.

El navegador alteró el precio a Bs 0,01 y cambió la cantidad del carrito antes de confirmar: el servidor guardó el precio real. Se pulsó confirmar dos veces y se perdió intencionadamente la respuesta después de que Supabase procesara la RPC; el reintento devolvió el mismo pedido sin duplicar filas. No se modificó el precio del catálogo para ejecutar la prueba.

La persistencia se comprobó tras recarga y, además, después de cerrar sesión, cerrar el contexto completo del navegador y volver a ingresar en un contexto sin almacenamiento previo. Se crearon suficientes fixtures para visitar dos páginas del historial, sin usar localStorage como fuente de compras.

El servidor local devolvió 200 para raíz, seguimiento y bundle; 404 para `.env.local` y `.git/config`. Un escaneo de 51 archivos de texto versionables no detectó claves `sb_secret_` reales ni JWT de service_role. El artefacto público fue escaneado durante la compilación.

## Evidencia de pedido y permisos

Ejecución: `a6a7d9c1-f673-4e1f-8904-2f416a7be88c`.

- Pedido creado desde checkout: `2a7e592e-9727-4190-b98f-41d356fc6f40`.
- Detalle: 2 unidades de producto `5691a29d-2148-4a9d-a417-de7f2d93980b`, precio aplicado Bs 45; productos Bs 90 + envío Bs 15 = **Bs 105**.
- El cliente guardado coincidió con A. Captura de la fila y su detalle, antes de limpieza: [EVIDENCIA_PEDIDO.json](EVIDENCIA_PEDIDO.json).
- El mismo UUID apareció en el historial con fecha; luego se guardaron 3 unidades y se verificó persistencia. [Captura del historial y detalle](imagenes/qa-pedido.png).
- B no pudo abrir ese UUID, leer líneas ni modificar/cancelar. Personal pudo leerlo y avanzar hasta entregado; el cliente ya no pudo cancelarlo.
- El artefacto `dist` servido localmente bajo `/Burgerhouse_Caffee/` consultó ese mismo pedido remoto después de login. No se publicó en GitHub.
- Resultado completo: [VERIFICACION_REMOTA.md](VERIFICACION_REMOTA.md).

Al finalizar, se eliminaron **solo fixtures identificadas por esta ejecución**. Se verificó por lectura que quedaron cero identidades/pedidos QA de ese run y 14 productos. El snapshot del catálogo permaneció idéntico. La evidencia de arriba corresponde a registros ficticios ya eliminados; no se presentan como compras reales permanentes.

## Procedimiento para cambios futuros

Después de editar funciones importantes: `npm.cmd test` (sin Cloud), `npm.cmd run build:supabase`, `npm.cmd run check:supabase` (solo lectura). Para pruebas completas, ejecutar expresamente `npm.cmd run test:remote -- --confirm-target bioaxsjlbfhsgpwtuoqb`; requiere sesión CLI autorizada y crea/limpia cuentas/pedidos QA. Si no puede obtener credenciales privadas, se detiene; nunca pedir ni pegar claves por chat. Requiere Edge en Windows o `TEST_BROWSER_EXECUTABLE` con la ruta de un navegador compatible instalado.

El verificador detecta fixtures previas y valida proyecto/runId antes de recuperarlas; si falla la limpieza, conserva la lista ignorada en `.npm-cache/supabase-verification/fixtures.json` y marca error. No ejecutar dos pruebas remotas simultáneas desde el mismo checkout. Nunca usar reset para limpiar una prueba.

## Pendientes y acciones manuales

1. Confirmar registro/recepción/clic de un correo real con un buzón propio. Las fixtures se confirmaron por administración de prueba; no demuestran entrega de correo. No se desactivó confirmación.
2. Elegir cuentas reales de personal y autorizar su asignación. No se asignó ninguna en esta revisión; el procedimiento privado existente está en SUPABASE_SETUP.md.
3. Revisar el origin y los ajustes privados de Pages del repositorio correcto. Seguir [GITHUB_PAGES.md](GITHUB_PAGES.md) únicamente cuando se autorice publicar. Falta validar la URL real publicada y configurar sus redirecciones conservando localhost.
4. Después de una publicación autorizada, probar los flujos desde GitHub Pages real. La prueba de subruta local no sustituye esta verificación.

Persisten los límites del modelo anterior: no hay cobro real con tarjeta; contacto/fotos y quitar ingredientes no forman parte de las tablas de pedidos; nombre/teléfono del checkout no se guardan como atributos del pedido. No se ampliaron entidades fuera del alcance de esta revisión.
