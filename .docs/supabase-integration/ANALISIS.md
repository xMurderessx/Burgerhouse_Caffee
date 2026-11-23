# Análisis del modelo y alcance

Fuente: [PDF original](../ER-CRUD/ER-CRUD.pdf), 15 páginas, 3 469 718 bytes. Se conservó el original y se extrajo [texto por página con imágenes](PDF_EXTRAIDO.md). Se revisaron visualmente las páginas 7 (ER) y 9 (permisos). Las demás páginas se extrajeron como texto y se renderizaron para consulta.

## Fuente y correspondencia

El PDF describe otra implementación React (`src/App.jsx`, `Overlays.jsx`); este repositorio contiene HTML/CSS/JavaScript sin framework. No se trasladan archivos React ni entidades de Jardines del Cerro: es un caso comparativo.

| Página | Entidad / operación | Flujo de este repositorio | Verificación requerida |
| --- | --- | --- | --- |
| 7, 8 | Cliente: identidad autenticada | `Usuario/login.js`, Supabase Auth | Registro/login reales, sesión y aislamiento |
| 7 | Producto: consulta de nombre/precio | tarjetas de `index.html`, `Menú/*.html` | Catálogo remoto; precio autorizado por servidor |
| 7–10 | Pedido y detalle: crear | checkout en `app.js` | Reconsultar pedido y líneas; total calculado en servidor |
| 9, 11 | Pedido y detalle: consultar propios | `Rastreo de pedido/rastreo.js` | A ve sus datos; B y anónimo no los ven |
| 8, 12, 13 | Detalle: modificar cantidad | seguimiento del pedido pendiente | Bloqueo de fila padre, total y líneas atómicos |
| 9 | Pedido: cancelar pendiente | seguimiento | Cancelado conserva datos; preparación/entregado/cancelado rechazados |
| 9 | Pedido: DELETE prohibido | Sin botón de borrado | Sin privilegios DELETE para clientes |
| 11 | Total, propietario, precio, estado arbitrario | Sin edición directa | DML directo denegado, snapshot intacto |

## Modelo propuesto: decisiones de implementación

El PDF no fija tipos, nulabilidad ni acciones FK. Las siguientes son decisiones técnicas, no transcripción literal.

| Tabla | Columnas y restricciones |
| --- | --- |
| `cliente` | `id_cliente uuid PK REFERENCES auth.users(id) ON DELETE RESTRICT`, sin otro identificador editable. Se registra al crear el primer pedido con la sesión real. |
| `producto` | `id_producto uuid PK DEFAULT gen_random_uuid()`, `nombre text NOT NULL UNIQUE` no vacío, `precio_catalogo numeric(12,2) NOT NULL CHECK >= 0`. |
| `pedido` | `id_pedido uuid PK DEFAULT gen_random_uuid()`, `cliente_id uuid NOT NULL FK cliente RESTRICT`, `fecha_hora timestamptz NOT NULL DEFAULT now()`, `estado text NOT NULL DEFAULT pendiente` limitado a pendiente/preparacion/en_camino/entregado/cancelado, `total numeric(12,2) NOT NULL DEFAULT 0 CHECK >= 0`. |
| `detalle_pedido` | `id_detalle uuid PK DEFAULT gen_random_uuid()`, `pedido_id uuid NOT NULL FK pedido RESTRICT`, `producto_id uuid NOT NULL FK producto RESTRICT`, `cantidad integer NOT NULL CHECK 1..100`, `precio_aplicado numeric(12,2) NOT NULL CHECK >= 0`, UNIQUE(pedido_id, producto_id). |

Relaciones (p.7): cliente 1:N pedido, pedido 1:N detalle, producto 1:N detalle. Cada pedido creado contiene 1..100 líneas. Índices en FK de pedido/cliente y detalle/producto; UNIQUE cubre detalle/pedido. No se habilitan borrados en cascada: se preserva el historial.

