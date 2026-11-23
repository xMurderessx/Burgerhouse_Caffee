# Auditoría funcional de Burgerhaus & Café

**23 de noviembre de 2026 · Supabase `bioaxsjlbfhsgpwtuoqb` · servidor local `http://127.0.0.1:3000`.**

Ejecución remota: `f4352dc4-718f-4431-ab41-7a0d2d6d5e79`. **88 comprobaciones Cloud/API/Edge aprobadas y cero fallidas**, además de **27 revisiones de páginas**, pruebas específicas de catálogo/carrito y **34 comprobaciones PostgreSQL locales**. Las comprobaciones locales no se presentan como pruebas de Supabase Cloud.

La aplicación usa HTML/CSS/JavaScript, sin React. No se modificaron HTML, CSS, imágenes, diseño, cliente de producción, migraciones ni políticas. No se crearon tablas. Se ajustó únicamente el verificador para omitir por defecto las llamadas de signup que podrían consumir cuota, se añadió un verificador de catálogo/carrito y se archivaron evidencias e informe. Build regeneró el bundle y `dist`, sin publicar.

## Evidencias de esta ejecución

- **R:** [resultado remoto](.docs/supabase-integration/auditoria-20261123/VERIFICACION_REMOTA.md).
- **S:** [esquema, RLS, restricciones y snapshots](.docs/supabase-integration/auditoria-20261123/CINCO_TABLAS_EVIDENCIA.json).
- **P:** [pedido QA y detalles sanitizados](.docs/supabase-integration/auditoria-20261123/EVIDENCIA_PEDIDO.json).
- **C:** [catálogo y carrito en navegador](.docs/supabase-integration/auditoria-20261123/AUDITORIA_CATALOGO_20261123.json).
- **V:** [nueve páginas a tres tamaños](.docs/supabase-integration/auditoria-20261123/PRUEBAS_PAGINAS.json).
- **A:** [configuración y rechazos de correo observados](.docs/supabase-integration/auditoria-20261123/AUTH_CONFIG_LOGS.json).
- **M:** [resumen de conteos, limpieza e integridad](.docs/supabase-integration/auditoria-20261123/MANIFEST.json).

## Tabla de resultados

