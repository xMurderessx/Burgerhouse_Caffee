# Verificación remota

Proyecto: bioaxsjlbfhsgpwtuoqb. Ejecución: f4352dc4-718f-4431-ab41-7a0d2d6d5e79.

88 comprobaciones automáticas pasaron; 0 fallaron. El registro público se informa por separado y no se presenta como confirmado.

- API pública con sesiones A/B/personal: permisos, precios, total, reintento, snapshots y concurrencia verificados.
- Registro público pendiente: no se llama a signup ni se consume cuota de correo; las identidades QA se crean por administración privada.
- Edge headless: login real, checkout, cambio de cantidad, recarga, rechazo de B, transiciones de personal y cancelación persistente verificados.
- Artefacto dist servido localmente bajo /Burgerhouse_Caffee/: login y consulta del mismo pedido remoto correctos. Esto no es un despliegue GitHub Pages.
- También: precios alterados, doble clic, pérdida de respuesta/reintento, fechas, paginación y logout/cierre/nuevo login verificados. Evidencia de fila real: EVIDENCIA_PEDIDO.json.
- Limpieza completada: únicamente usuarios y registros ficticios de esta ejecución. Catálogo conservado.

La recepción de correo real y la publicación GitHub Pages no se prueban aquí. Las peticiones a Supabase son reales; las imágenes externas se sustituyen solo durante QA.