Extensiones mínimas para el checkout existente: dirección, método de entrega (delivery/pickup), método de pago (cash/card), costo_envio y request_id por cliente para evitar pedidos duplicados ante reintentos. No se procesa ni almacena información de tarjeta. El servidor fija envío Bs 15 o 0 según retiro. `pedido.total` conserva la invariante exacta del PDF (solo suma de líneas); el cobro mostrado suma el envío por separado. No se incorpora el impuesto decorativo de algunas páginas: no tiene cálculo ni requisito en el PDF.

Los extras existentes se representan como productos separados con precio de catálogo, en vez de aceptar importes o nombres de extras como autoridad del navegador. Las semillas se derivan del menú del repositorio; no se usan precios ilustrativos Bs 30/Bs 12 del PDF (p.10).

## Acceso y atomicidad

- Público: SELECT del catálogo, sin escritura.
- Autenticado: SELECT de su identidad, pedidos y detalles. Las políticas de detalle comprueban el dueño del pedido padre.
- Crear, cambiar cantidad y cancelar: RPC con identidad `auth.uid()`, búsqueda fija, validación de entradas y sin parámetros para dueño, precio o total. Sin privilegios directos INSERT/UPDATE/DELETE en tablas para los roles de API.
- Cambio de cantidad y cancelación bloquean `pedido FOR UPDATE` antes de validar estado; líneas y total se actualizan dentro de la misma transacción. El precio aplicado se conserva.
- Personal: el propietario confirmó consulta global, transición pendiente → preparación → en camino → entregado y cancelación en pendiente o preparación. La segunda migración implementa `personal`, políticas de lectura y `cambiar_estado_personal`. Solo un operador de confianza con acceso privado al servidor puede insertar una identidad en `personal`; los usuarios de API no tienen privilegios sobre esa tabla. El cliente sin ese rol no puede cambiar a preparación/entregado ni cancelar en preparación.
- Auth de usuarios es necesario por la titularidad. Se conserva la confirmación de correo por defecto; registro sin sesión informa que debe confirmar su correo. No se altera remotamente `config.toml` ni se desactiva confirmación.

## Fuera del modelo y bloqueos

Contacto y subida de fotografías no aparecen como entidades del modelo: no se inventa una tabla/bucket de reportes. Se documenta que ese formulario sigue siendo demostrativo.

La cuenta inicialmente no tenía organizaciones ni proyectos. Se resolvió desde CLI creando la organización `burgerhaus-cafe` (`mfffddlbsuravidkprnd`) y el proyecto del mismo nombre (`bioaxsjlbfhsgpwtuoqb`), región `sa-east-1`. Supabase usa Free como plan predeterminado; no se solicitó actualización ni servicio de pago. La CLI confirmó `ACTIVE_HEALTHY`, se verificó la referencia en `.temp/project-ref` y se comprobó que el esquema público estaba vacío antes de aplicar SQL.

Se aplicaron las dos migraciones y la semilla explícita con `db push --remote --skip-vault --include-seed --yes`; `migration list --remote` confirmó ambas versiones. El catálogo contiene 14 productos. `.env.local` contiene URL y publishable reales, y `build:supabase`/`check:supabase` pasaron. La contraseña de la base se generó y guardó cifrada con DPAPI en el directorio personal `.supabase`, fuera del repositorio. No se imprime ni se añade al frontend.

El propietario eligió ejecución local: http://127.0.0.1:3000. Se aplicaron Site URL y redirecciones locales con configuración parcial revisada; las demás opciones remotas se conservaron. La recepción de un correo real requiere acceso al buzón y queda pendiente; las pruebas usan identidades ficticias confirmadas mediante administración privada, pero ejercen RLS con sesiones públicas reales A/B/personal.

Las verificaciones locales no equivalen a aplicar SQL en Supabase Cloud ni a comprobar RLS con dos usuarios reales. La verificación remota ya se ejecutó con acceso real; consultar el informe actualizado para distinguir los resultados de ambos entornos.

## Implementación preparada y evidencia local

