# Burgerhaus & Café: verificación de producción

> Informe de la primera reparación. La revisión y corrección posterior se documenta en [INFORME_CORRECCIONES_20261130.md](INFORME_CORRECCIONES_20261130.md); incluye validación completa, personalizaciones y siete productos recuperados del historial.

Fecha: 30 de noviembre de 2026, America/La_Paz.

Sitio verificado: https://xmurderessx.github.io/Burgerhouse_Caffee/

## Causa y reparación

El proyecto usa HTML, CSS y JavaScript con el SDK Supabase, no React. Se conservó su estructura y diseño.

GitHub Pages publicaba `main` desde `/` en modo legacy. El archivo `assets/generated/supabase-client.js` devolvía HTTP 404: está ignorado por Git y solo aparece al compilar. El import fallaba y los botones, inicialmente deshabilitados hasta comprobar el catálogo, nunca se habilitaban. La clave pública existente era válida y el catálogo remoto era accesible.

Se configuró GitHub Pages con Actions y las variables públicas existentes. El workflow prueba y compila antes de publicar `dist`, sin archivos de entorno ni credenciales administrativas. HTML y cliente generado respondieron HTTP 200 después del despliegue. El primer workflow reparado terminó exitosamente: https://github.com/xMurderessx/Burgerhouse_Caffee/actions/runs/46532303622

## Archivos y cambios

- `.github/workflows/pages.yml`: pruebas, build y publicación de Pages.
- `scripts/github-pages.mjs`: consulta/configuración de Pages con credencial Git en memoria; no imprime ni guarda credenciales.
- `app.js`: envío de contacto, mensaje comprensible ante fallo de carga, límite de cantidades y reutilización de imágenes/descripciones existentes en las categorías.
- `lib/supabase-api.js`: validación de nombre/teléfono y llamada a la nueva RPC; conserva idempotencia y confirma leyendo el pedido persistido.
- `index.html`, cinco HTML de `Menú`, `Contacto/contacto.html`, `Usuario/login.html`, `Rastreo de pedido/rastreo.html`: contacto consistente en todos los checkout.
- `supabase/migrations/20261130000100_contacto_pedido.sql`: columnas de contacto y función transaccional con validación en servidor. Aplicada al proyecto existente.
- `package.json`: declaración explícita de módulos JavaScript.
- `scripts/test-guest-checkout.mjs`, `scripts/test-pages.mjs`, `scripts/test-purchase-ui.mjs`, `.docs/supabase-integration/verificar-sql.mjs`: pruebas de producción y validación SQL adicional.
- `scripts/update-checkout-fields.mjs`: actualización reproducible de formularios existentes.
- `README.md` e informe/evidencias: configuración y resultados.

## Supabase y seguridad

Se verificó RLS habilitado en `cliente`, `producto`, `pedido`, `detalle_pedido` y `personal`. Un visitante puede consultar productos y no obtiene pedidos privados. La compra crea una sesión invitada sin solicitar registro, correo ni contraseña. Otro invitado no pudo leer ni cancelar el pedido del primer comprador. No se desactivó RLS ni se incluyó `service_role` en el frontend. Las credenciales administrativas se usaron exclusivamente en el proceso local de QA para marcar y limpiar sus propios fixtures.

La nueva RPC valida el contacto y utiliza la función existente que obtiene precios de la base, calcula productos y envío y escribe pedido/detalles atómicamente. `pedido.total` conserva la semántica existente de subtotal; el total final es `total + costo_envio`. La restricción única de cliente/request_id y la desactivación del botón mientras se guarda evitan duplicados por clics repetidos. No se implementó un cobro bancario: las opciones de pago existentes expresan el método del pedido.

## Resultados

- `npm test`: correcto; 40 comprobaciones SQL en PostgreSQL WASM, pruebas de carrito, diagnóstico Auth, sintaxis y bundle, y cuatro comprobaciones de tiempos.
- `npm run build:pages`: correcto, 35 archivos públicos más `.nojekyll`.
- `npm run check:supabase`: SDK/clave/catálogo correctos; sin acceso visitante a pedidos privados.
- Nueve páginas públicas en anchos 1440, 768 y 390: **27 aprobadas, 0 fallidas**. Incluye recursos locales, imágenes con fallback, ausencia de desbordamiento y excepciones JavaScript, navegación móvil y tema.
- Carrito/formulario en producción: **13 comprobaciones aprobadas**. Productos iguales y distintos, aumentar/disminuir, eliminar, subtotal, envío, recojo sin envío, rechazo de teléfono inválido, imágenes/descripciones en hamburguesas/combos y ausencia de excepciones JavaScript.
- Checkout invitado en producción: **12 comprobaciones aprobadas**. Pedido real, contacto persistido, dos clics/un pedido, precios/cantidades, consulta tras recarga, aislamiento entre clientes y limpieza completa.

Pedido real de prueba en producción: `cc19bb9e-b856-4868-b171-58cd0dc93bc0`, dos unidades a Bs 45, productos Bs 90, envío Bs 15, importe final Bs 105. Se consultó después de guardarse y recargarse la página. Después se eliminó exclusivamente el fixture QA para evitar un pedido pendiente falso en operación; los conteos de tablas regresaron a sus valores iniciales. No se simuló una respuesta exitosa.

Los primeros intentos de navegador agotaron la espera de `load` por recursos externos; las pruebas esperan ahora `DOMContentLoaded` y la disponibilidad real de los controles/datos. Se repitieron hasta completar correctamente la compra pública. La primera solicitud de migración recibió HTTP 502; se confirmó que no se había aplicado antes de reintentar con éxito.

Evidencias:

- `.docs/supabase-integration/GUEST_CHECKOUT_20261130.json`
- `.docs/supabase-integration/PURCHASE_UI_20261130.json`
- `.docs/supabase-integration/PRUEBAS_PAGINAS.json`

## Límites y pasos manuales

No falta ninguna clave ni configuración para comprar del catálogo existente. Bebidas y acompañamientos individuales no existen en el catálogo remoto, por lo que sus categorías indican ausencia de productos; para venderlos hay que proporcionar sus nombres y precios reales y definir su clasificación. No se inventaron productos ni precios. Las imágenes externas conservan un fallback local si su proveedor falla. El historial del invitado depende de conservar la sesión del navegador. No se creó ni asignó una cuenta de personal.
