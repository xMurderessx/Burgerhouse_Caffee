# Burgerhaus & Café: correcciones finales verificadas

Fecha: 30 de noviembre de 2026 (America/La_Paz).

Sitio: https://xmurderessx.github.io/Burgerhouse_Caffee/

## Resultado

| Punto | Resultado |
|---|---|
| Validación de nombre y teléfono en todas las funciones | Corregido y comprobado en Supabase real |
| Seguridad de funciones RPC y RLS | Corregido; aislamiento entre invitados comprobado |
| Límite de 100 unidades | Corregido en interfaz, checkout y servidor; acumulado entre variantes |
| The Haus Double | Corregido; misma descripción e imagen local en catálogo y detalle |
| Personalización «Quitar cebolla» | Corregido; visible en carrito, confirmación y detalle persistido |
| Categoría de bebidas | Corregido; cuatro productos recuperados del historial |
| Categoría de acompañamientos | Corregido; tres productos recuperados del historial |
| Carrito y checkout | Corregido y probado desde la URL pública |
| Guardado real de pedidos en Supabase | Comprobado; fixtures QA eliminados después de verificar |
| Build de producción | Correcto; 37 archivos públicos y `.nojekyll` |
| GitHub Pages | Publicado; workflow y pruebas públicas completados |

## Causas y soluciones

1. **Contacto evitable por RPC:** `crear_pedido_contacto` dependía de `crear_pedido`, cuya ejecución seguía concedida a invitados autenticados. Se inspeccionaron las funciones reales y sus firmas: no había otras sobrecargas de creación. La función de contacto ahora inserta directamente nombre/teléfono en la misma transacción que el pedido y sus líneas. La firma antigua se conserva, con error explícito y sin permisos para `PUBLIC`, `anon`, `authenticated` ni `service_role`. Un trigger valida contacto también ante inserciones directas y cambios de esos campos. Los pedidos históricos sin contacto no se rellenan con datos inventados y pueden seguir cambiando de estado.

2. **Carrito superior a 100:** «Añadir» acumulaba cantidades sin validación y el botón `+` solo comprobaba su fila. Ahora se valida el carrito propuesto antes de modificarlo, sumando cada UUID de producto entre todas sus variantes y extras. «Añadir», `+`, checkout y servidor respetan el mismo límite. Se reparan borradores antiguos; se avisa ante límites y no se muestra éxito si añadir falla. Los selectores de cantidad y compra del detalle esperan la carga real del catálogo.

3. **The Haus Double incompleto:** los metadatos de las categorías solo procedían de las ocho tarjetas de portada; el detalle del producto no se incluía. Además, la ruta local de su foto no existía aunque el HTML conservaba la URL original del recurso. Se recuperó esa imagen sin generar otra, se guardó en `assets/images/the-haus-double.jpg` y se reutilizó la descripción existente. La misma información se carga en Supabase y se usa en las tarjetas y en el detalle.

4. **«Quitar cebolla» bloqueado:** el manejador rechazaba expresamente cualquier eliminación de ingredientes. Ahora se conserva `personalizaciones: ["sin_cebolla"]` en la línea base, el carrito y `detalle_pedido`. Las variantes normal y personalizada permanecen separadas, comparten el límite acumulado y conservan el mismo precio base. Los extras existentes siguen sumándose a sus precios reales. La personalización se muestra en el rastreo/confirmación y la base rechaza opciones no admitidas.

5. **Categorías vacías:** la versión actual había perdido los registros del catálogo original. Se encontraron cuatro bebidas y tres acompañamientos con datos completos en el primer commit, `be92d0293bafa150368250b70b61fe6db28b9876`, archivo `app.js`. Se recuperaron literalmente sus nombres, descripciones, precios y URLs de imágenes; no se inventaron productos ni valores. La portada muestra ahora 16 productos con los filtros existentes ampliados a esas categorías y el mismo diseño de tarjetas. Los cinco extras permanecen como complementos: 21 registros en Supabase en total.

## Productos recuperados y procedencia

Fuente conservada en `data/catalogo-recuperado.json`: https://github.com/xMurderessx/Burgerhouse_Caffee/blob/be92d0293bafa150368250b70b61fe6db28b9876/app.js

| Categoría | Producto | Precio original recuperado |
|---|---|---:|
| Bebida | Artisanal Latte | Bs 30 |
| Bebida | Cold Brew | Bs 28 |
| Bebida | Coca-Cola | Bs 15 |
| Bebida | Jugo Natural | Bs 20 |
| Acompañamiento | Curly Fries | Bs 35 |
| Acompañamiento | Onion Rings | Bs 30 |
| Acompañamiento | Ensalada César | Bs 45 |

La aplicación obtiene nombre, precio, descripción, imagen, categoría y disponibilidad de Supabase. Los productos no disponibles se excluyen del catálogo y el servidor rechaza nuevas líneas de productos no disponibles. Si una categoría queda vacía, muestra un mensaje claro y ningún botón para productos inexistentes; ese caso se comprobó con una respuesta vacía controlada, sin eliminar productos del catálogo real.

## Supabase: cambios y seguridad

Migraciones ya aplicadas al proyecto `bioaxsjlbfhsgpwtuoqb`:

- `20261130000200_pedidos_contacto_personalizacion.sql`: reemplaza las dos funciones de creación, revoca la antigua, añade `validar_contacto_pedido` y `validar_cantidad_acumulada` con sus triggers y agrega `detalle_pedido.personalizaciones`. La unicidad pasa de producto por pedido a producto/variante por pedido.
- `20261130000300_catalogo_recuperado.sql`: agrega `producto.descripcion`, `imagen`, `categoria`, `disponible`, incorpora los siete productos históricos y completa los metadatos existentes sin reemplazar precios anteriores. Extiende el trigger de líneas para validar disponibilidad.

