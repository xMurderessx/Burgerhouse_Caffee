# Conexión de Burgerhaus & Café — 23 de noviembre de 2026

## Estado y revisión previa

El proyecto usa HTML, CSS y JavaScript sin React. Se conservaron el cliente existente, las cinco tablas, la configuración pública y la interfaz. Había cambios locales anteriores al comenzar esta revisión: no se revirtieron ni se atribuyen a este trabajo.

La CLI autenticada confirmó el destino **burgerhaus-cafe**, referencia `bioaxsjlbfhsgpwtuoqb`. La URL consultada es `https://bioaxsjlbfhsgpwtuoqb.supabase.co`. El SDK y la clave publishable de `.env.local` funcionaron contra ese destino. No se muestran claves ni contraseñas en este informe.

Antes de modificar código se consultaron columnas, tipos, nulabilidad, defaults, PK/FK/UNIQUE/CHECK, RLS y funciones remotas con `.docs/supabase-integration/verificar-cinco-tablas.sql`. Resultado inicial: 14 productos, cero clientes, pedidos, detalles y personal; cero registros huérfanos o totales inconsistentes. RLS activo en las cinco tablas.

Ya funcionaban Auth, catálogo, RPC transaccionales de compra, historial, cancelación lógica y administración con personal. Las carencias identificadas eran la asociación del carrito por nombre y la creación de cliente únicamente al comprar. La configuración de depuración también abría `file://` en lugar del servidor HTTP.

## Cambios de esta revisión

- `app.js`: conserva los UUID de productos y extras en el borrador del carrito; actualiza nombres/precios consultando el catálogo y migra borradores antiguos. El checkout rechaza productos inexistentes.
- `lib/cart-products.js`: vincula borradores con los productos reales y construye líneas por UUID, valida cantidades y agrupa productos. Una modificación del nombre no cambia la identidad del producto.
- `lib/supabase-api.js`: envía UUID y cantidades a `crear_pedido`; no envía un precio autorizado por el navegador. Se conserva el único cliente de `lib/supabase-client.js`.
- `supabase/migrations/20261123000100_cliente_al_registrar.sql`: aprobada expresamente por el propietario y aplicada tras dry-run. Un trigger en `auth.users` crea `cliente.id_cliente`; enlaza cuentas anteriores sin duplicarlas. No copia metadatos de privilegios ni modifica `personal` o RLS.
- `.env.example`: incluye la URL del proyecto y un marcador de clave pública.
- `.vscode/launch.json`: abre `http://127.0.0.1:3000/index.html`; primero se debe ejecutar `npm.cmd start`.
- `scripts/test-cart.mjs`, `scripts/test-local.mjs` y verificadores en `.docs/supabase-integration/`: añaden pruebas de UUID, renombrado y vinculación Auth antes de comprar. La inspección SQL incluye las funciones de estimación y del trigger.
- `SUPABASE_SETUP.md`: enlaza este informe. Las evidencias remotas se regeneran durante QA.

No se editaron HTML, CSS ni imágenes del diseño. Build/start vuelve a generar el bundle público y prepara las fuentes ya existentes. `dist` es un artefacto local: no se publicó.

## Conexión y funciones de las tablas

`npm.cmd start` compila con esbuild el SDK oficial `@supabase/supabase-js` y abre el servidor local. `.env.local` está ignorado por Git; URL y publishable se incorporan intencionalmente al bundle público. Su protección depende de RLS y de las funciones del servidor. Ninguna clave administrativa es necesaria en el frontend.

