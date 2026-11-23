# Reporte funcional Burgerhaus & Café

Fecha: 17 de noviembre de 2026 (America/La_Paz).
Proyecto conservado: bioaxsjlbfhsgpwtuoqb. Aplicación: http://127.0.0.1:3000.
Ejecución Cloud: 811ff658-1440-49f4-b6b4-6511f499e734.

## Resultado verificado

- 85 comprobaciones Cloud/Edge aprobadas; 0 fallidas en la ejecución final.
- 27 revisiones de páginas aprobadas; 0 fallidas: nueve rutas en 1440, 768 y 390 px.
- 31 comprobaciones PostgreSQL WASM y cuatro pruebas del cálculo de minutos aprobadas.
- Sintaxis, build real, artefacto Pages y git diff --check verificados.
- El registro público se ensayó aparte: HTTP 400, bloqueado por Auth. No equivale a registro confirmado. No se verificó recepción de correo real.

No se reconstruyó el sitio, no se creó otro proyecto ni tablas duplicadas. Se conservaron colores, tipografías, catálogo, UUID, funciones de compra y permisos. Se aplicó una migración aditiva revisada, sin reset ni pérdida de datos. No hubo commits, push ni despliegues.

## Funcionalidades y errores corregidos

| Área | Resultado |
|---|---|
| Inicio y nueve páginas | HTTP 200, sin errores JS detectados en las 27 combinaciones de ruta/tamaño |
| Carrito en páginas secundarias | Se corrigieron IDs incompatibles cart-icon/cart-toggle-btn y badge; control accesible con teclado |
| Navegación móvil | Menú abre/cierra con aria-expanded; se añadieron enlaces móviles a login e historial donde faltaban |
| Modo oscuro | Alternancia comprobada en las nueve páginas; preferencia conservada en localStorage, sin contraseñas |
| Scripts inexistentes | Se retiraron referencias locales a scripts ausentes; no se eliminó lógica existente |
| Imágenes | Respaldo SVG local sin bucle de onerror; probado bloqueando imágenes externas. No se afirma disponibilidad permanente de Unsplash |
| Iconos | Font Awesome Free 6.5.1 uniforme, CSS y fuentes locales, licencia incluida; sin depender de CDN |
| Login | Flujo real, contraseña inválida rechazada, persistencia, logout y sesión entre páginas comprobados |
| Registro | Campos requeridos y mensajes existentes; signup real rechazó el dominio ficticio. Confirmación de buzón real pendiente |
| Recuperación | Solicitud por resetPasswordForEmail, pantalla de nueva contraseña y updateUser con sesión real; redirecciones locales aplicadas |
| Compra | Dos productos, extras, cantidad, eliminar, dirección, entrega/retiro y precios de servidor; doble clic y reintento sin duplicación |
| Código | BH + UUID completo sin guiones, generado y UNIQUE en PostgreSQL, visible en seguimiento/historial/personal y copiable |
| Minutos | Estimaciones persistentes por personal; actualización cada 10 s; demora sin valores negativos ni cambio automático de estado |
| Seguimiento | Consulta cada 30 s solo con página visible, pedido activo y sin otra operación; se limpia al salir |
| Historial | Supabase real, dos productos, fechas Bolivia, cantidades, total, código y estimación; persiste entre sesiones |
| Personal | Tabla privada y RPC vigentes; asigna estimación, consulta y avanza estados; cliente no puede asignar minutos ni privilegios |
| Contacto | Se eliminó la confirmación falsa de envío. Conserva el texto e informa que falta canal oficial; envío pendiente |

Bebidas y acompañamientos muestran estado vacío porque el catálogo autorizado no contiene esos productos. No se inventaron nombres/precios ni se modificaron los 14 existentes. Los enlaces de privacidad, términos y redes sin destino real se identifican como no disponibles y no simulan navegación. Quitar ingredientes sigue fuera del modelo y no se presenta como un pedido guardado.

## Código real y evidencia de compra

