# Recuperación de contraseña — Burgerhaus & Café

Revisión del 23 de noviembre de 2026. Proyecto `bioaxsjlbfhsgpwtuoqb`, aplicación `http://127.0.0.1:3000`. Se conserva el cliente Supabase existente y el diseño.

## Qué se pudo diagnosticar

La petición identificada por el mensaje del usuario es **POST `/auth/v1/recover`**. El navegador no proporcionó una respuesta HTTP utilizable. Esto no equivale a HTTP 429 y tampoco demuestra por sí solo que la petición nunca alcanzara el servidor: una respuesta bloqueada por el navegador también puede producir un rechazo de fetch.

Comparé el mismo endpoint desde Node y Edge, sin destinatario, usando un cuerpo vacío para evitar correos:

| Comprobación real | Resultado |
|---|---|
| Resolución DNS del proyecto | Correcta |
| POST HTTPS desde Node | HTTP 400: `Password recovery requires an email` |
| OPTIONS con Origin local y cabeceras del cliente | HTTP 200; permite POST y las cabeceras solicitadas, `Access-Control-Allow-Origin: *` |
| POST HTTPS desde Edge, origen local | HTTP 400 legible por JavaScript, mismo mensaje |
| Errores de transporte observados en esa prueba | Ninguno |

Ese HTTP 400 era el resultado esperado del diagnóstico sin email; no fue una recuperación fallida de una cuenta ni una prueba de entrega. Confirma que DNS, TLS y CORS funcionaron en ese entorno. URL y clave pública existentes funcionaron contra el proyecto correcto.

**La causa específica del fallo en el Chrome del usuario sigue pendiente.** Chrome no está instalado aquí y la respuesta recibida conservó `[PEGAR AQUÍ EL ERROR REAL DE CHROME]`, sin el error real de Network. No se atribuye el problema a una extensión, DNS, TLS o CORS sin esa evidencia. No se desactivó seguridad del navegador.

Los logs remotos sí confirman errores anteriores de correo: `/signup` HTTP 429 a las 17:47:56 y 17:52:26 de Bolivia. No se confundieron con el fallo de transporte de `/recover`. Los logs consultados no permiten correlacionar ese fallo específico de Chrome con una respuesta remota concreta.

## Correcciones locales

Se revisaron `Usuario/login.js`, `lib/supabase-client.js`, `lib/supabase-api.js`, `lib/auth-diagnostics.js`, `app.js`, configuración de entorno, formularios y redirecciones. No se imprimieron ni cambiaron credenciales.

Archivos de producción modificados:

- **`Usuario/login.js`:** conserva `resetPasswordForEmail()` y la ruta existente `/Usuario/login.html?recovery=1`. Ahora solicita una sesión de recuperación reconocida antes de habilitar el guardado; el parámetro de URL por sí solo no basta. Conserva únicamente UUID/caducidad en sessionStorage para permitir recargar el formulario, sin copiar tokens. Antes de `updateUser({password})`, comprueba por servidor el usuario y su coincidencia con la recuperación. Valida ambas contraseñas y maneja errores de cierre de sesión sin afirmar que no se guardó una contraseña que sí fue actualizada.
- **`lib/supabase-client.js`:** captura el error del enlace antes de que el SDK consuma su fragmento y registra el evento `PASSWORD_RECOVERY` inmediatamente sobre el cliente único. Esto cubre la carrera con la carga del SDK desde `app.js`.
- **`lib/supabase-api.js`:** exporta ese contexto del callback para reutilizarlo desde el formulario.

La prueba de enlace expirado reveló además una navegación dentro de la misma página que solo cambiaba el hash: no volvía a ejecutar la inicialización. Se añadió manejo de `hashchange` para mostrar el error y deshabilitar el guardado. La prueba pasó después de corregirlo.

