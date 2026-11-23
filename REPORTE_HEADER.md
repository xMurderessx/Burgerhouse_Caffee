# Header de Burgerhaus & Café — revisión del 17 de noviembre de 2026

Se eliminó únicamente el acceso de login del menú y la inserción automática que lo duplicaba en app.js. El acceso derecho continúa abriendo Usuario/login.html. En páginas secundarias, donde ese acceso dependía del enlace eliminado, se presenta en el área de usuario del extremo derecho.

Se conservan las secciones y rutas existentes de cada página, incluido Contacto donde ya estaba. Inicio se dirige al index real; se corrigieron enlaces antiguos a #home, que no existe en ese documento. Sobre Nosotros conserva su destino #redes-sociales. Historial conserva Rastreo de pedido/rastreo.html.

Se unificó el diseño mediante la lógica compartida de app.js y reglas CSS limitadas a .header: fondo oscuro, iconos claros, naranja al hover/selección, espaciado uniforme, contador naranja, foco visible, aria-label, texto para lector de pantalla y tooltips. En móvil, el desplegable conserva las opciones y el login derecho permanece visible. Se usa Font Awesome Free 6.5.1 local; los siete nombres solicitados existen en su CSS.

El botón de sesión autenticada conserva su acción existente de cerrar sesión; se representa con el icono de usuario y el nombre accesible Cerrar sesión. No se modificaron Supabase Auth, cliente/API, carrito, checkout, historial, esquema ni credenciales. No hubo commits, push ni publicación.

## Pruebas ejecutadas

- Se ejecutó npm.cmd start; el puerto 3000 ya estaba ocupado por el servidor existente y se reutilizó sin detenerlo.
- node scripts/test-header.mjs: 27 combinaciones aprobadas, 0 fallidas (9 páginas × 1440/768/390 px).
- En cada combinación: sin enlace de login duplicado, login derecho visible, iconos y fuente disponibles, aria-label/title presentes, foco visible de teclado, menú móvil, ausencia de solapamiento/desbordamiento, carrito y modo oscuro funcionales, sin errores JavaScript detectados.
- Se verificaron por HTTP los destinos de los enlaces y la existencia de sus anclas. En Inicio se pulsó el acceso derecho y se comprobó la navegación a login; se añadió/retiró un producto y se verificó el contador.
- npm.cmd run check:supabase: SDK y clave pública aceptados, catálogo disponible y visitante sin pedidos privados. Solo lectura: no se crearon cuentas ni pedidos.
- node --check y git diff --check: correctos. Las advertencias de conversión LF/CRLF de Git no son fallos del código.

La sesión de una cuenta real autenticada y un pedido privado no se ejercieron nuevamente en esta revisión de presentación. Se conservó el manejador de logout y la integración previamente comprobada; no se sustituye esa limitación por una prueba simulada.

## Evidencia

- [Resultado por página y tamaño](.docs/supabase-integration/PRUEBAS_HEADER.json).
- [Header final escritorio](.docs/supabase-integration/imagenes/header-despues-1440.png).
- [Header final tablet](.docs/supabase-integration/imagenes/header-despues-768.png).
- [Header final móvil con menú abierto](.docs/supabase-integration/imagenes/header-despues-390.png).
- [Captura anterior de escritorio conservada](.docs/supabase-integration/imagenes/header-antes-escritorio.png).
- [Captura anterior de móvil conservada](.docs/supabase-integration/imagenes/header-antes-movil.png).

Las capturas anteriores proceden de la revisión previa guardada en el proyecto. Las nuevas se tomaron sobre el servidor local actual. Se bloquearon recursos externos durante QA; CSS, Font Awesome y Supabase conservaron sus orígenes reales.

## Archivos de esta revisión

app.js; styles.css; index.html y los ocho HTML de Menú, Usuario, Contacto y Rastreo; scripts/test-header.mjs; este informe y las capturas/resultados. Los cambios HTML eliminan los enlaces de login del menú y corrigen las rutas de Inicio; la presentación uniforme y las acciones se reutilizan desde app.js.

Comprobación adicional final: se pulsaron Inicio, Menú, Sobre Nosotros e Historial en el navegador. Las rutas correctas abrieron y el historial mostró la exigencia de sesión real. El indicador naranja aria-current se actualiza al cambiar el hash de sección. Estas cuatro interacciones pasaron sin realizar escrituras en Cloud.
