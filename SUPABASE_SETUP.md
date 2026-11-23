# Supabase Cloud con aplicación local

> Revisión de errores de acceso: [Informe Auth del 23 de noviembre](INFORME_AUTH_20261123.md). Incluye los HTTP 429 reales, pruebas de login y la captura todavía pendiente del fallo específico de Chrome.

> Revisión actual: [23 de noviembre de 2026](REVISION_SUPABASE_20261123.md). Se verificó nuevamente Cloud, se corrigió el carrito por UUID y se aplicó con aprobación la vinculación de cliente al registrar Auth. Las secciones siguientes conservan el historial del trabajo anterior.

Fecha de revisión: 16 de noviembre de 2026.

## Inicio

```powershell
npm.cmd start
```

La aplicación funciona en **http://127.0.0.1:3000**, conectada a la base de datos remota. `prestart` compila el cliente con `.env.local`. El servidor solo escucha en loopback, no publica el sitio y no sirve entornos, Git, SQL, código interno ni dependencias. Para volver a instalar dependencias: `npm.cmd ci --cache .npm-cache`.

- Proyecto: `burgerhaus-cafe`, referencia `bioaxsjlbfhsgpwtuoqb`.
- Organización: `burgerhaus-cafe`, `mfffddlbsuravidkprnd`.
- Región: `sa-east-1` (São Paulo), plan predeterminado Free. No se activaron servicios de pago.
- Panel: https://supabase.com/dashboard/project/bioaxsjlbfhsgpwtuoqb
- [Análisis y correspondencia con el PDF](.docs/supabase-integration/ANALISIS.md).
- [Checklist y pendientes](.docs/supabase-integration/CHECKLIST.md).
- [Resultado de las pruebas reales](.docs/supabase-integration/VERIFICACION_REMOTA.md).

## Entorno e instalación

Windows x64 10.0.26300, Node.js 24.19.0, npm 11.17.0. Sitio HTML/CSS/JavaScript sin framework. Se reutilizó Supabase CLI 3.1.0 como dependencia de desarrollo, SDK 2.119.0 y esbuild 0.28.2. La CLI anuncia 3.2.0; no se actualizó una instalación funcional durante la integración.

Se usa `npm.cmd run supabase -- ...`, que ejecuta el lanzador oficial Node. El shim de `npx` falla por `&` en la ruta y PowerShell bloquea `npm.ps1`. No se cambió la política de ejecución del equipo.

## Configuración y credenciales

`.env.local` está configurado e ignorado por Git. `.env.example` conserva marcadores:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
```

Solo URL y clave publishable se incorporan al bundle público `assets/generated/supabase-client.js`, también ignorado por Git. No usar tokens personales, `service_role`, `sb_secret_` ni contraseñas en el frontend. La contraseña de la base se generó y guardó cifrada con Windows DPAPI en `C:\Users\VaditSabrina\.supabase\burgerhaus-cafe-db-password.clixml`, fuera del repositorio. Solo la misma cuenta de Windows puede descifrar ese archivo. El token de la CLI se conserva en su almacenamiento de usuario.

Las claves administrativas se utilizaron únicamente en memoria y entrada oculta para crear/limpiar identidades ficticias de prueba; las verificaciones de RLS y los flujos se ejecutaron con publishable y sesiones reales de usuario.

## Remoto y migraciones

La cuenta inicialmente no tenía organizaciones ni proyectos. Se creó la organización y el proyecto mediante CLI, se verificó `ACTIVE_HEALTHY`, se enlazó y se comprobó que el esquema público estaba vacío antes de aplicar SQL. No se crearon duplicados.

Se ejecutaron y verificaron:

```powershell
npm.cmd run supabase -- projects list
npm.cmd run supabase -- link --project-ref bioaxsjlbfhsgpwtuoqb --yes
npm.cmd run supabase -- db push --dry-run --remote --skip-vault
npm.cmd run supabase -- db push --remote --skip-vault --include-seed --yes
npm.cmd run supabase -- migration list --remote
npm.cmd run build:supabase
npm.cmd run check:supabase
```

Las versiones `20261116230000` y `20261116230100` coinciden en local y remoto. Hay cinco tablas con RLS: cliente, producto, pedido, detalle_pedido y personal. Las RPC calculan precios/totales en servidor y bloquean el padre al actualizar cantidades o estado. Los roles de API no tienen escritura directa sobre las tablas. No se permite borrar pedidos físicamente.

`supabase/seed.sql` contiene 14 productos/extras del HTML; se cargó explícitamente mediante `--include-seed`. Es repetible por nombre, sin sobrescribir precios ni duplicar registros. Un push ordinario no implica carga automática de semillas. No usar `db reset` para esta integración.

El personal consulta todos los pedidos, avanza pendiente → preparación → en camino → entregado y cancela en pendiente/preparación. Para asignar una cuenta real, registrarla primero y, desde acceso privado de operador de confianza, ejecutar:

```sql
INSERT INTO public.personal(usuario_id)
VALUES ('UUID_REAL_DEL_USUARIO')
ON CONFLICT DO NOTHING;
```

Los clientes no pueden autoasignarse privilegios. Las cuentas de personal de QA son temporales y se eliminan al terminar las pruebas; no se asignó una cuenta real automáticamente.

## Auth local

Se previsualizó y aplicó únicamente esta configuración parcial:

```powershell
npm.cmd run supabase -- config diff --workdir .docs/supabase-integration/cloud-config --remote=bioaxsjlbfhsgpwtuoqb
npm.cmd run supabase -- config push --workdir .docs/supabase-integration/cloud-config --remote=bioaxsjlbfhsgpwtuoqb --yes
```

Site URL: `http://127.0.0.1:3000`. Redirecciones permitidas: su `/index.html` y `http://localhost:3000` con/sin `/index.html`. La comprobación posterior mostró cero cambios declarados pendientes. La confirmación por correo, MFA y los otros valores remotos se conservaron. **No ejecutar config push con todo el config de init**, porque contiene diferencias ajenas a esta tarea.

