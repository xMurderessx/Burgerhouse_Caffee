# Preparación para GitHub Pages — sin publicar

Repositorio solicitado: `https://github.com/xMurderessx/Burgerhouse_Caffee`.
Origen Git actual verificado: `https://github.com/VaditKiller/Burgerhouse-Caf-.git`.
No se modificó el origin, ni se hicieron commits/push/deploy. No corresponde a react-app.

## Lo comprobado localmente

`npm.cmd run build:pages` genera `dist/` con 24 archivos públicos y `.nojekyll`. Incluye `assets/generated/supabase-client.js`, HTML, JavaScript y CSS del frontend. Omite entornos, Git, scripts internos, documentación, SQL y dependencias. Escanea claves privadas conocidas y JWT de service_role antes de copiar los archivos. `dist` y el bundle generado siguen ignorados por Git: la compilación se repite en CI.

El verificador real sirvió este mismo artefacto bajo `/Burgerhouse_Caffee/` y comprobó login, navegación al seguimiento e historial del mismo pedido de Supabase Cloud. No es una publicación real ni demuestra el estado actual de GitHub Pages. Los imports construidos desde `document.currentScript.src` conservan la subruta del repositorio.

La configuración privada de Pages, la rama elegida y los permisos del repositorio solicitado no pudieron verificarse mediante el acceso disponible. El checkout local no contiene un workflow activo de Pages. No se deduce que el sitio remoto esté configurado o publicado.

## Pasos posteriores, únicamente tras autorización

1. Confirmar el repositorio de destino y corregir `origin` si corresponde. No hacer push a `VaditKiller/Burgerhouse-Caf-` por accidente. El comando propuesto, todavía no ejecutado, es:

   ```powershell
   git remote set-url origin https://github.com/xMurderessx/Burgerhouse_Caffee.git
   ```

2. En el repositorio correcto, configurar Pages con fuente GitHub Actions. Crear estas variables de compilación del repositorio, copiando los valores públicos actuales de `.env.local`:

   | Variable | Valor |
   | --- | --- |
   | `SUPABASE_URL` | `https://bioaxsjlbfhsgpwtuoqb.supabase.co` |
   | `SUPABASE_PUBLISHABLE_KEY` | Clave publishable del mismo proyecto, nunca service_role ni sb_secret_ |

   Los valores públicos se incorporan al JavaScript descargable. La seguridad depende de RLS y de las RPC, no de ocultar la clave publishable. No subir `.env.local`.

3. Revisar la [plantilla inactiva](pages-workflow.example.yml). Solo después de autorizar la publicación, copiarla a `.github/workflows/pages.yml`, revisar rama/permisos/environment y ejecutar manualmente el workflow. No contiene pruebas remotas destructivas ni tokens administrativos. No habilita despliegues automáticos por push.

4. Revisar y aplicar las redirecciones de Auth para la URL final. Si GitHub no configura dominio personalizado, la URL esperada es `https://xmurderessx.github.io/Burgerhouse_Caffee/`; confirmar la URL real devuelta por Pages antes de usarla. Mantener además las direcciones locales ya configuradas:

   - `http://127.0.0.1:3000`
   - `http://127.0.0.1:3000/index.html`
   - `http://localhost:3000`
   - `http://localhost:3000/index.html`
   - `https://xmurderessx.github.io/Burgerhouse_Caffee/` (confirmar antes de aplicar)
   - `https://xmurderessx.github.io/Burgerhouse_Caffee/index.html` (confirmar antes de aplicar)

   Al publicar, Site URL debe ser la URL pública final; el registro ya envía `emailRedirectTo` relativo al entorno desde el que se registra. Usar configuración parcial revisada y `config diff` antes del push. **No se cambiaron las redirecciones remotas en esta revisión**, porque aún no se publicó.

5. Después del despliegue autorizado, probar registro/confirmación, login, checkout e historial desde la URL real publicada, incluyendo un pedido anterior. La persistencia se conserva mientras se mantenga el mismo proyecto Cloud, el mismo usuario y las mismas tablas. No crear otro proyecto ni incluir comandos de migraciones/reset en el workflow del frontend.

## Qué no debe publicarse

No subir la raíz de trabajo como artefacto. Publicar solo `dist`. No incluir `.env.local`, `.git`, `.npm-cache`, archivos DPAPI, credenciales administrativas, documentación de fixtures ni SQL. Para reinstalar y construir se usa `npm ci` y `npm run build:pages` con las dos variables públicas; un checkout nuevo no contiene el bundle ignorado hasta compilarlo.

Fuentes oficiales consultadas: [workflow de Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [fuente de publicación](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [redirecciones Auth](https://supabase.com/docs/guides/auth/redirect-urls).
