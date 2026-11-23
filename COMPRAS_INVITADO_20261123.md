# Pedidos sin registro ni inicio de sesión

23 de noviembre de 2026 · proyecto `bioaxsjlbfhsgpwtuoqb`.

El cliente puede añadir productos, abrir checkout y confirmar sin introducir correo o contraseña. Al confirmar, el cliente oficial crea automáticamente una sesión invitada mediante `signInAnonymously()`; si ya existe una sesión válida, la reutiliza. No se crea una identidad simplemente por visitar la web.

La identidad invitada tiene un UUID real de Auth. El trigger existente crea su fila `cliente`; la RPC `crear_pedido` guarda `pedido` y `detalle_pedido` en una transacción, calculando precios y totales en servidor. Se conservan RLS y permisos de personal. No se usa una cuenta compartida ni se concede escritura pública directa sobre pedidos.

## Cambios

- `lib/supabase-api.js`: prepara la sesión invitada al comprar, conserva las sesiones existentes y agrupa solicitudes simultáneas de preparación. El mensaje de historial vacío ya no exige iniciar sesión.
- `app.js`: sustituye el acceso público de login por **Mis pedidos**; un invitado conserva su identidad para consultar el historial. El acceso a `/Usuario/login.html` continúa disponible para cuentas existentes/personal autorizado.
- `lib/auth-diagnostics.js`: explica el caso de proveedor anónimo deshabilitado.
- `.docs/supabase-integration/guest-checkout-config/supabase/config.toml`: configuración parcial aplicada con aprobación expresa: únicamente `auth.enable_anonymous_sign_ins=true`, en el proyecto marcado como production. No modificó Confirm Email, SMTP, MFA ni otros valores.
- `scripts/test-guest-checkout.mjs`: compra y aislamiento reales, con limpieza exclusiva de fixtures.
- Verificadores anteriores de logout: ajustados a la redirección al formulario que se implementó en la tarea anterior.

No se editaron archivos HTML ni CSS, ni se crearon tablas o cambiaron políticas. Se regeneraron bundle y `dist`, sin publicación. El cambio anterior de Confirm Email OFF permanece; no es necesario para comprar como invitado.

## Resultado real

**11 comprobaciones aprobadas**, ejecución `86409c77-2518-4598-a205-206a05cbe6f7`:

- Carrito sin sesión y checkout sin formulario de acceso.
- UUID invitado enlazado con cliente y pedido.
- Doble clic produce una sola compra.
- Dos unidades a Bs 45: subtotal Bs 90 y envío Bs 15, guardados en servidor.
- Invitado sin permisos de personal.
- Recarga conserva acceso al pedido.
- Otro navegador obtiene una identidad distinta y no puede leer ni cancelar el pedido ajeno.
- Pedido original intacto tras la operación rechazada.
- Conteos restaurados después de limpiar solo QA: dos clientes existentes, 14 productos y cero pedidos/detalles/personal, igual que antes.

El pedido QA `4ac7c71c-6959-4086-934e-62e486439ae9` se eliminó únicamente después de probar persistencia. No se eliminaron cuentas o pedidos reales. [Evidencia de la ejecución](.docs/supabase-integration/GUEST_CHECKOUT_20261123.json).

Las pruebas locales existentes también pasaron, incluidas 34 comprobaciones SQL aisladas. La comprobación visual de nueve páginas a tres tamaños queda en `.docs/supabase-integration/PRUEBAS_PAGINAS.json`.

## Cómo utilizarlo

Ejecuta `npm.cmd start` si no está activo. Abre `http://127.0.0.1:3000`, pulsa Ctrl+Shift+R, añade productos y confirma el pedido. No debes abrir la página de login. El sistema abre el rastreo del pedido guardado. En Supabase, consulta Table Editor → pedido y sus detalles relacionados.

La sesión se conserva mediante el SDK en ese navegador. Si borras los datos del sitio, cierras una sesión invitada o cambias de dispositivo, no podrás recuperar automáticamente su historial. Los pedidos siguen almacenados en Supabase; el personal autorizado conserva su acceso. Un código de pedido por sí solo no permite saltarse RLS.

Referencia oficial: [Anonymous Sign-Ins de Supabase](https://supabase.com/docs/guides/auth/auth-anonymous).