El registro usa confirmación de correo; login y pedidos requieren una sesión real. El acceso al buzón y la recepción de un correo real no se pueden verificar con identidades ficticias: esa comprobación manual queda pendiente. No se desactivó confirmación para sortear la prueba. No hace falta publicar el sitio para usarlo localmente.

## Archivos

- `supabase/migrations/`, `supabase/seed.sql`: esquema, restricciones, RLS, RPC y catálogo.
- `lib/supabase-client.js`, `lib/supabase-api.js`: cliente, Auth, consultas, reintentos y reconsulta de mutaciones.
- `scripts/build-supabase.mjs`, `scripts/supabase-config.mjs`, `scripts/check-supabase.mjs`, `scripts/serve.mjs`: build, validación y servidor local.
- `app.js`: catálogo, carrito de borrador local, checkout remoto, sesión y UUID real.
- `Usuario/login.js`: registro/login Auth, sin identidad simulada.
- `Rastreo de pedido/rastreo.js` y `.css`: historial, estado real, cantidad, cancelación y controles de personal; presentación de UUID y líneas.
- `Menú/hamburguesas.js`, `Menú/bebidas.js`: navegación del catálogo sin llamadas a funciones globales inexistentes.
- `package.json`: comandos start/prestart; se conservan dependencias existentes y lockfile.
- `.env.example`, `.env.local`, `.gitignore`: entorno y exclusiones; valores reales solo en archivo ignorado.
- `.docs/supabase-integration/`: análisis, checklist, extracción, imágenes, configuración parcial y verificadores.

## Validación y límites

Revisión actual: 57 comprobaciones Cloud/Edge pasaron y 0 fallaron; 31 comprobaciones PostgreSQL WASM locales pasaron. Ver el informe de revisión enlazado abajo. También se aplicó SQL real, se verificaron RLS/semillas/historial y se compiló con configuración real. El resultado definitivo de las pruebas Cloud e interfaz está en `VERIFICACION_REMOTA.md`, incluida su limpieza. El verificador crea identidades ficticias con acceso administrativo privado, pero prueba permisos con claves públicas y sesiones A/B/personal. Incluye carrera concurrente entre cantidad y preparación y snapshots antes/después de denegaciones.

Las herramientas de PDF permanecen en `.npm-cache/pdf-tools`, ignorado por Git. PGlite y Playwright Core ahora son dependencias de desarrollo reproducibles con package-lock.json. Se usó Microsoft Edge instalado, sin descargar otro navegador. El navegador de QA sustituye imágenes externas para no depender de sus reintentos; las peticiones Supabase siguen siendo reales.

```powershell
node .docs/supabase-integration/extraer-pdf.mjs
node .docs/supabase-integration/generar-catalogo.mjs
node .docs/supabase-integration/verificar-sql.mjs
```

`verificar-remoto.mjs` es una herramienta optativa que crea y limpia sus propios datos; recibe una clave administrativa por entrada oculta, nunca por argumentos ni archivos. No se necesita para ejecutar la aplicación.

El total del PDF suma las líneas; el envío se guarda por separado y se suma al importe final. No hay cobro real con tarjeta. Contacto/fotos quedan fuera del PDF y siguen siendo demostrativos. Bebidas/acompañamientos no tienen catálogo fuente y muestran vacío. Quitar ingredientes no está representado en el modelo y se rechaza explícitamente en el detalle. El nombre/teléfono del checkout original no forman parte del modelo persistido; la identidad autorizada es siempre la sesión Auth, y la dirección sí se guarda en el pedido.

