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