| Funcionalidad examinada | Resultado esperado | Resultado obtenido | Estado | Tabla de Supabase relacionada | Evidencia |
|---|---|---|---|---|---|
| Conexión | Acceder al proyecto correcto con clave pública | Servicio Auth y catálogo responden; visitante no obtiene pedidos | Aprobado | `producto`, `pedido`, Auth | `check:supabase`, R |
| Alta Auth de cuentas QA | Crear identidades de prueba sin correo real | Se crearon A, B y personal mediante administración privada, con marca de ejecución | Aprobado | Auth | R, S |
| Registro público completo | Signup, entrega y confirmación de correo | No se invocó signup en esta auditoría para no consumir cuota; falta buzón autorizado | Pendiente | Auth | R, A |
| Bloqueo por cuota | Identificar un rechazo de correo | Logs reales muestran `/signup` HTTP 429 a las 17:47:56 y 17:52:26 de Bolivia; son anteriores a esta ejecución | Aprobado | Auth | A |
| Vinculación automática | UUID Auth presente una sola vez en cliente, antes de comprar | Las tres identidades tuvieron cliente antes de crear pedidos; reintentos no duplicaron clientes | Aprobado | Auth, `cliente` | R, S |
| Login y credenciales | Acceso válido; rechazo de contraseña incorrecta | Sesiones reales A/B/personal y rechazo de contraseña incorrecta comprobados | Aprobado | Auth | R, S |
| Persistencia y logout | Reabrir/login y recuperar datos propios sin mezclar cuentas | Recarga, logout, cierre del contexto y nuevo login sin almacenamiento previo recuperan el mismo pedido; B no ve el pedido A | Aprobado | Auth, `cliente`, `pedido` | R, S |
| Ausencia de fallo Auth en automatización | Login sin `Failed to fetch` | Login real y flujos de sesión completados en Edge QA | Aprobado | Auth | R |
| Fallo histórico de Chrome | Reproducirlo y confirmar su causa o resolución | Chrome no está instalado en el entorno; faltan petición/estado reales del Chrome del usuario | Pendiente | Auth o endpoint que falle | R, instrucciones manuales |
| Catálogo remoto | Nombres y precios procedentes de producto | SDK devuelve 14 productos/extras; las ocho tarjetas de portada coinciden en nombre y precio | Aprobado | `producto` | C, S |
| Identificadores de productos | UUID reales en carrito y detalles | Carrito conserva `productIds`; detalles contienen FK reales de los productos comprados | Aprobado | `producto`, `detalle_pedido` | C, P |
| Stock/disponibilidad comercial | No vender un producto agotado o desactivado | Solo existen `id_producto`, `nombre`, `precio_catalogo`; no hay stock/activo que permita validar ese requisito | Pendiente | `producto` | C, S |
| Añadir/quitar/cantidades | Añadir, aumentar, reducir y retirar | Carrito aislado validado; también se añadió y retiró un producto con extra en la compra QA | Aprobado | `producto`; borrador local | C, R |
| Totales y precios | Calcular desde catálogo del servidor | Precio manipulado ignorado; subtotal/importe exactos y cambio de cantidad recalculado por RPC | Aprobado | `producto`, `pedido`, `detalle_pedido` | R, P |
| Compra atómica | Pedido asociado al dueño y todos sus detalles | Checkout guardó un pedido con dos productos y dos detalles; constraints, fallos y consistencia comprobados | Aprobado | `cliente`, `pedido`, `detalle_pedido` | R, S, P |
| Compras sin duplicados | Un pedido ante doble clic y respuesta perdida | Doble clic, reintento y respuesta perdida devolvieron el mismo UUID, con una sola nueva fila | Aprobado | `pedido`, `detalle_pedido` | R, S |
| Historial y rastreo | Mostrar solo pedidos autorizados, código y paginación | Consulta por UUID/código, dos páginas de historial y persistencia comprobadas | Aprobado | `pedido`, `detalle_pedido` | R, S |
| Estados y estimaciones | Cambios autorizados y persistentes | Personal actualiza estados y tiempos; consulta periódica refleja cambios; entregado/cancelado detienen contador | Aprobado | `personal`, `pedido` | R, S |
| Cantidades y cancelación | Editar solo pendiente; cancelar lógicamente | RPC valida dueño/estado; preparación bloquea cambios del cliente; DELETE directo denegado | Aprobado | `pedido`, `detalle_pedido` | R, S |
| RLS | Activo en las cinco tablas | `cliente`, `producto`, `pedido`, `detalle_pedido`, `personal` con RLS activo | Aprobado | Las cinco | S |
| Aislamiento A/B | B no lee ni modifica A | Lecturas vacías y RPC denegadas; snapshots permanecen intactos; tampoco lee detalles ajenos | Aprobado | `cliente`, `pedido`, `detalle_pedido` | R, S |
| Privilegios de personal | Registro/metadatos públicos no conceden personal | Autoinserción rechazada; `role=admin` en metadatos no concede permiso; fixture privada sí administra | Aprobado | Auth, `personal` | R, S |
| Recuperación de contraseña | Token válido permite cambiar clave | Token QA real, cambio de clave y nuevo login correctos; no se envió correo | Aprobado | Auth | R |
| Entrega de correo de recuperación | Recibir el enlace por correo | No probado para evitar envíos; depende del canal SMTP/buzón | Pendiente | Auth | R, A |
| Páginas en navegador automatizado | Sin errores JS, desbordamiento o recursos locales rotos | 27/27 revisiones a 1440, 768 y 390 píxeles, en Edge | Aprobado | Lecturas de `producto`; resto visual | V |
| Publicación real | Auth y compra desde dominio final | Solo se probó artefacto local y subruta; no se publicó ni probó un dominio final | Pendiente | Auth, tablas de compra | R |

