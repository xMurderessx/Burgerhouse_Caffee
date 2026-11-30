# Burgerhaus & Café

Aplicación HTML, CSS y JavaScript con Supabase: catálogo remoto, carrito, compra como invitado, historial y administración de pedidos por personal autorizado.

## Ejecutar localmente

Requiere Node.js 24 y npm. En PowerShell utiliza `npm.cmd` si la política de ejecución bloquea `npm.ps1`.

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
```

Configura en `.env.local` la URL del proyecto y su clave **publishable**. No utilices claves secretas ni `service_role`. Después:

```powershell
npm.cmd start
```

Abre http://127.0.0.1:3000. El build genera el cliente oficial; no abras el HTML mediante `file://`.

## Comportamiento actual

- La compra no exige registro, correo ni contraseña. Supabase crea una identidad invitada al confirmar y el trigger existente la vincula a `cliente`.
- La RPC guarda `pedido` y `detalle_pedido` en una transacción; determina precios y totales en servidor.
- RLS protege los datos por usuario. El personal se autoriza exclusivamente desde acceso privado del operador.
- El historial invitado depende de conservar la sesión del navegador. Los pedidos permanecen en Supabase aunque se pierda esa sesión.
- `/Usuario/login.html` sigue disponible para cuentas existentes y personal. Confirm Email está desactivado durante esta fase de desarrollo; los correos de cuentas nuevas no acreditan propiedad.

No aplicar las migraciones iniciales sobre una base existente sin revisar su historial y esquema. Los cambios remotos de Auth ya efectuados están documentados; clonar el repositorio no los aplica automáticamente.

## Comprobaciones

```powershell
npm.cmd test
npm.cmd run check:supabase
npm.cmd run build:pages
```

`test` es local. `check:supabase` consulta el remoto sin modificarlo. `build:pages` genera `dist` sin publicar. Las pruebas remotas con cuentas/pedidos QA requieren autorización del operador; crean y limpian exclusivamente sus fixtures y no deben ejecutarse como una comprobación inocua de solo lectura.

Guías: [compras como invitado](COMPRAS_INVITADO_20261123.md), [configuración](SUPABASE_SETUP.md), [auditoría funcional](AUDITORIA_FUNCIONAL_20261123.md), [recuperación](INFORME_RECUPERACION_20261123.md).

## Publicación en GitHub Pages

El workflow `.github/workflows/pages.yml` ejecuta las pruebas, compila el cliente Supabase y publica únicamente `dist`. GitHub Pages debe usar **GitHub Actions**, porque publicar directamente la raíz de `main` omite el cliente generado que está excluido de Git.

Variables del repositorio (Settings → Secrets and variables → Actions → Variables): `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`. Ambas son públicas; nunca introducir claves administrativas. La configuración de `.env.local` sirve para desarrollo y no se sube a GitHub. Estas variables y Pages quedaron configurados el 30 de noviembre de 2026.

La migración `20261130000100_contacto_pedido.sql`, ya aplicada en este proyecto, agrega contacto por pedido y la RPC transaccional `crear_pedido_contacto`. Mantiene RLS y la consulta de precios en servidor. Por compatibilidad con el esquema existente, `pedido.total` representa productos; `costo_envio` se suma al presentar el importe final.

Las migraciones `20261130000200_pedidos_contacto_personalizacion.sql` y `20261130000300_catalogo_recuperado.sql` cierran la RPC antigua, añaden contacto obligatorio y variantes personalizadas, limitan cantidades acumuladas y recuperan cuatro bebidas y tres acompañamientos del primer commit, con sus precios originales. El catálogo activo contiene 21 registros: 16 productos y cinco extras.

La imagen local de The Haus Double se recuperó de la URL que ya figuraba en su detalle. `scripts/prepare-catalog.mjs` deriva los metadatos existentes para el build; la tienda obtiene nombres, precios, descripciones, imágenes, categorías y disponibilidad de Supabase. Las semillas completas se regeneran con `node .docs/supabase-integration/generar-catalogo.mjs` después de preparar los metadatos.

Pruebas A–F, con escrituras y limpieza de fixtures QA:

```powershell
$env:TEST_BASE_URL='https://xmurderessx.github.io/Burgerhouse_Caffee/'
npm.cmd run test:complete -- --confirm-target bioaxsjlbfhsgpwtuoqb
```

La sesión CLI de Supabase necesita permisos administrativos exclusivamente para identificar y limpiar usuarios/pedidos de prueba; esa credencial nunca se compila ni publica. Para desarrollo se puede usar `PORT` si 3000 está ocupado.

Informe y evidencia actualizados: [correcciones y comprobaciones finales](INFORME_CORRECCIONES_20261130.md).
