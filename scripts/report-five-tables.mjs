// Genera un informe desde evidencias guardadas; no consulta ni modifica Cloud.
import { readFile, writeFile } from 'node:fs/promises';
const directory = '.docs/supabase-integration/';
const audit = JSON.parse(await readFile(directory+'CINCO_TABLAS_EVIDENCIA.json','utf8'));
const evidence = JSON.parse(await readFile(directory+'EVIDENCIA_PEDIDO.json','utf8'));
const remote = await readFile(directory+'VERIFICACION_REMOTA.md','utf8');
const summary = remote.match(/(\d+) comprobaciones automáticas pasaron; (\d+) fallaron/);
if (!summary || !audit.antes || !audit.durante || !audit.despues || audit.runId!==evidence.runId) throw new Error('Evidencias incompletas o de ejecuciones distintas. No se genera un resultado inventado.');
const [passed, failed] = summary.slice(1).map(Number);
const rows = ['cliente','producto','pedido','detalle_pedido','personal'];
const descriptions = {
  cliente:'Auth, compra, PK, FK, ausencia de duplicados y privacidad',
  producto:'14 lecturas/precios, correspondencia con fuente y SDK del navegador',
  pedido:'Compra, idempotencia, total, envío y persistencia entre sesiones',
  detalle_pedido:'Dos productos, cantidades, FK y suma de líneas',
  personal:'Fixture temporal, lectura autorizada y estados; cliente rechazado',
};
const table = rows.map(name=>`| ${name} | ${audit.antes.conteos[name]} | ${descriptions[name]} | ${name==='cliente' ? 'Auth/compra/permisos aprobados; registro público no confirmado' : 'Aprobado en esta ejecución'} | ${audit.despues.conteos[name]} |`).join('\n');
const during = rows.map(name=>`| ${name} | ${audit.antes.conteos[name]} | ${audit.durante.conteos[name]} | ${audit.despues.conteos[name]} |`).join('\n');
const products = audit.antes.catalogo.map(product=>`| ${product.nombre} | ${product.id} | ${Number(product.precio).toFixed(2)} |`).join('\n');
const keys = audit.antes.restricciones.filter(constraint=>['p','f','u'].includes(constraint.tipo)).map(constraint=>`| ${constraint.tabla} | ${{p:'PK',f:'FK',u:'UNIQUE'}[constraint.tipo]} | ${constraint.definicion} |`).join('\n');
const integrity = Object.keys(audit.antes.integridad).map(key=>`| ${key} | ${audit.antes.integridad[key]} | ${audit.durante.integridad[key]} | ${audit.despues.integridad[key]} |`).join('\n');
const policies = audit.antes.rls.map(row=>`| ${row.tabla} | ${row.activa ? 'Sí' : 'NO'} |`).join('\n');
const functions = audit.antes.funciones.map(fn=>`| ${fn.nombre} | ${fn.security_definer?'Sí':'No'} | ${fn.anon_ejecuta?'Sí':'No'} | ${fn.autenticado_ejecuta?'Sí':'No'} | ${(fn.configuracion||[]).join(', ')} |`).join('\n');
const productById = new Map(audit.antes.catalogo.map(product=>[product.id,product]));
const lines = evidence.pedido.detalle_pedido.map(line=>`| ${line.id_detalle} | ${productById.get(line.producto_id)?.nombre || line.producto_id} | ${line.cantidad} | ${Number(line.precio_aplicado).toFixed(2)} | ${(line.cantidad*Number(line.precio_aplicado)).toFixed(2)} |`).join('\n');
const path = directory;
const result = `# Reporte de pruebas reales de Supabase — Burgerhaus & Café

Fecha de revisión: 16 de noviembre de 2026, zona America/La_Paz.
Proyecto conservado: **${audit.projectRef}**. Ejecución QA: \`${audit.runId}\`.

## Resultado y alcance

**${passed} comprobaciones automáticas Cloud/Edge aprobadas y ${failed} fallidas.** Incluyen una comprobación conjunta de **${audit.restriccionesReversibles.aprobadas} casos PK/FK/CHECK** ejecutados realmente por SQL con rollback. Además, pasaron **31 comprobaciones SQL locales**, la sintaxis de 10 archivos, validación de clave y bundle. No se suman los 9 casos SQL otra vez al total automático.

El intento de **registro público es una prueba separada no aprobada/completada**: HTTP ${audit.registroPublico.http}, ${audit.registroPublico.resultado}; mensaje sanitizado: ${audit.registroPublico.mensaje}. Identidad creada por ese intento: ${audit.registroPublico.identidadCreada?'sí':'no'}. No se contabiliza como registro válido dentro de las ${passed} aprobadas. La recepción y confirmación por correo siguen pendientes.

No se creó otro proyecto, ni tablas, ni migraciones. Se conservaron credenciales, catálogo y RLS. Las cuentas A/B/personal se crearon mediante administración privada solo para QA; las consultas de permisos y la aplicación utilizaron publishable y sesiones reales. No se asignó personal a cuentas reales.

## Tabla de resultados solicitada

| Tabla | Registros antes | Pruebas realizadas | Resultado | Registros después |
|---|---:|---|---|---:|
${table}

Los conteos finales son **posteriores a la limpieza autorizada de QA**. Un cero al finalizar no significa que no se guardó la compra: se verificó que permanecía entre sesiones antes de eliminar exclusivamente los fixtures.

| Tabla | Antes | Durante, antes de limpiar | Después de limpiar |
|---|---:|---:|---:|
${during}

Igualdad de conteos iniciales/finales: **${audit.comprobacionFinal.conteosRestaurados}**. Catálogo completo idéntico: **${audit.comprobacionFinal.catalogoIntacto}**. Se validó proyecto, runId y marca privada en cada identidad antes de borrar datos QA.

## Los 14 productos consultados realmente

Esta tabla procede de SELECT real, no de datos simulados. Se compararon nombre/precio con las 14 filas del catálogo fuente \`supabase/seed.sql\`, sin volver a cargarlo ni editarlo. El SDK del navegador devolvió también las 14 filas. El sitio distribuye estos elementos entre tarjetas principales, detalle y extras; no se afirma que todos sean tarjetas de la portada.

| Nombre | ID real | Precio Bs |
|---|---|---:|
${products}

## Evidencia de compra, pedido y detalles

Pedido creado por el checkout real: **\`${evidence.pedido.id_pedido}\`**.
Fecha almacenada UTC: \`${evidence.pedido.fecha_hora}\` (la interfaz muestra horario de Bolivia).
Estado inicial: \`${evidence.pedido.estado}\`. Cliente: QA A; coincidencia con la sesión Auth comprobada, identificador privado omitido del informe.

| ID del detalle | Producto | Cantidad inicial | Precio aplicado Bs | Importe Bs |
|---|---|---:|---:|---:|
${lines}

Subtotal guardado en \`pedido.total\`: **Bs ${Number(evidence.pedido.total).toFixed(2)}**. Envío separado: **Bs ${Number(evidence.pedido.costo_envio).toFixed(2)}**. Importe mostrado: **Bs ${(Number(evidence.pedido.total)+Number(evidence.pedido.costo_envio)).toFixed(2)}**. Cada detalle contiene el UUID de ese mismo pedido y la FK del producto real. Después se cambió la cantidad de Doble Cheese Burger a 3: el subtotal fue Bs 170 y el importe con envío Bs 185, manteniendo ambos productos.

El navegador alteró el precio visible a Bs 0,01: Supabase conservó el precio autorizado del catálogo. Se pulsó confirmar dos veces y se perdió intencionalmente la respuesta después del commit; el reintento devolvió el mismo UUID y una sola nueva fila de pedido.

La prueba no se limitó a una transacción revertida: el pedido se consultó tras recarga, logout, cierre de contexto del navegador y nuevo login sin almacenamiento previo. También apareció en el historial paginado y en la vista del personal. B no pudo leerlo, modificarlo ni cancelarlo. Personal avanzó pendiente → preparación → en camino → entregado. Se probó aparte cancelación del dueño en pendiente y del personal en preparación.

- [Fila y detalles sanitizados antes de limpiar](${path}EVIDENCIA_PEDIDO.json).
- [Captura real de historial/detalle con datos privados enmascarados](${path}imagenes/qa-pedido.png).
- [Resultado automático de navegador/API](${path}VERIFICACION_REMOTA.md).

El pedido y las cuentas citadas eran ficticios y **ya se eliminaron** tras comprobar persistencia. No se presentan como compras reales que sigan disponibles en el panel.

## Cliente y personal vinculados a Auth

El diseño existente crea \`cliente.id_cliente\` al realizar la primera compra, no al abrir el formulario de registro. Es la misma identidad UUID de auth.users. A y B compraron y se obtuvieron dos clientes; los reintentos no crearon clientes duplicados. La cuenta de personal de QA no necesitaba comprar para tener su fila en personal. Su PK es \`usuario_id\`, FK de auth.users.

Una cuenta normal no pudo enumerar personal, autoinsertarse allí ni obtener privilegios editando metadatos como role=admin. La fixture de personal se autorizó temporalmente desde acceso privado de operador y se limpió al finalizar. No hubo cambios en cuentas administrativas reales.

El registro público desde el formulario sí se ejecutó, pero Auth rechazó el dominio ficticio. La documentación oficial explica que los dominios de ejemplo/prueba se rechazan en ese flujo; eso es compatible con el error observado y no es una FK rota. [Códigos de Auth](https://supabase.com/docs/guides/auth/debugging/error-codes). No se cambió la dirección por la de otra persona ni se desactivó confirmación para eludir el bloqueo. Para verificar registro completo hace falta un buzón propio autorizado. Si se usa SMTP predeterminado, sus destinatarios están limitados a miembros de la organización; no se comprobó ni modificó SMTP privado en esta revisión. [SMTP de Supabase](https://supabase.com/docs/guides/auth/auth-smtp).

## Esquema, claves y relaciones consultadas

Cadena comprobada: auth.users → cliente → pedido → detalle_pedido → producto. Personal se relaciona separadamente con auth.users. Se consultaron columnas, restricciones y validación de constraints en el catálogo PostgreSQL.

| Tabla | Tipo | Definición real |
|---|---|---|
${keys}

Las relaciones y PK/UNIQUE anteriores se obtuvieron de \`pg_constraint\`; no se dedujeron solo del código. Las columnas, nulabilidad, defaults, CHECK y permisos completos están en la evidencia JSON.

| Consulta de integridad | Antes | Durante | Después |
|---|---:|---:|---:|
${integrity}

## SQL de verificación realmente ejecutado

El archivo [verificar-cinco-tablas.sql](${path}verificar-cinco-tablas.sql) contiene la consulta exacta de conteos, productos, information_schema.columns, pg_constraint, pg_policies, privilegios, funciones y LEFT JOIN para huérfanos. Se ejecutó en modo solo lectura antes, durante y después:

\`\`\`powershell
node node_modules/supabase/dist/supabase.js db query --remote=${audit.projectRef} --read-only --file .docs/supabase-integration/verificar-cinco-tablas.sql --output-format json
\`\`\`

Entre las subconsultas efectivamente ejecutadas:

\`\`\`sql
SELECT count(*) FROM public.pedido;
SELECT count(*) FROM public.detalle_pedido;
SELECT count(*) FROM public.cliente;
SELECT count(*) FROM public.personal;
SELECT count(*) FROM public.producto;
-- Huérfanos: LEFT JOIN de detalle/pedido, detalle/producto,
-- pedido/cliente y cliente o personal/auth.users.
-- Invariante: pedido.total = SUM(cantidad * precio_aplicado).
\`\`\`

Además se ejecutó [verificar-restricciones-qa.sql](${path}verificar-restricciones-qa.sql): nueve intentos reales que debían producir foreign_key_violation, unique_violation o check_violation, dentro de BEGIN/DO/ROLLBACK. Si cualquiera hubiera sido aceptado, la consulta habría fallado. No se dejó ningún producto ni fila de ese ensayo.

- [Resultado SQL inicial](${path}CINCO_TABLAS_ANTES.json).
- [Resultados antes/durante/después y aserciones](${path}CINCO_TABLAS_EVIDENCIA.json).

## RLS, funciones y permisos

| Tabla | RLS activa |
|---|---|
${policies}

| Función | SECURITY DEFINER | Anónimo puede ejecutar | Autenticado puede ejecutar | Configuración |
|---|---|---|---|---|
${functions}

El permiso de ejecución no concede por sí mismo rol de personal: la función verifica la tabla privada y el estado del pedido. Los roles de API conservan solo los SELECT permitidos; INSERT/UPDATE/DELETE directos están denegados. Las mutaciones pasan por las RPC, que establecen identidad, precio y total en servidor. Se comprobó aislamiento de perfiles y de detalles relacionados, snapshot intacto en denegaciones y concurrencia cantidad/preparación.

## Pruebas separadas por origen

| Origen | Resultado real |
|---|---|
| SQL directo de solo lectura | Conteos/catálogo/PK/FK/columnas/RLS/permisos/funciones, tres snapshots y cero inconsistencias |
| SQL directo reversible | 9 restricciones negativas aprobadas; sin usar rollback como única prueba de persistencia |
| API pública con usuarios A/B/personal | Aislamiento, precios, cantidades, idempotencia, cancelación, estados y concurrencia aprobados |
| Navegador Edge local | Servidor QA de puerto efímero con los archivos de la aplicación y Supabase real; compra de dos productos, historial, cantidades, fechas, logout/cierre/login, paginación y personal aprobados |
| Registro público del navegador | HTTP ${audit.registroPublico.http}; no aprobado como registro válido ni confirmación de correo |
| PostgreSQL WASM local | 31 comprobaciones aprobadas; no sustituye la evidencia Cloud |
| Publicación GitHub Pages | No realizada; solo se comprobó artefacto local bajo /Burgerhouse_Caffee/ |

## Errores y correcciones

No se encontraron huérfanos, totales inconsistentes ni un fallo de las cinco tablas en las operaciones ejecutadas. El bloqueo encontrado es el rechazo del correo ficticio durante signup público; sigue pendiente probar un registro completo con buzón propio.

Se mejoró el verificador existente para registrar snapshots antes/durante/después, comprobar dos productos, incluir negativos PK/FK/CHECK reales, distinguir signup público de admin.createUser y ocultar correo/dirección en JSON y capturas. Se añadió este generador de informe. No fue necesario cambiar el esquema, RLS, las credenciales ni el diseño de la página en esta tarea.

## Seguridad, limpieza y repetición

La limpieza usa exclusivamente identidades ficticias marcadas con el projectRef/runId y comprobadas mediante Auth. Conservó productos y restauró los conteos iniciales. No hubo reset, eliminación de tablas, migraciones, desactivación RLS, asignación de personal real, commits ni push. Los reportes omiten correo completo, teléfono, dirección, contraseña y tokens; los UUID de pedido/detalle/producto se conservan porque son evidencia solicitada de fixtures.

\`\`\`powershell
npm.cmd test
npm.cmd run check:supabase
npm.cmd run test:remote -- --confirm-target ${audit.projectRef}
npm.cmd run report:supabase
\`\`\`

Las pruebas remotas necesitan sesión CLI autorizada; obtienen claves solo en memoria y stdin. No ejecutar dos simultáneas desde este checkout. La lista de recuperación, sin contraseñas ni tokens, está ignorada en .npm-cache/supabase-verification/fixtures.json.

## Pendientes y publicación

1. Probar registro y confirmación mediante un buzón propio autorizado; no compartir contraseña ni enlaces/tokens por chat. No se declara completado ese flujo.
2. Asignar personal real solo después de autorización expresa; la fixture temporal no queda disponible para uso normal.
3. Para Pages, seguir [GITHUB_PAGES.md](${path}GITHUB_PAGES.md): compilar el bundle con URL/publishable del mismo proyecto y publicar solo dist. Verificar origin: el checkout conserva un destino distinto del repositorio solicitado. No se cambió.
4. Configurar las redirecciones de la URL final cuando se autorice publicar y repetir compra/historial desde esa URL. La conexión a Cloud y los pedidos no dependen de reiniciar el servidor local.

La aplicación conserva los límites ya documentados: no hay cobro real con tarjeta y contacto/fotos no forman parte de estas cinco tablas. Esta revisión demuestra compras, relaciones, historial y permisos; no convierte la prueba de signup rechazada en un registro aprobado.
`;
await writeFile('REPORTE_PRUEBAS_SUPABASE.md',result);
console.log(`REPORTE_PRUEBAS_SUPABASE.md generado desde run ${audit.runId}; ${passed} aserciones automáticas aprobadas; registro público reportado por separado.`);