«Aprobado» se limita al entorno y a la prueba indicada. No convierte una prueba administrativa en registro público ni una prueba de Edge en comprobación del Chrome personal del usuario.

## Compra demostrada e integridad

Pedido QA `2e3b2600-dcdf-4830-9fca-e9d8dcc550aa`: dos Doble Cheese Burger a Bs 45 y una Hamburguesa Clásica a Bs 35. `pedido.total = 125`, `costo_envio = 15`, importe presentado **Bs 140**. El subtotal fue calculado en servidor; el navegador intentó mostrar Bs 0,01 y no alteró el precio autorizado. Cada detalle contiene el UUID del pedido y del producto. El pedido persistió entre sesiones antes de limpiar QA.

| Tabla | Antes | Durante QA | Después de limpiar QA |
|---|---:|---:|---:|
| `cliente` | 1 | 4 | 1 |
| `producto` | 14 | 14 | 14 |
| `pedido` | 0 | 23 | 0 |
| `detalle_pedido` | 0 | 24 | 0 |
| `personal` | 0 | 1 | 0 |

Catálogo completo idéntico antes/después; conteos restaurados. Cero huérfanos y cero totales inconsistentes antes/durante/después. La limpieza comprueba proyecto, UUID y marca privada de ejecución antes de eliminar exclusivamente fixtures. No borra pedidos reales ni modifica la cancelación lógica de la aplicación. Los UUID QA ya no estarán en Table Editor porque se limpiaron tras comprobar persistencia; la evidencia archivada documenta su existencia y relaciones.

## Incidencias y límites antes de publicar

La primera verificación visual falló con `ERR_CONNECTION_REFUSED` porque el servidor local estaba apagado. Se inició con `npm.cmd start` y se repitió: 27/27 aprobadas. Esto fue una condición del entorno, no una modificación de la web.

La confirmación de correo sigue activada. La copia CLI confirma `enable_confirmations=true` e intervalo mínimo de correo de un minuto; no expone el SMTP ni la cuota global efectiva. Los HTTP 429 históricos no prueban que la cuota siga agotada en este instante: no se hizo un nuevo envío para comprobarlo.

Además de los pendientes de la tabla, la revisión de código detecta límites funcionales que no deben anunciarse como disponibles: bebidas/acompañamientos carecen de un catálogo clasificado utilizable por las rutas actuales; quitar ingredientes se rechaza explícitamente en el detalle; el formulario de contacto no envía mensajes ni fotos porque falta configurar el canal; seleccionar tarjeta solo guarda el método, no ejecuta un cobro con pasarela. Son funcionalidades **pendientes**, no aprobadas por los tests de renderizado. No se modificaron para ampliar el alcance de esta auditoría.

Las imágenes externas se sustituyen/evitan durante QA para que la red externa no determine el resultado. La comprobación visual verifica recursos locales y comportamiento básico; las fuentes externas, aspecto subjetivo y red del Chrome del usuario requieren revisión manual.

## Comprobación manual desde Google Chrome