No se usó Docker ni se hicieron commits, push o publicación del sitio.

Referencias: [CLI oficial](https://supabase.com/docs/reference/cli/introduction), [plan Free predeterminado de organizaciones](https://supabase.com/kb/troubleshooting/keeping-free-projects-after-pro-upgrade-Kf9Xm2).

## Revisión posterior: historial, regresión y preparación de Pages

[Informe verificable de esta revisión](.docs/supabase-integration/INFORME_VERIFICACION.md). Se conservaron proyecto, tablas, migraciones, catálogo, credenciales y permisos. El historial ahora muestra fecha/hora Bolivia, UUID, unidades, estado e importe; dispone de paginación de 20 pedidos y presentación explícita para personal.

```powershell
npm.cmd test
npm.cmd run check:supabase
npm.cmd run test:remote -- --confirm-target bioaxsjlbfhsgpwtuoqb
npm.cmd run build:pages
```

`test` es local y no modifica Cloud. `test:remote` exige destino explícito, usa la sesión CLI para obtener credenciales solo en memoria y crea/limpia fixtures marcadas por proyecto/runId. No usa ni modifica credenciales de cuentas reales. Ejecutar secuencialmente. El resultado final fue 57 aprobadas y 0 fallidas, incluyendo precios alterados, doble clic, respuesta perdida, logout/cierre/nuevo login y dos páginas de historial.

`build:pages` solo genera dist público, nunca publica. [Guía para Pages](.docs/supabase-integration/GITHUB_PAGES.md) y plantilla de workflow inactiva disponibles. Se verificaron login y consulta del mismo pedido Cloud con el artefacto servido bajo /Burgerhouse_Caffee/; la URL real publicada permanece sin verificar.

Atención antes de publicar: origin local sigue apuntando a https://github.com/VaditKiller/Burgerhouse-Caf-.git; el propietario indicó https://github.com/xMurderessx/Burgerhouse_Caffee. No se cambió origin, ni se hicieron commits/push/despliegues, ni se modificaron redirecciones Cloud para un sitio aún no publicado.
## Auditoría posterior de las cinco tablas

Se generó [REPORTE_PRUEBAS_SUPABASE.md](REPORTE_PRUEBAS_SUPABASE.md) con consultas reales de esquema y conteos antes/durante/después. Ejecución: 6d45a3e0-dd00-4a3f-b6f6-1346f0a8eecc. Pasaron 68 comprobaciones automáticas, 31 SQL locales y 9 casos de restricciones reversibles (incluidos como comprobación conjunta en las 68). Durante QA: 2 clientes, 23 pedidos, 24 detalles, 1 personal y 14 productos. Limpieza: 0/0/0/0 y los mismos 14 productos; cero inconsistencias en los tres snapshots.

El registro público se intentó desde el formulario y recibió HTTP 400 por correo ficticio inválido. No se creó identidad por ese intento y no se declara registro confirmado. Las identidades A/B/personal se crearon por administración privada solo para QA; login, compras, RLS e historial se probaron con sesiones públicas reales. Hace falta un buzón propio autorizado para confirmar el flujo público completo; no se alteró seguridad ni SMTP.

Para volver a generar el informe desde la evidencia guardada: `npm.cmd run report:supabase`. Este comando no consulta ni modifica Cloud. Las capturas y JSON nuevos ocultan correo, dirección e identidad privada. No se modificaron tablas, catálogo, credenciales ni la aplicación durante esta auditoría; se ampliaron verificadores y documentación.

## Revisión funcional del 17 de noviembre de 2026

Ver [REPORTE_FUNCIONAL_BURGERHAUS.md](REPORTE_FUNCIONAL_BURGERHAUS.md): 85 pruebas Cloud, 27 revisiones responsive, 31 SQL locales y cuatro cálculos de tiempo aprobados. Migración aditiva 20261117003000 aplicada y verificada en el historial; conserva UUID y deriva codigo BH único. Personal asigna estimaciones persistentes con fecha/operador; no hay plazos automáticos inventados. Actualización de estado controlada cada 30 s y reloj cada 10 s, sin autoentrega.

Font Awesome Free 6.5.1 se sirve desde assets/fontawesome; build/start prepara las fuentes y build:pages las incluye. Para probar las nueve rutas en tres tamaños: npm.cmd run test:pages (requiere npm.cmd start).

Recuperación de contraseña implementada y probada con token QA válido; redirecciones locales aplicadas sin cambiar confirmación/MFA. Entrega del correo real pendiente. Contacto ya no afirma envíos ficticios y espera canal oficial; bebidas/acompañamientos continúan sin catálogo autorizado. Ver los pendientes del reporte antes de considerar toda la tienda lista para publicar.