- Pedido UUID: e9e3f18e-55fa-4fe4-a9dd-4335086997a7.
- Código persistente: **BH-E9E3F18E55FA4FE4A9DD4335086997A7**.
- Subtotal inicial real: Bs 125; envío: Bs 15.
- Dos líneas: 2 × Doble Cheese Burger (Bs 45) y 1 × Hamburguesa Clásica (Bs 35): importe inicial Bs 140.
- Al cambiar la primera cantidad a 3, el importe fue Bs 185. Se reconsultó tras recarga, logout, cierre del contexto y login nuevo.
- El mismo código resolvió al mismo UUID en la API. El portapapeles devolvió exactamente el código mostrado.
- Las cuentas A/B/personal se crearon por administración privada exclusivamente para QA; los permisos se probaron con publishable y sesiones de usuario, no con service_role como cliente.
- El catálogo quedó idéntico. Antes/después: {"cliente":0,"detalle_pedido":0,"pedido":0,"personal":0,"producto":14} → {"cliente":0,"detalle_pedido":0,"pedido":0,"personal":0,"producto":14}.
- Los pedidos de prueba ya se limpiaron después de verificar persistencia; no se presentan como compras reales permanentes.

[Evidencia de fila y detalles sanitizada](.docs/supabase-integration/EVIDENCIA_PEDIDO.json).
[Resultado Cloud y navegador](.docs/supabase-integration/VERIFICACION_REMOTA.md).
[Conteos, esquema, RLS y aserciones](.docs/supabase-integration/CINCO_TABLAS_EVIDENCIA.json).
[Captura del pedido autenticado con estimación e historial](.docs/supabase-integration/imagenes/qa-pedido.png).

## Estimaciones: qué es real y qué queda por definir

La migración 20261117003000_codigo_estimaciones.sql añadió codigo generado, restricción UNIQUE, preparacion_minutos, transporte_minutos, estimada_para, estimacion_asignada_en y estimacion_asignada_por. La función estimar_pedido valida personal, bloquea el pedido, rechaza estados finales y minutos fuera de rango. Para retiro exige transporte cero. Registra el último operador y fecha de asignación; no se implementó un historial completo de revisiones de tiempos.

No existen reglas del negocio para fijar tiempos automáticos al comprar. Por eso los pedidos sin estimación muestran «pendiente del personal». Personal asigna minutos explícitos por pedido. Los valores 20+25 y 15+20 usados en QA fueron datos ficticios de prueba, **no plazos predeterminados del restaurante**. Para automatizar la estimación inicial falta que el propietario defina sus reglas; la URL del backend no aporta esos tiempos.

El objetivo se calcula desde la asignación y se guarda en UTC. Al volver a entrar, los minutos se reconstruyen con esa misma fecha. Si se supera, se informa demora; no se marca entregado. Entregado/cancelado detienen la cuenta regresiva y las consultas periódicas. Se comprobó una actualización real pendiente → preparación mediante el polling, sin recargar ni adelantar por reloj.

## Recuperación y registro: límites de la evidencia

Se generó privadamente un token recovery para una cuenta QA. El navegador lo verificó con Supabase, actualizó la contraseña, cerró sesión y volvió a ingresar con la contraseña nueva. Esto comprueba la sesión de recuperación y el formulario; **no demuestra entrega de correo**. Nunca se escribió ni mostró el token/contraseña en archivos o informes.