1. Ejecuta `npm.cmd start` si el servidor no está activo. Abre `http://127.0.0.1:3000/Usuario/login.html` y pulsa Ctrl+Shift+R. F12 → Network → Preserve log. Inicia sesión una sola vez con una cuenta propia ya confirmada. Espera POST `/auth/v1/token` 200 y GET `/auth/v1/user` 200; no copies sus respuestas, que contienen identidad/sesión.
2. Actualiza la portada: debe conservar el acceso y permitir abrir el historial del mismo usuario. Cierra sesión: debe volver el botón de login. No borres todo el almacenamiento del navegador para hacer esta prueba.
3. Para comparar cuentas, usa A en un perfil de Chrome y B en **Invitado o un perfil independiente**. Dos pestañas del mismo perfil comparten almacenamiento y no son sesiones aisladas. No es necesario que dos usuarios permanezcan conectados simultáneamente en un mismo perfil.
4. Abre catálogo, añade un producto, aumenta/reduce cantidad y retíralo. En Network observa GET `/rest/v1/producto`. Los precios deben coincidir con Table Editor. La aplicación no puede demostrar stock si el modelo no lo representa.
5. **Solo si autorizas registrar un pedido manual de prueba visible para el negocio**, confirma una compra propia con retiro/efectivo, anota código/UUID y comprueba historial y rastreo. Actualiza, cierra sesión y vuelve a entrar: el pedido debe permanecer. No debe exigirse ni ejecutarse un cobro real para esta comprobación. No elimines ese pedido físicamente; usa la cancelación permitida si corresponde.
6. En el perfil B pega el enlace de rastreo del pedido A: debe indicar que no está disponible para esa cuenta y no permitir modificarlo. La sesión A debe seguir viendo el pedido. Para personal, usa solo una cuenta previamente autorizada; ninguna cuenta normal debería mostrar administración.
7. Si aparece `Failed to fetch`, conserva **método, endpoint, estado o `net::ERR_...`, hora de Bolivia y mensaje visible**. No compartas Authorization, payloads, contraseña, tokens ni respuestas con sesión. Con esos datos se puede correlacionar Chrome y Auth; no se presupone CORS o DNS sin evidencia.

## Comprobación manual en Dashboard

Abre el [proyecto en Supabase](https://supabase.com/dashboard/project/bioaxsjlbfhsgpwtuoqb).

- **Authentication → Users:** busca exclusivamente tu usuario autorizado. Comprueba estado de confirmación y UUID. **Table Editor → cliente:** filtra `id_cliente` por ese UUID; debe haber una fila. No edites UUID ni contraseñas.
- **Table Editor → producto:** compara `id_producto`, nombre y precio con el catálogo. Los 14 registros incluyen extras; no todos son tarjetas principales. No interpretes la existencia del producto como stock disponible.
- Si creaste el pedido manual autorizado, filtra **pedido** por su UUID. Comprueba `cliente_id`, estado, `total` y `costo_envio`; filtra **detalle_pedido** por `pedido_id` y compara cantidad/precio/`producto_id`. Suma `cantidad × precio_aplicado`: debe coincidir con `pedido.total`; agrega envío para el importe final.
- **Logs → Auth:** filtra la hora y el endpoint. HTTP 429 con `over_email_send_rate_limit` indica cuota de correo; 400 `invalid_credentials` indica credenciales; 400 `email_not_confirmed` indica confirmación pendiente. Un `(failed)` de Chrome puede no tener una petición correspondiente en el servidor.
- **Authentication → Email/SMTP Settings:** comprueba el canal de envío y sus cuotas. La confirmación no se desactivó. Para validar el registro completo, tras tener SMTP/cuota disponibles realiza **un solo registro con tu propio buzón autorizado**, abre el correo y confirma; después comprueba UUID/cliente y login. No compartas el enlace. La entrega real permanece pendiente hasta ese paso.
- El Dashboard opera con privilegios administrativos y puede mostrar pedidos de varias cuentas. Eso **no comprueba RLS**. El aislamiento debe verificarse con las sesiones A/B en el navegador/API, como se hizo automáticamente.

Antes de publicar: cerrar registro/entrega de correo, probar el Chrome del usuario y el dominio final con sus redirecciones Auth; decidir si la tienda ofrecerá stock, bebidas/acompañamientos, contacto, quitar ingredientes y cobro con tarjeta. La base de compras, historial y permisos pasó las pruebas reales descritas; la tienda completa aún tiene esos pendientes.
