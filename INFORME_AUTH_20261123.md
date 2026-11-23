# Revisión de autenticación — Burgerhaus & Café

23 de noviembre de 2026. Proyecto `bioaxsjlbfhsgpwtuoqb`, aplicación `http://127.0.0.1:3000`. HTML/CSS/JavaScript, sin React.

## Diagnóstico confirmado y límites

**Correo:** los logs remotos confirman `POST /signup`, HTTP 429, `email rate limit exceeded`, a las **17:47:56 y 17:52:26 de Bolivia** (21:47:56Z y 21:52:26Z). Son rechazos de la cuota de correo de Supabase Auth, no errores de la tabla cliente. En la misma ventana se observaron dos intentos anteriores con HTTP 400 a las 17:32:53 y 17:35:42; esos intentos no prueban que se hayan entregado correos. No se puede deducir el número de entregas exitosas de estos registros.

La configuración remota consultada conserva `auth.email.enable_confirmations = true`, intervalo de correo `1m0s` y las redirecciones locales correctas. La copia que devuelve CLI no incluye SMTP personalizado ni el valor efectivo de la cuota global; **no se afirma que se hayan inspeccionado credenciales SMTP ni confirmado el proveedor únicamente a partir de esa omisión**. Se debe verificar la pantalla SMTP del Dashboard. El proveedor incorporado tiene un límite documentado de **2 correos/hora por proyecto** y destinatarios restringidos a miembros autorizados; un SMTP personalizado tiene cuotas adicionales del proyecto/proveedor. [SMTP oficial](https://supabase.com/docs/guides/auth/auth-smtp), [pruebas de Auth y cuotas](https://supabase.com/docs/guides/auth/testing-auth-flows).

El código revisado tenía una única llamada a `signUp()`, un único script `Usuario/login.js` en el HTML, bloqueo del botón durante la petición y ningún reenvío automático de confirmaciones. No se encontró una duplicación de handlers que explicara por sí sola la cuota. El límite es compartido entre los flujos de correo: pulsar repetidamente registro/recuperación no lo resuelve. No se enviaron correos nuevos durante esta revisión.

**Failed to fetch:** su causa histórica exacta **sigue sin identificarse**. Los textos proporcionados por el usuario conservaron marcadores como `[ESCRIBIR MENSAJE]` y `[CÓDIGO O FAILED]`, por lo que no contienen una petición o error de Chrome correlacionable. Chrome no está instalado en este entorno. Las pruebas automatizadas se ejecutaron con Edge y perfil QA nuevo; no prueban las extensiones, DNS, proxy o almacenamiento del Chrome del usuario.

El login real desde el servidor local obtuvo **POST `/auth/v1/token` HTTP 200**, seguido de **GET `/auth/v1/user` HTTP 200**. URL, clave publishable y bundle corresponden al destino esperado. En esas pruebas no hubo bloqueo CORS ni fallo de transporte. Los logs históricos contienen dos HTTP 500 en `/user` durante ventanas de QA anteriores; sin correlación con Chrome no se atribuyen al error del usuario.

El login original **no consultaba `cliente`**: llama a `signInWithPassword` y redirige a `index.html`; allí se consultan catálogo y sesión. Una consulta fallida de cliente no explica por sí misma el error original del formulario. La cuota de correo y un fallo de transporte son mecanismos distintos: el primero devuelve HTTP 429; un fetch rechazado no entrega una respuesta HTTP utilizable. No se ha demostrado una causa común entre los dos errores reportados. [Códigos de Auth](https://supabase.com/docs/guides/auth/debugging/error-codes).

## Archivos revisados y cambios

Se revisaron `Usuario/login.html`, `Usuario/login.js`, `index.html`, `app.js`, `lib/supabase-client.js`, `lib/supabase-api.js`, configuración de entorno/build, scripts de prueba, migración Auth–cliente y estado SQL remoto. `.env.local` y su clave pública funcionaban y se conservaron; no se imprimieron credenciales.

Cambios locales de esta revisión:

- `Usuario/login.js`: inicialización única, bloqueo compartido de operaciones simultáneas, reutilización del mismo módulo cliente, validación del formulario y pausa local entre peticiones de correo. El doble submit genera una sola petición. El control local no cambia ni elude las cuotas remotas. Registro/recuperación distinguen 429, credenciales, correo no confirmado, contraseña débil y errores de transporte; se conserva el detalle original. Se muestran errores de los enlaces de confirmación/recuperación.
- `lib/auth-diagnostics.js`: wrapper de fetch sin reintentos de registro; registra en memoria hasta 30 peticiones Auth con fecha UTC, método, endpoint sin query, estado HTTP y código. Nunca registra correo, body, contraseña, cabeceras ni tokens. Un fallo sin respuesta muestra endpoint y error original, sin inventar que es CORS o DNS.
- `lib/supabase-client.js`: integra ese wrapper en el cliente existente. No se crea otro cliente ni otro sistema de sesión. Mantiene persistencia y renovación del SDK.
- `lib/supabase-api.js`: exporta el diagnóstico y conserva el motivo de los errores de validación de sesión, en lugar de convertir todos en «inicia sesión».
- `app.js`: comprueba errores reales al validar la sesión después de abrir la página y usa logout `scope: 'local'`, que no cierra sesiones de otros dispositivos. La recuperación comprueba también el resultado de logout.
- `scripts/audit-auth-config.mjs`: consulta configuración/logs sin modificar Cloud y filtra su salida. La copia de configuración queda bajo `.npm-cache`, ignorado por Git.
- `scripts/test-auth.mjs`, `scripts/test-auth-ui.mjs`, `scripts/test-auth-errors.mjs` y `scripts/test-local.mjs`: verificaciones reales y controladas claramente separadas.
- `.docs/supabase-integration/auth-state-readonly.sql`: consulta reproducible de integridad, trigger y RLS, sin identidades ni modificaciones.

Se regeneraron el bundle público y `dist` con los cambios. **No se editaron HTML, CSS, imágenes, catálogo, carrito ni lógica de pedidos; no hubo publicación.** No se cambiaron SMTP, confirmación, límites, políticas ni funciones remotas.

## Relación Auth–cliente y seguridad

La consulta SQL remota comprobó el trigger `burgerhaus_cliente_auth_insert` y su función `SECURITY DEFINER` con `search_path=pg_catalog`: inserta únicamente `new.id` en `cliente.id_cliente`, con `ON CONFLICT DO NOTHING`. No copia contraseña, correo ni privilegios, ni inserta personal.

Resultado posterior a QA: **cero Auth sin cliente y cero clientes sin Auth**. RLS continúa activo en las cinco tablas. `anon` y `authenticated` no pueden insertar personal. No hizo falta preparar ni aplicar otra migración.

Solo se crearon **dos identidades temporales necesarias para las pruebas A/B**, con marca privada de ejecución `6525334f-48bb-400a-9185-1b59ee312568`. B se creó sin confirmar y se confirmó administrativamente después de probar su rechazo. No se alteró la confirmación de correo del proyecto. Se comprobaron y limpiaron sus propias filas de cliente e identidades Auth; no se crearon ni borraron pedidos, ni se modificaron cuentas o datos reales. Las credenciales administrativas se usaron únicamente en el proceso privado de pruebas, en memoria; nunca en el navegador o bundle.

## Pruebas realizadas

| Prueba | Esperado | Observado y resultado |
|---|---|---|
| A. Conexión | SDK, URL y clave válidos | `check:supabase` aprobado; Auth y catálogo accesibles, visitante sin pedidos. |
| B. Registro público y correo | Alta, correo y confirmación | **Pendiente**: logs reales 429; no se provocaron nuevos envíos ni se declara exitoso el registro público. Alta privada QA y trigger probados por separado. |
| C. Login | Sesión con credenciales válidas | A en navegador, POST token 200; B por SDK público también inició sesión después de confirmar su fixture. **Aprobada**. |
| D. Credenciales incorrectas | Denegar sin sesión | HTTP 400 `invalid_credentials`, mensaje diferenciado. **Aprobada**. |
| E. Correo sin confirmar | Denegar | HTTP 400 `email_not_confirmed`, mensaje diferenciado. **Aprobada**. |
| F. Logout | Cerrar sesión A conservando B | HTTP 204, sesión local A nula; sesión B aún válida. **Aprobada**. |
| G. Recuperación | Token válido permite cambiar clave | Token QA verificado, PUT user 200, logout y nuevo login 200. **Aprobada para token/contraseña; entrega del correo pendiente**. No se llamó a `/recover`. |
| H. Persistencia | Mantener sesión tras recarga | Mismo UUID después de reload, `/user` 200. **Aprobada**. |
| I. Cliente | Una fila asociada al UUID Auth | SELECT devuelve exactamente el cliente de A; SQL confirma integridad. **Aprobada**. |
| J. Aislamiento | B no lee/modifica A | SELECT privado vacío y UPDATE rechazado; B sin personal. **Aprobada para cliente**. No se crearon nuevos pedidos para repetir el historial ya probado anteriormente. |

La ejecución real registró **11 verificaciones aprobadas** antes de un timeout en su sección de respuestas controladas: el mock HTTP 429 omitía `error_code`, requerido por el SDK cuando no hay cabecera de versión. Se corrigió la fixture, sin atribuir ese timeout a Supabase, y se ejecutó un verificador local separado: **3 comprobaciones aprobadas** para doble submit, pausa de reintento y diagnóstico de fetch abortado. Estas tres respuestas son **controladas** y no sustituyen el registro público real ni prueban la causa histórica de Chrome.

También pasaron `npm.cmd test`: sintaxis, bundle, rechazo de clave privada, pruebas de carrito, **34 comprobaciones PostgreSQL locales** y cuatro cálculos de tiempo. `npm.cmd run build:pages` generó el artefacto público sin claves secretas. La comprobación final de las nueve páginas a tres tamaños obtuvo **27 aprobadas y cero fallidas**; su evidencia está en `PRUEBAS_PAGINAS.json`.

Evidencias: [API/navegador reales](.docs/supabase-integration/AUTH_20261123.json), [tres pruebas controladas](.docs/supabase-integration/AUTH_UI_20261123.json). Los logs filtrados se guardan localmente en `.npm-cache/auth-audit/summary.json`; el archivo de configuración temporal no debe publicarse.

## Acciones manuales necesarias

1. En el [Dashboard](https://supabase.com/dashboard/project/bioaxsjlbfhsgpwtuoqb), abre **Authentication → Email → SMTP Settings** (o la sección SMTP/Email dentro de Authentication, según la navegación disponible). Comprueba si Custom SMTP está activado. Si está desactivado, el envío predeterminado no es adecuado para registrar clientes externos libremente.
2. Para habilitar SMTP externo, crea/verifica tu dominio y remitente en tu proveedor. Configura sus registros DNS SPF/DKIM indicados por el proveedor. En Supabase introduce remitente, nombre del remitente, host SMTP, puerto y credenciales SMTP del proveedor. Esas credenciales van únicamente en Dashboard, nunca en `.env.local` del frontend. Desactiva tracking de enlaces si el proveedor lo reescribe. Revisa las cuotas de Supabase/proveedor; no se han elevado límites ni contratado servicios automáticamente. [Guía oficial](https://supabase.com/docs/guides/auth/auth-smtp).
3. Conserva **Confirm email** activado. En **Authentication → URL Configuration** comprueba Site URL `http://127.0.0.1:3000` y las redirecciones ya consultadas de inicio y recuperación. Espera la reposición de cuota; el bloqueo local de un minuto no garantiza que la cuota horaria ya esté disponible.
4. Una vez listo el envío, realiza **un solo registro con un buzón que controles**, confirma el mensaje e inicia sesión. No compartas contraseña ni el enlace/token recibido. Hasta completar este paso no se declara validado el alta pública de extremo a extremo.
5. Para el fallo de Chrome: abre la ruta de login por HTTP, Ctrl+Shift+R, F12 → Network → Preserve log y realiza un login. Si falla, conserva solamente endpoint, estado o `net::ERR_...`, hora de Bolivia y mensaje visible. No copies payloads ni Authorization. El diagnóstico de la app también puede verse en Console mediante:

```js
const { authDiagnostics } = await import('/assets/generated/supabase-client.js');
console.table(authDiagnostics());
```

Un POST token 200 seguido de otro endpoint fallido distingue autenticación de una consulta posterior. Si el status es `(failed)`, la línea `net::ERR_...` permitirá distinguir bloqueo, resolución/conexión o CORS. Si no se reproduce en una ventana privada, compara extensiones/configuración sin borrar cuentas ni sesiones ajenas. No se recomienda cambiar políticas CORS o SQL sin esa evidencia.

Para iniciar otra sesión local: `npm.cmd start`. La aplicación continúa usando el cliente único existente y las cinco tablas originales.
