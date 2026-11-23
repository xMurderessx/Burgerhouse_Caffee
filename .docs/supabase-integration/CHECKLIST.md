# Integración de Supabase Cloud con frontend local

Fecha: 16 de noviembre de 2026. Fuente: `../ER-CRUD/ER-CRUD.pdf`.

- [x] Revisar el proyecto y validar el PDF. Sitio HTML/CSS/JS inspeccionado; 15 páginas extraídas/renderizadas; ER p.7 y permisos p.9 revisados visualmente.
- [x] Documentar el modelo y su correspondencia con la aplicación. `ANALISIS.md`: tipos, relaciones, accesos y matriz página/archivo/verificación. Política de personal confirmada por el propietario.
- [x] Crear o identificar el proyecto remoto y enlazarlo mediante CLI. Organización `mfffddlbsuravidkprnd`, proyecto `burgerhaus-cafe`, referencia `bioaxsjlbfhsgpwtuoqb`, región `sa-east-1`. `projects list` confirmó ACTIVE_HEALTHY y linked; `.temp/project-ref` coincide. Cuenta inicialmente vacía resuelta con `orgs create` y `projects create`, sin duplicados.
- [x] Crear, aplicar y verificar migraciones y permisos. Dry-run revisado; push remoto con semilla explícita ejecutado. `migration list --remote` coincide para 20261116230000 y 20261116230100. Consulta de pg_class confirmó RLS en las cinco tablas; 14 productos. Verificaciones reales A/B/personal y concurrencia correctas.
- [x] Configurar el SDK y las variables de entorno. SDK 2.119.0, URL/publishable reales en `.env.local` ignorado; `build:supabase` y `check:supabase` pasaron. Servidor local protege entornos y archivos internos.
- [x] Integrar y comprobar cada operación CRUD requerida. Pedidos y detalles del PDF probados mediante API pública autenticada y navegador; desglose debajo. Confirmación por correo real queda como comprobación manual separada.
- [x] Verificar persistencia, permisos y funcionamiento del proyecto. 31 comprobaciones PostgreSQL WASM y 57 comprobaciones finales Cloud/Edge correctas, incluyendo recarga, aislamiento y concurrencia. Sintaxis JS y git diff --check correctos.
- [x] Documentar la ejecución y los pendientes. `ANALISIS.md`, `PDF_EXTRAIDO.md`, `VERIFICACION_REMOTA.md`, este checklist y `../../SUPABASE_SETUP.md` actualizados.

## CRUD por entidad y operación

- [x] Cliente C: fila de identidad creada por sesión en la transacción del primer pedido; corresponde a auth.users. Comprobado con identidades ficticias reales A/B/personal y login desde navegador.
- [x] Cliente R: identidad de sesión y perfil propio mediante RLS; sin tomar identidad de localStorage ni de parámetros del cliente.
- [ ] Cliente U/D: no aplica al alcance del PDF; no se habilita borrado de identidades con pedidos ni edición de privilegios.
- [x] Producto R: catálogo remoto público, 14 productos/extras, tarjetas y precios en app.js; comprobado con publishable.
- [ ] Producto C/U/D: no aplica al CRUD del PDF; administración reservada a operador privado. Semilla repetible preparada y aplicada explícitamente, sin sobrescribir precios.
- [x] Pedido C + Detalle C: checkout → crear_pedido; precios/total calculados en servidor, request_id idempotente. UUID real y reconsulta verificados en Cloud y navegador.
- [x] Pedido R + Detalle R: seguimiento e historial; dueño ve sus registros y B no ve pedido ni líneas ajenas. Recarga conserva datos reales.
- [x] Detalle U: cambiar_cantidad 1..100, dueño/pendiente; total atómico con bloqueo del padre. Cambio real desde interfaz y carrera contra preparación verificados.
- [x] Pedido U cliente: cancelación propia pendiente, conserva líneas y registro. Comprobado desde navegador y después de recargar.
- [x] Pedido U personal: lectura global; pendiente → preparación → en camino → entregado; cancelación en pendiente/preparación. Asignación privada solo para fixture; transiciones comprobadas en API y navegador.
- [x] Pedido/Detalle D prohibido: DELETE de API denegado. No se implementa borrado físico en el flujo habitual.
- [x] Dueño, total, precio y privilegios: escritura directa y autoasignación rechazadas; snapshots intactos después de intentos inválidos.