- `supabase/migrations/20261116230000_pedidos.sql`: modelo, RLS y tres RPC de cliente. `20261116230100_personal.sql`: política de personal confirmada.
- `supabase/seed.sql`: 14 productos/extras, derivados del HTML por `generar-catalogo.mjs`, repetibles por nombre sin actualizar precios existentes. No hay catálogo de bebidas/acompañamientos en el código original; se muestra estado vacío en esas rutas.
- `lib/supabase-api.js`: consultas y RPC centralizados; consulta posterior a las mutaciones, verificación de cantidad/estado y UUID de reintento por usuario. El precio del carrito no se envía al servidor.
- `app.js`: checkout remoto y navegación al UUID real; carrito local conservado para continuar después del login, precios de tarjetas actualizados por catálogo. El carrito previo al pedido sigue siendo un borrador local. La página de detalle admite extras de catálogo; quitar ingredientes queda explícitamente bloqueado porque no existe esa información en el modelo.
- `Usuario/login.js`: Supabase Auth; se elimina el login simulado y no se usan metadatos de usuario como autorización de personal.
- `Rastreo de pedido/rastreo.js`: consultas, historial paginado (20 por página, orden fecha/UUID), cantidades, cancelación y controles de personal. Elimina temporizador, cliente y pedido ficticios; no simula entrega.
- `verificar-sql.mjs`: 31 comprobaciones correctas con PostgreSQL WASM y roles anon/authenticated, tres identidades simuladas. Incluye repetibilidad de semillas, reintento de creación, RLS, snapshot A/B intacto, DML y autoasignación denegados, actualización de total, cancelación y transiciones. No conecta a Supabase ni usa `service_role`; no prueba Auth real, concurrencia entre conexiones ni persistencia remota.
- Sintaxis JavaScript, `git diff --check`, compilación con URL/clave reales y comprobación pública Cloud verificados. Ver [evidencia de verificación remota](VERIFICACION_REMOTA.md) para las pruebas autenticadas y de navegador y su resultado; las redirecciones locales ya están aplicadas; solo la recepción/confirmación en un buzón real queda pendiente. Se completaron 38 comprobaciones finales Cloud/Edge y se limpiaron las identidades y pedidos ficticios.

Referencia de comandos: [CLI oficial](https://supabase.com/docs/reference/cli/introduction).

## Revisión del historial y administración

La API conserva RLS existente y agrega paginaPedidos, con límite 20 y orden estable fecha_hora/id_pedido. La interfaz muestra fecha/hora Bolivia, UUID, unidades, estado e importe; la presentación de personal identifica el acceso global permitido. No se cambió el esquema ni se repitieron migraciones.

La revisión actual completó 57 comprobaciones reales y 31 SQL locales. Incluye historial en dos páginas, reintento con respuesta perdida, cierre de sesión/contexto, precio alterado y comprobación del artefacto bajo la subruta del repositorio correcto. Ver INFORME_VERIFICACION.md, VERIFICACION_REMOTA.md y EVIDENCIA_PEDIDO.json. Las fixtures de la revisión se eliminaron, conservando el catálogo. La publicación real y el correo real siguen como verificaciones manuales pendientes.
## Evidencia adicional de las cinco tablas

La auditoría 6d45a3e0-dd00-4a3f-b6f6-1346f0a8eecc comprobó directamente PK/FK/UNIQUE/CHECK, columnas, RLS y permisos en Cloud, además del flujo cliente→pedido→dos detalles→dos productos. No se cambió el modelo. Los seis indicadores de huérfanos/totales inconsistentes dieron cero antes/durante/después. Las funciones y roles existentes permitieron compras, aislamiento y personal QA sin cuentas reales de administrador.

El informe raíz [REPORTE_PRUEBAS_SUPABASE.md](../../REPORTE_PRUEBAS_SUPABASE.md) es la referencia actual: 68 aserciones automáticas aprobadas y 31 SQL locales. Distingue explícitamente el registro público rechazado HTTP 400 de las identidades QA creadas por administración. Las capturas e inserciones documentadas son de fixtures ya limpiadas y no contienen correo completo, teléfono, dirección ni tokens.