La recuperación mantiene el botón bloqueado durante la petición y establece una pausa local **antes** de enviar, incluso si fetch falla: la petición podría haber alcanzado Auth. Respeta `Retry-After` cuando el navegador permite leerlo; si no está disponible, usa una pausa mínima de un minuto. Esa pausa no modifica cuotas remotas ni garantiza que una cuota horaria se haya restablecido. Los errores indican ahora «solicitar recuperación de contraseña», conservando endpoint y error original.

Se añadieron `scripts/diagnose-recovery.mjs`, `scripts/test-recovery-ui.mjs` y `scripts/test-recovery-remote.mjs`. Se regeneraron el bundle público y `dist`, sin publicar. **No se editaron HTML, CSS, imágenes, RLS, migraciones, SMTP ni ajustes remotos.**

## Pruebas y resultados

| Prueba solicitada | Resultado confirmado | Estado |
|---|---|---|
| 1. Comunicación Auth | DNS/HTTPS correctos; Node y Edge reciben 400 esperado; preflight 200 | Aprobado en entorno controlado |
| 2. Solicitud de recuperación | SDK envía un único POST con email y redirect correctos; respuesta 200 interceptada correctamente manejada | Aprobado para lógica local; envío real pendiente |
| 3. Error de red | Rechazo controlado de fetch conserva `/recover`, operación y error original; bloquea reintento inmediato | Aprobado para manejo del error; causa de Chrome pendiente |
| 4. Límite de correo | HTTP 429 controlado se distingue del transporte y respeta Retry-After; 429 históricos corroborados en logs | Aprobado para manejo; cuota efectiva actual no medida con envío |
| 5. Redirección | Enlace auténtico de Supabase responde `/verify` 303 y llega a la página local de cambio | Aprobado |
| 6. Actualizar contraseña | Contraseñas distintas no ejecutan PUT; coincidentes ejecutan PUT `/user` 200 y logout 204 | Aprobado con cuenta temporal |
| 7. Login nuevo | Nueva contraseña permite login; la anterior devuelve `invalid_credentials` | Aprobado con cuenta temporal |
| 8. Persistencia | Recuperación soporta recarga; login con contraseña nueva persiste al recargar | Aprobado con cuenta temporal |
| 9. Regresión de cuentas | Login de la cuenta QA antes/después de recovery; pruebas controladas del registro y errores; no se cambiaron cuentas reales | Aprobado para los flujos probados; registro público con entrega pendiente |

**8 comprobaciones reales de recuperación aprobadas**, ejecución `5abe69b5-b40a-43b9-b44f-7f14eb0bd940`. Se usó **una sola identidad temporal con autorización expresa**, con marca privada de ejecución. El enlace se generó mediante administración privada y se abrió realmente en Edge; no se llamó a SMTP ni se envió un email. Esto comprueba la verificación/redirección/cambio/login, no la entrega del mensaje. Su fila `cliente`, creada por el trigger existente, y su identidad Auth se limpiaron exclusivamente tras verificar su marca y ausencia de pedidos. No se borraron usuarios existentes ni se cambiaron tablas o datos de producción.

**5 pruebas controladas de recovery aprobadas**: respuesta de éxito, cuota, transporte, ruta sin sesión y enlace expirado. Se corrigieron fallos encontrados durante estas pruebas y se repitió la batería local hasta aprobarla. El mock de Retry-After también se ajustó para exponer la cabecera como exige CORS; no se alteró CORS remoto.

Regresiones adicionales: `npm.cmd test` aprobado, incluidas 34 comprobaciones PostgreSQL locales; 3 pruebas controladas de Auth aprobadas; build público correcto y **27 revisiones de páginas aprobadas, cero fallidas**. SQL remoto de solo lectura comprobó cero Auth sin cliente, cero clientes sin Auth y RLS activo en las cinco tablas. La revisión de páginas se conserva en `PRUEBAS_PAGINAS.json`.

Evidencias sin contraseñas, emails privados ni tokens:

- [Comparación Node/Edge y preflight](.docs/supabase-integration/RECOVERY_TRANSPORT_20261123.json).
- [Cinco pruebas controladas](.docs/supabase-integration/RECOVERY_UI_20261123.json).
- [Ocho pruebas reales y limpieza](.docs/supabase-integration/RECOVERY_REAL_20261123.json).