## Pruebas y configuración local

- [x] CLI 3.1.0 reutilizada y autenticada; sin Docker ni infraestructura Supabase local.
- [x] `node .docs/supabase-integration/verificar-sql.mjs`: 31 comprobaciones en PostgreSQL WASM, con roles anon/authenticated y esquema Auth simulado. No se presentó como sustituto de Cloud.
- [x] `verificar-remoto.mjs`: 57 comprobaciones finales correctas. Identidades administrativas usadas solo como fixtures; permisos ejercidos con publishable y sesiones reales A/B/personal. Ver `VERIFICACION_REMOTA.md`.
- [x] Edge headless: login, checkout, cambio de cantidad, recarga, rechazo de B, transiciones del personal, cancelación y recarga. Se corrigió el estado deshabilitado de nuevos botones durante actualizaciones. Captura: `imagenes/qa-pedido.png`.
- [x] Limpieza de las identidades y datos ficticios de todas las ejecuciones: verificador confirma `cleaned: true`, usuarios/pedidos vacíos. Los intentos intermedios fallidos se corrigieron y no quedan pendientes de limpieza. No se eliminó catálogo ni información ajena.
- [x] `npm.cmd start`: sitio funcionando en http://127.0.0.1:3000; raíz y bundle HTTP 200. `.env.local`, `.git/config`, SQL y dependencias HTTP 404.
- [x] Auth local configurado mediante archivo parcial: `cloud-config/supabase/config.toml`. Config diff previo y push de solo Site URL/redirects; comprobación posterior con cero actualizaciones declaradas. Confirmación por correo y MFA conservadas.
- [x] `.gitignore`: entornos, herramientas, bundle y metadatos temporales protegidos. Contraseña de base cifrada con DPAPI fuera del repositorio. No hay claves privadas en código público ni documentación.
- [ ] Registro y confirmación por correo real: implementación disponible; recepción/clic en un buzón real no verificados con fixtures. No se desactivó confirmación para saltar esta prueba.
- [ ] Asignar una cuenta real de personal: decisión del propietario; solo se asignaron fixtures temporales, ya eliminadas. Procedimiento privado documentado en SUPABASE_SETUP.md.
- [ ] Publicación: no aplica por instrucción del propietario; se conecta el frontend local a Cloud.

## Siguiente acción

Ejecutar `npm.cmd start` cuando el servidor no esté activo. Registrar una cuenta con correo propio, confirmar el correo y probar con datos propios. Si se necesita personal real, asignar su UUID mediante acceso privado de confianza. Para reanudar no crear otra organización/proyecto ni repetir migraciones aplicadas: comprobar los listados y el historial existentes.

Contacto/fotos siguen fuera del PDF y son demostrativos. Bebidas/acompañamientos carecen de catálogo fuente y muestran vacío. Quitar ingredientes no está representado y se rechaza explícitamente en el detalle. No hay cobro con tarjeta. Nombre/teléfono del checkout original no son atributos persistidos del modelo; la sesión Auth define la identidad y la dirección se guarda en el pedido.

Sin Docker, servicios de pago, commits, push ni publicación del sitio. La conexión local con Supabase Cloud, el esquema y los flujos de pedidos/permisos están verificados; la recepción de correo real permanece pendiente.

## Revisión solicitada: tienda, historial y personal