Se agregaron únicamente las redirecciones locales de Usuario/login.html?recovery=1, conservando las existentes y sin desactivar confirmación/MFA. Config diff posterior: cero actualizaciones declaradas pendientes. El registro público ficticio fue rechazado HTTP 400; hace falta un buzón propio permitido para verificar recepción/confirmación. No se forzó el alta pública desactivando seguridad. Fuentes: [recuperación](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail), [errores Auth](https://supabase.com/docs/guides/auth/debugging/error-codes).

## Iconos y dispositivos

Se distribuye Font Awesome Free 6.5.1 instalado desde el paquete oficial, con LICENSE.txt, CSS y webfonts. El servidor permite los MIME de fuentes; el build de Pages copia los mismos assets. Los nombres utilizados se contrastaron con los selectores de ese paquete, excluyendo modificadores como fa-lg; sin selectores faltantes. Los iconos decorativos tienen aria-hidden y los controles conservan sus nombres accesibles. Fuentes oficiales: [paquetes](https://docs.fontawesome.com/web/setup/packages), [alojamiento propio](https://docs.fontawesome.com/web/setup/host-yourself/webfonts).

Las 27 combinaciones de nueve páginas y tres tamaños pasaron: fuentes cargadas, imágenes con respaldo, sin desbordamiento horizontal, menú móvil y alternancia de tema. La revisión Cloud adicional comprobó encabezado autenticado a 390 px. Las capturas bloquean Google Fonts e imágenes externas para probar resiliencia; los estilos locales, Font Awesome y las consultas Supabase son reales. No es una certificación de accesibilidad completa ni de otros navegadores/dispositivos físicos.

- [Resultados de páginas](.docs/supabase-integration/PRUEBAS_PAGINAS.json).
- [Validación de iconos](.docs/supabase-integration/PRUEBA_ICONOS.json).
- [Inicio móvil](.docs/supabase-integration/imagenes/ui-390-inicio.png).
- [Login móvil](.docs/supabase-integration/imagenes/ui-390-login.png).
- [Rastreo móvil sin autenticación](.docs/supabase-integration/imagenes/ui-390-rastreo.png).
- También se guardaron capturas de inicio/login/rastreo a 768 y 1440 px en la misma carpeta.

## Archivos modificados y repetición

Aplicación: app.js, styles.css, HTML de las nueve páginas, Usuario/login.js, Contacto/contacto.js, Rastreo de pedido/rastreo.js y CSS. Cliente central: lib/supabase-api.js y lib/order-time.js. Infraestructura local: scripts/serve.mjs, prepare-icons.mjs, build-supabase.mjs y build-pages.mjs. Pruebas: test-local.mjs, test-pages.mjs y verificar-remoto.mjs. Dependencias/lock: Font Awesome Free. Base: una migración aditiva; configuración parcial Auth: solo redirecciones locales de recuperación.

Comandos:

    npm.cmd start
    npm.cmd test
    npm.cmd run test:pages
    npm.cmd run check:supabase
    npm.cmd run test:remote -- --confirm-target bioaxsjlbfhsgpwtuoqb
    npm.cmd run build:pages

Las pruebas remotas crean fixtures marcadas y las limpian por proyecto/runId. No ejecutar dos simultáneas. Se verificó cleaned:true al finalizar. No se alteraron roles reales ni se borraron datos ajenos. No hubo pagos reales ni servicios de pago activados.

## Pendientes indispensables y Pages

1. Definir minutos/reglas reales de preparación y transporte para estimación automática inicial. Hasta entonces se usa asignación por personal y mensaje pendiente.
2. Proporcionar correo/canal oficial de soporte para conectar Contacto; actualmente no envía. Configurar destinos reales de redes/privacidad/términos.
3. Validar registro y recepción de recuperación con buzón propio autorizado. No pegar tokens, contraseñas ni correos privados en el reporte.
4. Autorizar la cuenta real de personal cuando corresponda; no se asignó ninguna.
5. Aportar catálogo autorizado de bebidas/acompañamientos si se desea poblar esas secciones.
6. Para Pages: publicar solo dist, compilar con URL/publishable del mismo proyecto y agregar redirecciones públicas de recuperación y confirmación cuando se confirme la URL final. No copiar configuración de init completa.
7. Origin aún debe revisarse antes de publicar: el checkout tenía VaditKiller/Burgerhouse-Caf-, distinto de xMurderessx/Burgerhouse_Caffee. No se cambió. Ver [guía Pages](.docs/supabase-integration/GITHUB_PAGES.md). Se probó login/historial del artefacto bajo /Burgerhouse_Caffee/ localmente, no un despliegue real.

El sitio y los flujos comprobados están disponibles localmente. **No se declara toda la solicitud completada** mientras falten el canal de Contacto, tiempos predeterminados del negocio, registro/correo real y configuración final de publicación.