| Tabla existente | Campos y función |
|---|---|
| `cliente` | Únicamente `id_cliente` UUID, PK y FK a `auth.users.id`. El trigger aprobado lo crea al registrar la identidad; `ON CONFLICT` evita duplicados. Nombre y correo no son columnas de esta tabla. |
| `producto` | `id_producto` UUID PK, `nombre` único y `precio_catalogo` numeric. Lectura pública del catálogo; precios de compra leídos en servidor. |
| `pedido` | UUID PK, FK `cliente_id`, fecha, estado, subtotal `total`, envío, dirección, entrega, pago y `request_id` único por cliente; también código y estimaciones existentes. La RPC obtiene el dueño de `auth.uid()`, fija estado/envío y calcula total. |
| `detalle_pedido` | UUID PK, FK pedido/producto, cantidad 1–100 y precio aplicado. Un producto por pedido mediante UNIQUE. Se inserta en la misma transacción que el pedido. |
| `personal` | `usuario_id` UUID PK/FK Auth. El modelo tiene un solo nivel de personal, definido por pertenencia a la tabla; no contiene una columna de roles. El registro público no inserta personal. |

Se mantienen las RPC `crear_pedido`, `cambiar_cantidad`, `cancelar_pedido`, `cambiar_estado_personal`, `es_personal` y `estimar_pedido`. Los clientes leen sus propios pedidos; personal puede leerlos y ejecutar las transiciones admitidas. Las mutaciones directas de precios, total, dueño y personal están denegadas. Cantidad y estado bloquean el pedido para mantener consistencia. La tienda cancela lógicamente, sin DELETE de pedidos.

`pedido.total` es el subtotal de líneas y `costo_envio` se suma al mostrar el importe final. La opción tarjeta no integra una pasarela de cobro.

## Supabase y VS Code: acceso y credenciales