Las políticas RLS existentes no se desactivaron ni ampliaron. Siguen habilitadas en las cinco tablas. Solo la RPC de contacto está disponible para compradores autenticados, incluidos los invitados de Supabase Auth; no se exige formulario de acceso. Las validaciones importantes y los precios se resuelven en servidor. Se comprobó que otro invitado no puede leer ni cancelar un pedido ajeno y que un cliente no puede modificar directamente precios o totales.

`pedido.total` conserva su significado previo de subtotal de productos; el importe final se presenta sumando `costo_envio`. Las claves administrativas se utilizaron únicamente en el proceso local de pruebas para marcar y limpiar sus propios fixtures. No se compilan en el frontend ni se guardan en GitHub.

## Archivos modificados

- Flujo de compra: `app.js`, `lib/cart-products.js`, `lib/supabase-api.js`, `Rastreo de pedido/rastreo.js`.
- Catálogo y presentación: `index.html`, `assets/images/the-haus-double.jpg`, `data/catalogo-recuperado.json`, `scripts/prepare-catalog.mjs`.
- Base: las dos migraciones indicadas y `supabase/seed.sql`.
- Compilación/desarrollo: `scripts/build-pages.mjs`, `scripts/build-supabase.mjs`, `scripts/serve.mjs`, `package.json`. El servidor local reconoce JSON y admite `PORT` para evitar cerrar servidores existentes.
- Pruebas: `scripts/test-cart.mjs`, `scripts/test-local.mjs`, `scripts/test-complete-checkout.mjs`, `.docs/supabase-integration/verificar-sql.mjs`, `.docs/supabase-integration/generar-catalogo.mjs` y evidencias JSON.
- Documentación: `README.md`, este informe y referencia de actualización en el informe anterior.

No se modificaron colores, tipografías, CSS, identidad ni estructura de las tarjetas. Los nuevos productos usan las tarjetas y filtros existentes; se conservó la adaptación móvil.

## Pruebas y evidencia

| Entorno | Resultado |
|---|---|
| Local: `npm test` | 51 comprobaciones PostgreSQL WASM, pruebas de carrito/variantes, diagnóstico Auth, sintaxis de 12 archivos, compilación y cuatro comprobaciones de tiempo aprobadas |
| Local: build | Correcto; sin credenciales privadas en el artefacto |
| Navegador local + Supabase real | 42 comprobaciones completas aprobadas, sin fallos; pedidos QA registrados, verificados y limpiados |
| GitHub Pages + Supabase real | 44 comprobaciones completas aprobadas, sin fallos |
| Nueve páginas públicas a 1440, 768 y 390 px | 27 comprobaciones aprobadas, 0 fallidas |

Las pruebas A–F incluyen contacto ausente/inválido, rechazo de la RPC antigua, 101 clics, botones `+`/`-`, variantes y cantidades acumuladas, corrección de borradores, metadatos completos, personalización persistida sin rebajar precios, categorías recuperadas, respuesta vacía controlada, datos de cliente, compra real, recarga, doble clic, reintento de RPC, precio manipulado y aislamiento entre invitados. Las pruebas de páginas comprueban recursos locales y fallback de imágenes, iconos, desbordamiento, navegación móvil, tema y ausencia de excepciones JavaScript. No se afirma disponibilidad permanente del proveedor externo de fotos.

Pedidos QA públicos efectivamente guardados y consultados:

- `a790ac5f-9c1c-404f-920d-c75d43269f3d`: dos Doble Cheese Burger, una The Haus Double normal, dos The Haus Double sin cebolla y dos extras Bacon. Productos Bs 380, envío Bs 15, importe final Bs 395. Nombre y teléfono persistidos; variante visible tras recargar.
- `4f2c8570-c29b-4f64-8499-3d1b6517f370`: prueba de precio manipulado; el servidor ignoró Bs 0,01 y guardó el precio correcto de Bs 90. El reintento con el mismo identificador no duplicó el pedido.

Ambos se identificaron como QA, se eliminaron después de verificar y los conteos originales se restauraron. No se borraron pedidos de clientes ni se simularon éxitos. Los primeros intentos locales descubrieron un borrador descartado prematuramente y una carrera de inicialización en la prueba; se corrigieron y se repitieron hasta obtener los resultados aprobados indicados.

Evidencias reproducibles:

- `.docs/supabase-integration/CORRECCIONES_LOCAL_20261130.json`
- `.docs/supabase-integration/CORRECCIONES_PUBLICO_20261130.json`
- `.docs/supabase-integration/PRUEBAS_PAGINAS.json`
- `.docs/supabase-integration/SEGURIDAD_FINAL_20261130.json`

## Publicación y pasos manuales

Las correcciones se guardaron y subieron en `ce5acad`; el workflow https://github.com/xMurderessx/Burgerhouse_Caffee/actions/runs/46536958877 terminó correctamente antes de ejecutar las pruebas públicas. Las evidencias y la documentación se suben en un commit posterior sin cambios funcionales.

No falta ninguna clave ni dato comercial para las categorías recuperadas. Sus precios corresponden exactamente al catálogo original del repositorio; cualquier cambio comercial posterior debe proporcionarlo el propietario. El historial invitado depende de conservar la sesión del navegador. Las opciones de tarjeta/efectivo registran el método elegido; el sitio no procesa cobros bancarios.