## Qué hacer personalmente en Chrome

1. Abre `http://127.0.0.1:3000/Usuario/login.html` con el servidor activo (`npm.cmd start`); pulsa Ctrl+Shift+R para cargar la versión actualizada.
2. Si aún conservas la petición fallida en F12 → Network → Preserve log, no solicites otro correo. Copia **solo** su método/endpoint, estado o error real `net::ERR_...`, hora y mensaje de CORS de Console si existe. El mensaje genérico de la página identifica `/recover`, pero no distingue la causa del navegador. No compartas payload, Authorization, email, contraseña ni tokens.
3. Para aislar extensiones, compara con un perfil Invitado de Chrome, conservando las protecciones. No hace falta desactivar CORS, permitir contenido inseguro ni borrar sesiones de otros usuarios.
4. Si el error real es `ERR_BLOCKED_BY_CLIENT`, identifica la extensión/regla responsable y revisa su permiso para el dominio concreto. Si es `ERR_NAME_NOT_RESOLVED`, revisa DNS/conexión/VPN. Si es un error de certificado, comprueba fecha/hora y la inspección HTTPS de antivirus/proxy con su administrador; no ignores certificados. Si Console señala CORS, conserva el error y cabeceras de respuesta no sensibles para comprobar si vienen de Supabase o de un intermediario. Son pasos condicionales, no causas ya demostradas.

## Qué comprobar en Supabase y cómo cerrar el flujo real

En el [Dashboard del proyecto](https://supabase.com/dashboard/project/bioaxsjlbfhsgpwtuoqb):

- **Authentication → URL Configuration:** la redirección `http://127.0.0.1:3000/Usuario/login.html?recovery=1` ya está permitida; también su equivalente `localhost`. No se necesitó cambiarla. Mantén Site URL local y revisa el dominio final cuando publiques.
- **Authentication → Email/SMTP Settings:** comprueba si Custom SMTP está activo. La lectura CLI usada no expone el proveedor ni la cuota global efectiva, por lo que estos valores siguen pendientes de confirmación en Dashboard. **Confirm email continúa activado** y el intervalo mínimo consultado es un minuto.
- Si usas el servicio incorporado, la documentación indica cuota de dos correos/hora por proyecto y restricciones de destinatarios. Para atender cuentas externas hace falta configurar un canal apropiado. Con SMTP personalizado introduce los valores reales de tu proveedor: host, puerto, usuario/contraseña SMTP, dirección y nombre de remitente; verifica dominio y DNS SPF/DKIM según su guía. Esas credenciales permanecen en Dashboard, nunca en el frontend. Revisa tracking de enlaces si el proveedor reescribe URLs y sus límites. No se inventaron credenciales ni se activó ningún servicio.
- Con SMTP/cuota disponibles, utiliza **una cuenta y un buzón propios autorizados**, solicita **un solo** correo y espera. Revisa spam; abre el enlace más reciente en la aplicación local activa. El botón Guardar debe habilitarse después de validar el enlace. Introduce y confirma una contraseña nueva, guarda e inicia sesión con ella; recarga para comprobar persistencia. No compartas el enlace ni contraseñas. Si aparece un 429, conserva ese error y espera la cuota; no continúes solicitando correos.

**La recuperación no se declara completa de extremo a extremo:** quedan pendientes el envío/recepción por tu buzón y el diagnóstico del fallo específico de Chrome. Sí están comprobados el endpoint en el entorno controlado y el tramo real enlace → nueva contraseña → login → persistencia.

Referencias oficiales: [resetPasswordForEmail](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail), [manejo de sesión de recuperación](https://supabase.com/kb/troubleshooting/password-reset-link-logs-user-in-without-prompting-for-a-new-password-e51b22), [SMTP y cuotas](https://supabase.com/docs/guides/auth/auth-smtp).