1. Abre [Supabase](https://supabase.com), pulsa Sign in e inicia sesión en tu cuenta. En el [Dashboard del proyecto](https://supabase.com/dashboard/project/bioaxsjlbfhsgpwtuoqb), comprueba la referencia `bioaxsjlbfhsgpwtuoqb`.
2. Abre **Connect** y copia Project URL y la clave **publishable**. Para revisar las claves disponibles, entra en **Settings → API Keys**. La referencia del proyecto no es una clave. [Documentación oficial de claves](https://supabase.com/docs/guides/getting-started/api-keys).
3. Si necesitas renovar la configuración, edita localmente `.env.local`:

```dotenv
SUPABASE_URL=https://bioaxsjlbfhsgpwtuoqb.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_REEMPLAZAR_LOCALMENTE
```

La configuración existente ya pasó la comprobación; no hace falta sustituirla por el ejemplo. Nunca pegues `sb_secret_`, `service_role`, una contraseña PostgreSQL o un token CLI en este archivo del frontend. Después de cambiar la configuración, vuelve a compilar o reinicia `npm.cmd start`.

4. En VS Code usa **Ctrl+Shift+X**, busca **Supabase** y comprueba el ID `Supabase.vscode-supabase-extension` y el editor Supabase. Esta extensión ya está instalada, versión 0.0.13. Solo si aparece la solicitud y corresponde a ese editor, acepta **Trust Publisher**. No fue necesaria otra instalación.
5. La [ficha oficial de la extensión](https://marketplace.visualstudio.com/items?itemName=Supabase.vscode-supabase-extension) indica que requiere Supabase ejecutándose localmente: inspecciona tablas, funciones, migraciones y buckets; la integración de Copilot requiere su suscripción. No se presenta como un explorador directo de Cloud. Para este proyecto se usa la CLI ya instalada y autenticada, que sí consultó el remoto; no hace falta Docker para ejecutar la web contra Cloud.

Desde la terminal integrada puedes usar:

```powershell
npm.cmd run check:supabase
npm.cmd run supabase -- migration list --remote
npm.cmd run supabase -- db query --remote=bioaxsjlbfhsgpwtuoqb --read-only --file .docs/supabase-integration/verificar-cinco-tablas.sql --output-format json
npm.cmd start
```

Si la sesión CLI expira, ejecuta `npm.cmd run supabase -- login` y completa el inicio de sesión que indique. Para verificar proyectos usa `npm.cmd run supabase -- projects list`. El checkout ya está vinculado: no necesitas inicializarlo ni volver a aplicar las migraciones. No uses reset sobre la base existente. [CLI oficial](https://supabase.com/docs/reference/cli/introduction).

## Pruebas y pendientes

Resultados ejecutados el 23 de noviembre de 2026:

| Comprobación | Resultado observado |
|---|---|
| Conexión y clave pública | `npm.cmd run check:supabase` aprobado: servicio Auth y catálogo accesibles; un visitante no obtuvo pedidos. |
| SQL local | 34 comprobaciones PostgreSQL WASM aprobadas, incluidas vinculación de cuentas anteriores, nueva identidad Auth y ausencia de concesión de personal. |
| JavaScript | Sintaxis de 10 archivos, bundle en memoria y rechazo de clave privada aprobados; pruebas del carrito por UUID y cuatro cálculos de tiempo aprobados. |
| Migración | Dry-run mostró únicamente `20261123000100`; aplicación aprobada completada e historial local/remoto coincidente. |
| Cloud/API/Edge | **88 comprobaciones aprobadas, cero fallidas**. Ejecución `ea9a9b3b-3f43-4a89-978d-0c480bc549fb`. |
| Páginas | **27 revisiones aprobadas, cero fallidas**: nueve rutas a 1440, 768 y 390 píxeles, sin errores JavaScript, desbordamiento ni imágenes rotas en el entorno QA. |
| Registro público | Se intentó desde el formulario: HTTP 400 por correo ficticio no válido. **No aprobado como registro completo**; recepción/confirmación de correo real pendiente. |

Las 88 comprobaciones incluyen login real A/B/personal, `cliente` creado antes de comprar, catálogo real, compra atómica con dos productos, precios alterados ignorados, idempotencia, cantidades, cancelación, historial paginado, recarga y logout/cierre/nuevo login, aislamiento A/B con snapshots intactos, bloqueo de autoasignación, transiciones de personal, concurrencia y recuperación con token QA válido. La recuperación no prueba el envío de correo. Las cuentas QA se crearon por administración privada y las operaciones de la web se ejecutaron con publishable/sesiones públicas reales.

Hubo una primera ejecución con 80 comprobaciones aprobadas y un timeout al abrir el segundo checkout: el clic ocurría antes de recibir el catálogo. Se corrigió deshabilitando Añadir hasta validar el producto y se repitió la prueba completa, con el resultado final de 88/0 indicado arriba. Ambas ejecuciones limpiaron sus propios fixtures.

La limpieza de QA eliminó únicamente identidades y compras ficticias marcadas por ejecución; no cambia la cancelación lógica del producto ni permite DELETE desde la aplicación. Se conservaron los 14 productos y se restauraron los conteos previos a QA: un cliente, cero pedidos/detalles/personal. Ese cliente procede de vincular una identidad Auth anterior mediante la migración aprobada; antes de la migración había cero clientes. Durante la segunda ejecución se comprobaron cuatro clientes, 23 pedidos, 24 detalles y un personal temporal, sin inconsistencias. La aplicación quedó servida localmente en `http://127.0.0.1:3000`. Para volver a abrirla en otra sesión ejecuta `npm.cmd start`.

Evidencias: [resultado remoto](.docs/supabase-integration/VERIFICACION_REMOTA.md), [esquema y snapshots antes/durante/después](.docs/supabase-integration/CINCO_TABLAS_EVIDENCIA.json), [pedido QA sanitizado](.docs/supabase-integration/EVIDENCIA_PEDIDO.json), [revisiones de páginas](.docs/supabase-integration/PRUEBAS_PAGINAS.json). Los pedidos QA citados ya se limpiaron después de verificar persistencia. Las cifras de los informes del 16/17 de noviembre son históricas y no sustituyen estas comprobaciones.

Para cerrar la validación del registro público hace falta usar tu propio buzón: registra una dirección que controles, abre el correo de confirmación y luego inicia sesión. No compartas contraseñas ni enlaces de recuperación. Si el envío falla, revisa Auth/SMTP y las URL de redirección del proyecto; no desactives confirmación para simular el resultado.

No hay una cuenta real de personal asignada. Para habilitar una, debe autorizarla un operador desde acceso privado después de identificar su UUID Auth; el navegador no concede ese permiso. Las cuentas de personal QA son temporales.