- [x] Reutilizar el proyecto existente bioaxsjlbfhsgpwtuoqb: ACTIVE_HEALTHY, mismo link y mismas dos migraciones. Sin nuevos proyectos/tablas, push SQL ni semillas.
- [x] Historial con UUID, fecha/hora, productos, cantidades, estado e importe. Paginación remota de 20 elementos probada en dos páginas; no usa almacenamiento local como fuente.
- [x] Presentación de personal identificada; permisos reales por personal y RPC vigentes, sin asignar cuentas administrativas reales.
- [x] Pruebas A/B/personal y persistencia después de recarga, logout, cierre de contexto y nuevo login: comprobadas con sesiones públicas reales.
- [x] Pruebas de doble clic, respuesta perdida después de commit, reintento con mismo pedido, precio manipulado, total y privilegios: correctas.
- [x] 57 comprobaciones remotas aprobadas, 0 fallidas; 31 SQL locales aprobadas, sintaxis/build correctos. Ver VERIFICACION_REMOTA.md e INFORME_VERIFICACION.md.
- [x] Evidencia del pedido 2a7e592e-9727-4190-b98f-41d356fc6f40 en pedido/detalle e historial: EVIDENCIA_PEDIDO.json y captura QA. El registro ficticio fue eliminado al finalizar.
- [x] Limpieza limitada por identidad QA y runId: cero fixtures de esta ejecución; catálogo original de 14 filas idéntico.
- [x] npm start y rutas locales comprobadas; privados bloqueados. Artefacto dist preparado y probado bajo /Burgerhouse_Caffee/, sin publicarlo.
- [x] Procedimiento repetible de tests, guardas de destino, plantilla Pages inactiva y variables públicas documentadas.
- [ ] Verificar recepción y confirmación de correo real: requiere un buzón propio.
- [ ] Asignar personal real: requiere autorización explícita para la cuenta elegida.
- [ ] Confirmar/corregir origin antes de publicar: el local es VaditKiller/Burgerhouse-Caf-, el solicitado es xMurderessx/Burgerhouse_Caffee. No modificado.
- [ ] Configurar Pages y sus redirecciones, publicar y verificar URL real: pendiente por instrucción de no desplegar. Guía GITHUB_PAGES.md.
## Auditoría de las cinco tablas: resultado más reciente

- [x] Conteos y metadatos reales de las cinco tablas medidos antes/durante/después; ver CINCO_TABLAS_EVIDENCIA.json.
- [x] Catálogo de 14 productos consultado completo, con nombres, UUID y precios; coincide con fuente y consulta del navegador. Sin modificaciones.
- [x] Compra real de dos productos: pedido c64e76cc-63b4-4a1b-a456-08c2dfd48610, dos detalles, subtotal Bs 125 y envío Bs 15. Editado y persistente tras cerrar sesión/contexto y volver a ingresar.
- [x] Cliente/Auth, duplicados, privacidad, FK y rol QA de personal verificados. Roles reales no modificados.
- [x] 68 comprobaciones automáticas y 31 SQL locales aprobadas; nueve casos PK/FK/CHECK ejecutados con rollback. No se usó rollback como única prueba de persistencia.
- [x] Snapshots durante QA: cliente 2, pedido 23, detalle 24, personal 1, producto 14. Después: 0/0/0/0 y producto 14, igual al inicio. Sin huérfanos ni importes inconsistentes.
- [x] Reporte raíz REPORTE_PRUEBAS_SUPABASE.md generado, con consultas, productos, resultados, permisos y evidencia sanitizada; npm run report:supabase permite regenerarlo sin Cloud.
- [ ] Registro público completo: intento real recibió HTTP 400, correo ficticio inválido. No se marca como aprobado; falta probar recepción/confirmación con un buzón propio autorizado. No se cambió seguridad para forzarlo.

Los resultados anteriores de 38/57 pruebas son históricos; el resultado vigente de esta auditoría es 68 automáticas aprobadas, 0 fallidas, más un intento de registro público no completado que se informa separadamente.

## Revisión funcional más reciente

- [x] Código BH persistente y UNIQUE derivado del UUID; consulta y copia verificadas.
- [x] Migración aditiva 20261117003000 aplicada; no se repitieron las anteriores ni se cambiaron productos/RLS.
- [x] Estimaciones explícitas de personal con operador/fecha, reloj sin negativos, demora y estados finales; polling real comprobado.
- [x] 85 pruebas Cloud aprobadas y limpieza completa; 27 combinaciones ruta/tamaño aprobadas, fuentes FA Free locales y respaldo de imágenes.
- [x] Recuperación con sesión QA válida, cambio de contraseña y login nuevo comprobados; correo real sigue pendiente.
- [x] Reporte raíz REPORTE_FUNCIONAL_BURGERHAUS.md y capturas actualizados.
- [ ] Definir plazos del negocio para estimación automática inicial; actualmente el personal los asigna por pedido.
- [ ] Aportar canal oficial de Contacto y destinos legales/sociales; no se simulan envíos.
- [ ] Registro/recepción de correo real, catálogo de bebidas/acompañamientos, autorización de personal real y publicación siguen pendientes.
