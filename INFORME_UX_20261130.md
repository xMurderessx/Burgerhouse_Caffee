# Burgerhaus & Café: verificación UX final

Fecha: 30 de noviembre de 2026, America/La_Paz.

Página comprobada: https://xmurderessx.github.io/Burgerhouse_Caffee/

## Resultado

| Observación | Resultado |
|---|---|
| Compra completa como invitado | Comprobada en local y en GitHub Pages con Supabase real |
| Productos, cantidades, extras, Sin cebolla, contacto e importes | Guardados y consultados correctamente |
| Confirmación con número real | Visible después de consultar el pedido; usa `pedido.codigo` |
| Doble clic y reintento | Sin pedidos duplicados |
| Datos obligatorios incompletos | Impiden confirmar |
| Error de guardado | Muestra error, conserva el carrito y no confirma |
| Limpieza del carrito | Solo después del guardado y lectura exitosos |
| Carga de menú | Visible mientras se recupera; oculta al estar listo |
| Error o espera agotada del catálogo | Aviso diferente, sin espera indefinida ni controles habilitados |
| Seguridad, RPC y RLS | Conservadas; no se necesitaron cambios en Supabase |
| Diseño | Conservado; el aviso utiliza las variables del tema actual |
| Build y despliegue | Correctos; pruebas realizadas desde la URL pública |

## Cambios acotados

- `app.js`: aviso accesible «Cargando nuestro menú…», `aria-busy`, mensajes de fallo y límite de 20 segundos para recuperar el catálogo. Los metadatos opcionales tienen un límite adicional de 8 segundos. Una respuesta tardía no habilita productos después del error. El botón del modal también permanece deshabilitado mientras carga. El mensaje se oculta antes de consultar la sesión, de modo que esa consulta no prolonga innecesariamente el aviso.
- `styles.css`: tres reglas limitadas al nuevo aviso, utilizando los colores y bordes del tema. No se cambian tarjetas, tipografías, distribución ni estilos existentes.
- `Rastreo de pedido/rastreo.js`: muestra «¡Tu pedido se registró correctamente! Tu número de pedido es: …» con el código recibido de Supabase. Solo se muestra al renderizar un pedido efectivamente consultado. Para pedidos cancelados informa la cancelación.
- `scripts/test-complete-checkout.mjs`: amplía las pruebas existentes con formulario incompleto, fallo de guardado controlado, conservación del carrito, confirmación con código real y vaciado tras éxito.
- `scripts/test-menu-loading.mjs`: prueba carga lenta, colores del tema oscuro, bloqueo de Añadir, éxito, error HTTP, tiempo agotado y respuesta tardía.
- `scripts/test-local.mjs`: incorpora la comprobación de sintaxis del nuevo script.

La lógica de cálculo, el guardado, la idempotencia, las migraciones, las funciones RPC y las políticas RLS no se modificaron. El checkout ya esperaba a guardar y consultar el pedido antes de vaciar el carrito; se verificó ese comportamiento y se conservó.

## Pruebas y distinción de entornos

| Entorno | Resultado |
|---|---|
| `npm test` | 51 comprobaciones SQL locales, carrito/variantes, Auth controlado, sintaxis de 13 archivos, bundle y cuatro pruebas de tiempos aprobados |
| `npm run build:pages` | Correcto: 37 archivos públicos más `.nojekyll` |
| Navegador local y Supabase real | 49 comprobaciones de compra aprobadas, cero fallos |
| Carga del menú en local | 10 comprobaciones aprobadas |
| Navegador en GitHub Pages y Supabase real | 49 comprobaciones de compra aprobadas, cero fallos |
| Carga del menú en GitHub Pages | 10 comprobaciones aprobadas |

**Prueba A:** entrada como visitante sin formulario de acceso, varios productos, personalización, cantidades, eliminación, checkout, nombre/teléfono, doble clic, persistencia real, consulta al recargar, código real y carrito vacío después del éxito.

**Prueba B:** el formulario incompleto no confirma. Se interceptó exclusivamente la solicitud RPC del navegador de prueba para responder HTTP 503: apareció el error esperado, se conservó exactamente el carrito, no hubo navegación de éxito y Supabase no recibió un pedido en ese intento. Al retirar la simulación y reintentar, la compra se guardó realmente. Se mantuvieron las comprobaciones de idempotencia, precios de servidor y aislamiento entre invitados.

**Prueba C:** se retuvo la respuesta del catálogo para observar el aviso y los botones deshabilitados; al liberarla, se habilitaron los 16 productos y desapareció el aviso. Se probaron también HTTP 503 y una respuesta retenida más de 20 segundos. Ambos terminan en mensajes de error y estado no ocupado. Liberar una respuesta después del plazo no activa los botones. Los fallos de red fueron simulados solo en los navegadores de prueba; no se alteró ni desconectó el proyecto Supabase.

No se detectaron excepciones JavaScript en estas comprobaciones. Los HTTP 503 de las pruebas fueron errores esperados e intencionales.

## Pedidos reales de prueba

Desde la página pública se guardaron y verificaron:

- `b340ce4b-8eae-4469-ac5f-ed7d8a80e3dd`: compra completa con contacto, variantes normal/sin cebolla y extras. Subtotal Bs 380, envío Bs 15, total Bs 395. Se comprobó que el aviso mostrara exactamente su `codigo` devuelto por Supabase.
- `7dbf3eba-f550-4e95-a971-17944a9f1347`: comprobación existente de precio de servidor e idempotencia.

Se identificaron como pruebas mediante nombre, dirección y metadatos QA. Después de consultar sus datos y verificar los resultados, se eliminaron exclusivamente esos fixtures y las identidades invitadas creadas para ellos. Los conteos originales se restauraron; no se eliminaron pedidos de clientes.

## Publicación y evidencias

Las mejoras se subieron en `94f4823`. El despliegue https://github.com/xMurderessx/Burgerhouse_Caffee/actions/runs/46540109346 terminó correctamente antes de iniciar las pruebas públicas. Este informe y sus evidencias se guardan en un commit posterior sin cambios funcionales.

- `.docs/supabase-integration/UX_COMPRA_LOCAL_20261130.json`
- `.docs/supabase-integration/UX_COMPRA_PUBLICO_20261130.json`
- `.docs/supabase-integration/UX_CARGA_LOCAL_20261130.json`
- `.docs/supabase-integration/UX_CARGA_PUBLICO_20261130.json`

No se requieren claves, configuración adicional ni pasos manuales para utilizar el flujo comprobado.
