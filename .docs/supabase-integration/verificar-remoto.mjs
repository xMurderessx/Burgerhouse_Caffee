// Prueba optativa de Cloud. Clave administrativa solo por stdin; nunca en archivos/argumentos.
// Crea cuentas/datos ficticios y elimina exclusivamente esas identidades y sus registros.
import { createClient } from '@supabase/supabase-js';
import { createInterface } from 'node:readline';
import { randomBytes, randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import assert from 'node:assert/strict';
process.stdin.setRawMode?.(true); // Impide eco de la clave en terminal interactiva.
const rl = createInterface({ input: process.stdin, terminal: false });
const input = JSON.parse(await new Promise(done => rl.once('line', done))); rl.close();
process.stdin.setRawMode?.(false); process.stdin.unref?.();
const url = process.env.SUPABASE_URL;
const pub = process.env.SUPABASE_PUBLISHABLE_KEY;
const projectRef = 'bioaxsjlbfhsgpwtuoqb';
const runId = randomUUID();
if (url !== `https://${projectRef}.supabase.co` || input.projectRef !== projectRef || (await readFile('supabase/.temp/project-ref','utf8')).trim() !== projectRef) throw new Error('Destino de pruebas no coincide; no se modifica ningún dato.');
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, input.adminKey, options);
const publicClient = () => createClient(url, pub, options);
const users = [], orders = [];
let checks = 0, browser, server, qaPage;
const report = [];
const audit = { projectRef, runId, antes:null, durante:null, despues:null, registroPublico:null, comprobaciones:[] };
const redact = value => String(value).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[correo oculto]').replace(/sb_secret_[A-Za-z0-9_-]+/g,'[clave oculta]').replace(/eyJ[A-Za-z0-9_.-]+/g,'[token oculto]');
const ok = (condition, message) => { assert.ok(condition, message); checks++; audit.comprobaciones.push({prueba:message,resultado:'aprobada'}); };
const run = promisify(execFile);
await mkdir('.npm-cache/supabase-verification', { recursive: true });
async function sql(query) {
  await writeFile('.npm-cache/supabase-verification/query.sql', query);
  return run(process.execPath, ['node_modules/supabase/dist/supabase.js', 'db', 'query', `--remote=${projectRef}`, '--file', '.npm-cache/supabase-verification/query.sql', '--yes'], { windowsHide: true });
}
async function persistFixtures() {
  await writeFile('.npm-cache/supabase-verification/fixtures.json', JSON.stringify({ projectRef, runId, users: users.map(u => u.id), orders }, null, 2));
}
async function inspectTables() {
  const result = await run(process.execPath,['node_modules/supabase/dist/supabase.js','db','query',`--remote=${projectRef}`,'--read-only','--file','.docs/supabase-integration/verificar-cinco-tablas.sql','--output-format','json'],{windowsHide:true});
  const payload = JSON.parse(result.stdout.slice(result.stdout.indexOf('{'),result.stdout.lastIndexOf('}')+1));
  return payload.rows[0].verificacion;
}
async function ownOrder(client, id) {
  const result = await client.from('pedido').select('*, detalle_pedido(*)').eq('id_pedido', id).single();
  if (result.error) throw new Error(result.error.message);
  result.data.detalle_pedido.sort((a,b) => a.id_detalle.localeCompare(b.id_detalle));
  return result.data;
}
async function create(client, product, request = randomUUID()) {
  const result = await client.rpc('crear_pedido', { p_lineas: [{ producto_id: product.id_producto, cantidad: 1 }], p_direccion: 'Dirección ficticia QA', p_entrega: 'delivery', p_pago: 'cash', p_request_id: request });
  if (result.error) throw new Error(result.error.message);
  if (!orders.includes(result.data)) orders.push(result.data);
  await persistFixtures();
  return result.data;
}
async function cleanup(ids, fixtureRun = runId) {
  if (!ids.length) return;
  if (ids.some(id => !/^[0-9a-f-]{36}$/.test(id))) throw new Error('Identificadores de limpieza inválidos');
  for (const id of ids) {
    const result = await admin.auth.admin.getUserById(id);
    if (result.error?.status === 404) continue;
    if (result.error || !result.data.user.email.startsWith('burgerhaus-qa-') || result.data.user.app_metadata.burgerhaus_test_run !== fixtureRun) throw new Error('La identidad no pertenece a esta ejecución QA; limpieza detenida.');
  }
  const list = ids.map(id => `'${id}'`).join(',');
  await sql(`begin;
delete from public.detalle_pedido where pedido_id in (select id_pedido from public.pedido where cliente_id in (${list}));
delete from public.pedido where cliente_id in (${list});
delete from public.cliente where id_cliente in (${list});
delete from public.personal where usuario_id in (${list});
commit;`);
  for (const id of ids) {
    const removed = await admin.auth.admin.deleteUser(id);
    if (removed.error && removed.error.status !== 404) throw new Error(removed.error.message);
  }
  await writeFile('.npm-cache/supabase-verification/fixtures.json', JSON.stringify({projectRef,runId:fixtureRun,cleaned:true,users:[],orders:[]}));
}
try {
  let previous;
  try { previous = JSON.parse(await readFile('.npm-cache/supabase-verification/fixtures.json','utf8')); } catch { /* primera ejecución */ }
  if (previous?.users?.length) {
    if (previous.projectRef !== projectRef || !previous.runId) throw new Error('Fixtures previas sin procedencia segura; revisar manualmente.');
    await cleanup(previous.users,previous.runId);
  }
  audit.antes = await inspectTables();
  for (const role of ['a','b','staff']) {
    const email = `burgerhaus-qa-${Date.now()}-${role}@example.com`;
    const password = randomBytes(24).toString('base64url');
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata:{burgerhaus_test_run:runId} });
    if (created.error) throw new Error('No se pudo crear la identidad ficticia: ' + created.error.message);
    const client = publicClient();
    const user = { id: created.data.user.id, email, password, client }; users.push(user); await persistFixtures();
    const signed = await client.auth.signInWithPassword({ email, password });
    ok(!signed.error && signed.data.user.id === user.id, 'Inicio de sesión real');
    const profile = await client.from('cliente').select('id_cliente').eq('id_cliente', user.id);
    ok(!profile.error && profile.data.length === 1, 'Cliente vinculado por trigger Auth antes de comprar');
  }
  const [A, B, S] = users;
  ok(!!(await publicClient().auth.signInWithPassword({email:A.email,password:'QA-incorrecta-123'})).error,'Contraseña incorrecta rechazada por Auth');
  await sql(`insert into public.personal(usuario_id) values ('${S.id}') on conflict do nothing;`);
  const anon = publicClient();
  const catalog = await anon.from('producto').select('*').eq('nombre', 'Doble Cheese Burger').single();
  ok(!catalog.error, 'Catálogo público'); const product = catalog.data;
  const catalogSnapshot = JSON.stringify((await anon.from('producto').select('*').order('id_producto')).data);
  const otherProduct = (await anon.from('producto').select('*').eq('nombre','Hamburguesa Clásica').single()).data;
  ok(!!otherProduct,'Segundo producto existente disponible');
  const seed = await readFile('supabase/seed.sql','utf8');
  const sourceCatalog = [...seed.matchAll(/\('((?:[^']|'')+)',\s*([0-9.]+)\)/g)].map(match=>({nombre:match[1].replaceAll("''","'"),precio:Number(match[2])}));
  ok(audit.antes.catalogo.length===14 && sourceCatalog.length===14 && sourceCatalog.every(source=>audit.antes.catalogo.some(row=>row.nombre===source.nombre && Number(row.precio)===source.precio)),'Los 14 productos coinciden con el catálogo fuente sin modificarlo');
  ok(!!(await anon.from('pedido').select('*')).error, 'Visitante sin SELECT privado');
  const request = randomUUID(); const id = await create(A.client, product, request);
  ok(await create(A.client, product, request) === id, 'Creación idempotente');
  ok(await create(A.client, product, request) === id, 'Segundo reintento sin duplicados');
  const ownB = await create(B.client,product);
  ok((await ownOrder(B.client,ownB)).cliente_id === B.id,'B puede consultar su propio pedido');
  await A.client.auth.updateUser({data:{is_admin:true,role:'admin'}});
  ok((await A.client.rpc('es_personal')).data === false,'Metadatos de cliente no conceden personal');
  ok((await S.client.rpc('es_personal')).data === true,'Personal autorizado por tabla privada');
  let order = await ownOrder(A.client, id);
  ok(Number(order.total) === Number(product.precio_catalogo), 'Precio y total servidor');
  ok(order.cliente_id === A.id && Number(order.costo_envio) === 15,'Titular real y costo de envío');
  ok((await A.client.from('cliente').select('*').eq('id_cliente',A.id)).data.length===1,'Cliente enlazado a Auth y sin duplicados tras reintentos');
  ok((await B.client.from('cliente').select('*').eq('id_cliente',A.id)).data.length===0,'Cliente B no lee el perfil privado de A');
  ok(!!(await anon.from('cliente').select('*')).error,'Visitante no consulta clientes');
  ok(!!(await anon.from('personal').select('*')).error,'Visitante no consulta personal');
  ok(!!(await A.client.from('personal').select('*')).error,'Cliente no enumera personal');
  const spoof = await A.client.rpc('crear_pedido',{p_lineas:[{producto_id:product.id_producto,cantidad:1,precio_aplicado:0.01,total:0.01}],p_direccion:'QA precio alterado',p_entrega:'pickup',p_pago:'cash',p_request_id:randomUUID()});
  ok(!spoof.error,'Servidor procesa solo campos autorizados'); orders.push(spoof.data); await persistFixtures();
  const safePrice = await ownOrder(A.client,spoof.data);
  ok(Number(safePrice.total) === Number(product.precio_catalogo) && Number(safePrice.costo_envio) === 0,'Precio manipulado ignorado y retiro sin envío');
  const line = order.detalle_pedido[0];
  ok(!(await A.client.rpc('cambiar_cantidad', { p_pedido:id, p_detalle:line.id_detalle, p_cantidad:2 })).error, 'Cambio válido');
  order = await ownOrder(A.client, id);
  ok(Number(order.total) === Number(product.precio_catalogo) * 2, 'Total recalculado');
  const before = JSON.stringify(order);
  ok((await B.client.from('pedido').select('*').eq('id_pedido', id)).data.length === 0, 'B no ve pedido ajeno');
  ok((await B.client.from('detalle_pedido').select('*').eq('pedido_id', id)).data.length === 0, 'B no ve detalles ajenos');
  for (const [client, fn, args] of [
    [B.client,'cambiar_cantidad',{p_pedido:id,p_detalle:line.id_detalle,p_cantidad:3}],
    [B.client,'cancelar_pedido',{p_pedido:id}],
    [A.client,'cambiar_cantidad',{p_pedido:id,p_detalle:line.id_detalle,p_cantidad:0}],
    [A.client,'cambiar_estado_personal',{p_pedido:id,p_estado:'preparacion'}],
  ]) ok(!!(await client.rpc(fn,args)).error, 'RPC inválida rechazada');
  ok(!!(await A.client.from('pedido').update({total:1,cliente_id:B.id}).eq('id_pedido', id)).error, 'Dueño y total no editables');
  ok(!!(await A.client.from('detalle_pedido').update({precio_aplicado:1}).eq('id_detalle',line.id_detalle)).error, 'Precio no editable');
  ok(!!(await A.client.from('personal').insert({usuario_id:A.id})).error, 'Sin autoasignación');
  ok(!!(await A.client.from('pedido').delete().eq('id_pedido',id)).error, 'DELETE denegado');
  ok(JSON.stringify(await ownOrder(A.client,id)) === before, 'Snapshot intacto tras denegaciones');
  const [quantity, state] = await Promise.all([
    A.client.rpc('cambiar_cantidad',{p_pedido:id,p_detalle:line.id_detalle,p_cantidad:3}),
    S.client.rpc('cambiar_estado_personal',{p_pedido:id,p_estado:'preparacion'}),
  ]);
  ok(!state.error, 'Personal inicia preparación en carrera');
  order = await ownOrder(A.client,id);
  ok(order.estado === 'preparacion' && Number(order.total) === order.detalle_pedido[0].cantidad * Number(product.precio_catalogo), 'Carrera mantiene total consistente');
  ok(order.detalle_pedido[0].cantidad === (quantity.error ? 2 : 3), 'Carrera serializada');
  const prep = JSON.stringify(order);
  ok(!!(await A.client.rpc('cambiar_cantidad',{p_pedido:id,p_detalle:line.id_detalle,p_cantidad:4})).error,'Preparación bloquea edición');
  ok(!!(await A.client.rpc('cancelar_pedido',{p_pedido:id})).error,'Preparación bloquea cancelación cliente');
  ok(JSON.stringify(await ownOrder(A.client,id)) === prep, 'Snapshot preparación intacto');
  ok(!(await S.client.rpc('cambiar_estado_personal',{p_pedido:id,p_estado:'cancelado'})).error, 'Personal cancela preparación');
  report.push('API pública con sesiones A/B/personal: permisos, precios, total, reintento, snapshots y concurrencia verificados.');
  console.log('API y permisos reales verificados; comenzando pruebas de interfaz.');

  // Servidor de QA: solo archivos del frontend; no sirve entornos, SQL ni documentación.
  const root = resolve('.');
  server = createServer(async (req,res) => {
    try {
      let pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      const mounted = pathname.startsWith('/Burgerhouse_Caffee/');
      const servingRoot = mounted ? resolve('dist') : root;
      if (mounted) pathname = pathname.slice('/Burgerhouse_Caffee'.length);
      const file = resolve(servingRoot, '.' + (pathname === '/' ? '/index.html' : pathname));
      const relative = file.slice(servingRoot.length + 1);
      if (!file.startsWith(servingRoot + sep) || relative.split(/[\\/]/).some(p => p.startsWith('.')) || !['.html','.css','.js','.woff2','.woff','.ttf','.svg'].includes(extname(file)) || relative.startsWith('node_modules') || relative.startsWith('lib') || relative.startsWith('scripts')) { res.writeHead(404); res.end(); return; }
      const content = await readFile(file);
      res.setHeader('Content-Type', {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml'}[extname(file)]);
      res.end(content);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(done => server.listen(0,'127.0.0.1',done));
  const base = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await import('playwright-core');
  browser = await chromium.launch({executablePath:process.env.TEST_BROWSER_EXECUTABLE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  async function pageFor(user, siteBase = base) {
    const context = await browser.newContext();
    // Aislar QA de las imágenes/fuentes externas; conservar frontend y Supabase reales.
    await context.route('**/*', route => {
      const target = new URL(route.request().url());
      if (target.origin === base || target.origin === url) return route.continue();
      if (route.request().resourceType() === 'image') return route.fulfill({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="60"/>'});
      return route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', error => report.push('JavaScript: ' + error.message));
    page.on('response', async response => {
      if (response.status() >= 400 && response.url().startsWith(url)) {
        const body = await response.json().catch(() => ({}));
        report.push('Respuesta API fallida: ' + response.status() + ' ' + (body.message || body.msg || body.error_description || 'sin detalle'));
      }
    });
    await page.goto(siteBase + '/Usuario/login.html', {waitUntil:'domcontentloaded'});
    await page.fill('#login-email',user.email); await page.fill('#login-password',user.password);
    await page.click('#login-form button[type="submit"]'); await page.waitForURL(siteBase + '/index.html', {waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Cerrar sesión'}).waitFor();
    return page;
  }
  // Prueba separada del registro público; nunca se confunde con admin.createUser.
  if (process.env.BURGERHAUS_TEST_EMAIL_SIGNUP !== '1') {
    audit.registroPublico = {resultado:'pendiente: envío de correo omitido deliberadamente',identidadCreada:false,confirmacionDeCorreo:'no verificada'};
    report.push('Registro público pendiente: no se llama a signup ni se consume cuota de correo; las identidades QA se crean por administración privada.');
  } else {
  const registrationEmail=`burgerhaus-qa-${Date.now()}-registro@example.com`;
  const registrationPassword=randomBytes(24).toString('base64url');
  const regContext=await browser.newContext();
  await regContext.route('**/*',route=>{
    const origin=new URL(route.request().url()).origin;
    return origin===base || origin===url ? route.continue() : route.abort();
  });
  const regPage=await regContext.newPage();
  await regPage.goto(base+'/Usuario/login.html',{waitUntil:'domcontentloaded'});
  await regPage.click('[data-tab="register"]');
  await regPage.fill('#register-name','Cliente QA registro');
  await regPage.fill('#register-email',registrationEmail);
  await regPage.fill('#register-password',registrationPassword);
  const signupResponse=regPage.waitForResponse(response=>response.url().includes('/auth/v1/signup') && response.request().method()==='POST');
  await regPage.click('#register-form button[type="submit"]');
  const signup=await signupResponse;
  const signupBody=await signup.json();
  const foundRegistration=await admin.auth.admin.listUsers({page:1,perPage:1000});
  if (foundRegistration.error) throw new Error('No se pudo comprobar y limpiar la identidad del registro público.');
  const registered=foundRegistration.data.users.find(user=>user.email===registrationEmail);
  if (registered) {
    const tagged=await admin.auth.admin.updateUserById(registered.id,{app_metadata:{burgerhaus_test_run:runId}});
    if (tagged.error) throw new Error('No se pudo marcar la identidad QA del registro público.');
    users.push({id:registered.id,email:registrationEmail,password:registrationPassword});
    await persistFixtures();
  }
  audit.registroPublico={http:signup.status(),resultado:signup.ok()?'solicitud aceptada; confirmación de correo no verificada':'bloqueado por Auth',mensaje:redact(signupBody.msg || signupBody.message || signupBody.error_description || 'Respuesta sin error de API'),identidadCreada:!!registered,confirmacionDeCorreo:'no verificada; no se dispone de un buzón real'};
  report.push(`Registro público desde navegador: HTTP ${signup.status()}, ${audit.registroPublico.resultado}. ${audit.registroPublico.mensaje}. No se presenta como registro confirmado.`);
  await regContext.close();
  }
  let page = await pageFor(A); qaPage = page; checks++;
  await page.setViewportSize({width:390,height:844});
  ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Encabezado autenticado sin desbordamiento en móvil');
  await page.setViewportSize({width:1440,height:900});
  await page.locator('.btn-info').first().click();await page.locator('.extra-checkbox').first().check();await page.click('#info-add-btn');
  await page.click('#cart-toggle-btn');
  ok((await page.locator('#cart-items-container').textContent()).includes('Doble Queso'),'Extra disponible agregado al carrito');
  await page.locator('[data-cart-action="remove"]').first().click();
  ok(await page.locator('[data-cart-action="remove"]').count()===0,'Eliminar producto con extras del carrito');
  await page.locator('.cart-drawer__close').click();
  const browserCatalog=await page.evaluate(async()=> (await import(new URL('assets/generated/supabase-client.js',location.href).href)).catalogo());
  ok(browserCatalog.length===14,'La página consulta realmente los 14 productos mediante el SDK');
  const beforeCheckout = (await A.client.from('pedido').select('id_pedido')).data.length;
  await page.locator('.product-card').first().evaluate(card => { card.dataset.price='0.01'; card.querySelector('.price').textContent='Bs. 0.01'; });
  await page.locator('.btn-add').first().click();
  await page.locator('.btn-add').nth(1).click();
  await page.click('#cart-toggle-btn');
  await page.locator('[data-cart-action="increase"]').first().click();
  await page.click('#checkout-btn');
  await page.fill('#user-name','Cliente QA'); await page.fill('#user-phone','70000000'); await page.fill('#user-address','Dirección ficticia navegador');
  let lostResponse = false;
  await page.route('**/rest/v1/rpc/crear_pedido', async route => {
    if (!lostResponse) { lostResponse=true; await route.fetch(); await route.abort('failed'); }
    else await route.continue();
  });
  await page.locator('#checkout-form button[type="submit"]').evaluate(button => {button.click();button.click();});
  await page.getByRole('button',{name:'Confirmar Pedido',exact:true}).waitFor();
  ok(lostResponse && (await A.client.from('pedido').select('id_pedido')).data.length === beforeCheckout+1,'Doble clic y pérdida de respuesta crean una sola fila');
  await page.click('#checkout-form button[type="submit"]'); await page.waitForURL(/orderId=/, {waitUntil:'domcontentloaded'});
  const uiId = new URL(page.url()).searchParams.get('orderId'); orders.push(uiId); await persistFixtures();
  await page.getByText('Datos consultados y verificados.', {exact:true}).waitFor(); checks++;
  const savedUi = await ownOrder(A.client,uiId);
  ok(savedUi.codigo==='BH-'+uiId.replaceAll('-','').toUpperCase(),'Código persistente coincide exactamente con UUID');
  ok(await page.locator('#display-order-id').textContent()===savedUi.codigo,'Código real visible en confirmación/seguimiento');
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await page.getByRole('button',{name:'Copiar código',exact:true}).click();
  ok(await page.evaluate(()=>navigator.clipboard.readText())===savedUi.codigo,'Código real copiado al portapapeles');
  ok(!!(await A.client.rpc('estimar_pedido',{p_pedido:uiId,p_preparacion:20,p_transporte:25})).error,'Cliente no puede asignar tiempos');
  ok(!(await S.client.rpc('estimar_pedido',{p_pedido:uiId,p_preparacion:20,p_transporte:25})).error,'Personal asigna estimación QA');
  const estimated=await ownOrder(A.client,uiId);
  ok(Date.parse(estimated.estimada_para)>Date.parse(estimated.estimacion_asignada_en) && estimated.estimacion_asignada_por===S.id,'Estimación persistida con operador y fecha');
  const expectedSubtotal=Number(product.precio_catalogo)*2+Number(otherProduct.precio_catalogo);
  ok(savedUi.cliente_id===A.id && savedUi.detalle_pedido.find(line=>line.producto_id===product.id_producto)?.cantidad===2 && Number(savedUi.total)===expectedSubtotal,'Pedido UI guardado con cantidades, dueño y precios autorizados');
  ok(savedUi.detalle_pedido.length===2 && savedUi.detalle_pedido.every(line=>line.pedido_id===uiId) && savedUi.detalle_pedido.reduce((sum,line)=>sum+line.cantidad*Number(line.precio_aplicado),0)===Number(savedUi.total),'Dos productos generan dos detalles relacionados y suma exacta');
  ok((await A.client.from('pedido').select('id_pedido')).data.length===beforeCheckout+1,'Reintento de respuesta perdida conserva el UUID');
  const {direccion,cliente_id,request_id,...publicEvidence}=savedUi;
  await writeFile('.docs/supabase-integration/EVIDENCIA_PEDIDO.json',JSON.stringify({projectRef,runId,origen:'checkout real del navegador, antes de limpiar fixtures',cliente:'QA A; coincidencia con Auth verificada',pedido:publicEvidence,nota:'Identidad/dirección/request_id ocultos; la cuenta y el pedido QA se eliminan al terminar.'},null,2));
  const constraintsSql=`begin;
do $qa$ declare n integer:=0; begin
  begin insert into public.cliente values(gen_random_uuid()); raise exception 'Se aceptó cliente sin Auth'; exception when foreign_key_violation then n:=n+1; end;
  begin insert into public.personal values(gen_random_uuid()); raise exception 'Se aceptó personal sin Auth'; exception when foreign_key_violation then n:=n+1; end;
  begin insert into public.pedido(cliente_id,costo_envio,direccion,metodo_entrega,metodo_pago,request_id) values(gen_random_uuid(),15,'QA', 'delivery','cash',gen_random_uuid()); raise exception 'Se aceptó pedido sin cliente'; exception when foreign_key_violation then n:=n+1; end;
  begin insert into public.detalle_pedido(pedido_id,producto_id,cantidad,precio_aplicado) values(gen_random_uuid(),'${product.id_producto}',1,45); raise exception 'Se aceptó detalle sin pedido'; exception when foreign_key_violation then n:=n+1; end;
  begin insert into public.detalle_pedido(pedido_id,producto_id,cantidad,precio_aplicado) values('${uiId}',gen_random_uuid(),1,45); raise exception 'Se aceptó detalle sin producto'; exception when foreign_key_violation then n:=n+1; end;
  begin insert into public.detalle_pedido(pedido_id,producto_id,cantidad,precio_aplicado) values('${uiId}','${product.id_producto}',0,45); raise exception 'Se aceptó cantidad cero'; exception when check_violation then n:=n+1; end;
  begin insert into public.cliente values('${A.id}'); raise exception 'Se aceptó cliente duplicado'; exception when unique_violation then n:=n+1; end;
  begin insert into public.personal values('${S.id}'); raise exception 'Se aceptó personal duplicado'; exception when unique_violation then n:=n+1; end;
  begin insert into public.producto(id_producto,nombre,precio_catalogo) values('${product.id_producto}','QA PK ${runId}',1); raise exception 'Se aceptó producto con PK duplicada'; exception when unique_violation then n:=n+1; end;
  if n<>9 then raise exception 'Comprobaciones incompletas'; end if;
end $qa$;
rollback;`;
  await writeFile('.docs/supabase-integration/verificar-restricciones-qa.sql',constraintsSql);
  await sql(constraintsSql);
  audit.restriccionesReversibles={aprobadas:9,fallidas:0,transaccion:'ROLLBACK; la persistencia se prueba por separado en navegador'};
  ok(true,'Nueve restricciones PK/FK/CHECK comprobadas en SQL con rollback');
  ok((await page.locator('#order-date').textContent()).includes('Fecha:'),'Fecha visible del pedido');
  ok(await page.locator(`#order-history [data-order-id="${uiId}"]`).count()===1,'Pedido presente en historial desde Supabase');
  const firstProductRow=()=>page.locator('.order-items .order-item').filter({has:page.getByRole('heading',{name:product.nombre,exact:true})});
  const qty = firstProductRow().locator('input'); await qty.fill('3');
  await firstProductRow().getByRole('button',{name:'Guardar cantidad'}).click();
  await page.waitForFunction(expected => document.querySelector('.order-total strong').textContent === expected,`Bs. ${(Number(product.precio_catalogo)*3+Number(otherProduct.precio_catalogo)+15).toFixed(2)}`); checks++;
  await page.reload({waitUntil:'domcontentloaded'}); await page.getByText('Datos consultados y verificados.',{exact:true}).waitFor();
  ok(await firstProductRow().locator('input').inputValue() === '3', 'Persistencia tras recarga');
  await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();
  await page.waitForURL(base+'/Usuario/login.html',{waitUntil:'domcontentloaded'});
  await page.context().close();
  page = await pageFor(A); qaPage=page;
  await page.goto(base + '/Rastreo%20de%20pedido/rastreo.html?orderId='+uiId,{waitUntil:'domcontentloaded'});
  await page.getByText('Datos consultados y verificados.',{exact:true}).waitFor();
  ok(await firstProductRow().locator('input').inputValue()==='3','Persistencia tras logout, cierre de contexto y nuevo login sin almacenamiento anterior');
  ok((await page.locator('.timer-display').textContent()).includes('min aprox.'),'Cuenta regresiva reconstruida tras nuevo login');
  ok((await page.evaluate(async code=>(await import('/assets/generated/supabase-client.js')).pedido(code),savedUi.codigo)).id_pedido===uiId,'Consulta por código devuelve el pedido real');
  // Fuerza dos páginas con fixtures del propio cliente; no toca pedidos reales.
  await Promise.all(Array.from({length:18},()=>create(A.client,product)));
  await page.getByRole('button',{name:'Actualizar historial',exact:true}).click();
  await page.getByRole('button',{name:'Página siguiente',exact:true}).click();
  await page.getByRole('button',{name:'Página anterior',exact:true}).waitFor();
  ok(await page.locator('#order-history [data-order-id]').count()>0,'Historial remoto muestra segunda página');
  await page.getByRole('button',{name:'Página anterior',exact:true}).click();
  await page.getByRole('button',{name:'Página siguiente',exact:true}).waitFor();
  ok(await page.locator('#order-history [data-order-id]').count()===20,'Primera página vuelve a 20 pedidos');
  await page.evaluate(() => window.scrollTo(0,0));
  await page.screenshot({path:'.docs/supabase-integration/imagenes/qa-pedido.png',fullPage:true,mask:[page.locator('.info-card p, .info-card a, input[type="email"], input[type="password"], #user-phone, #user-address')]});
  const pageB = await pageFor(B);
  await pageB.goto(base + '/Rastreo%20de%20pedido/rastreo.html?orderId=' + uiId, {waitUntil:'domcontentloaded'});
  await pageB.getByText('Pedido no disponible para esta cuenta.',{exact:true}).waitFor(); checks++;
  const pageS = await pageFor(S);
  await pageS.goto(base + '/Rastreo%20de%20pedido/rastreo.html?orderId=' + uiId, {waitUntil:'domcontentloaded'});
  await pageS.getByRole('heading',{name:'Administración de pedidos',exact:true}).waitFor(); checks++;
  await pageS.getByLabel('Preparación en minutos').fill('15');
  await pageS.getByLabel('Transporte en minutos').fill('20');
  await pageS.getByRole('button',{name:'Guardar estimación',exact:true}).click();
  await pageS.waitForFunction(()=>document.getElementById('estimate-info').textContent.includes('15 min'));
  ok((await ownOrder(A.client,uiId)).preparacion_minutos===15,'Estimación modificada desde interfaz de personal');
  await pageS.getByRole('button',{name:'Personal: En preparación',exact:true}).click();
  await pageS.waitForFunction(() => document.getElementById('current-status').textContent === 'En preparación'); checks++;
  await page.bringToFront();
  await page.waitForFunction(()=>document.getElementById('current-status').textContent==='En preparación',{},{timeout:40000});
  ok(true,'Consulta periódica refleja cambio real de estado sin recargar');
  await pageS.getByRole('button',{name:'Personal: En camino',exact:true}).click();
  await pageS.waitForFunction(() => document.getElementById('current-status').textContent === 'En camino'); checks++;
  await pageS.getByRole('button',{name:'Personal: Entregado',exact:true}).click();
  await pageS.waitForFunction(() => document.getElementById('current-status').textContent === 'Entregado'); checks++;
  await page.reload({waitUntil:'domcontentloaded'}); await page.getByText('Datos consultados y verificados.',{exact:true}).waitFor();
  ok(await page.getByRole('button',{name:'Cancelar pedido',exact:true}).count() === 0, 'Entregado sin cancelación');
  ok(await page.locator('.timer-display').textContent()==='Pedido entregado','Entregado detiene cuenta regresiva');
  // Segundo pedido para probar cancelación del dueño desde la interfaz.
  await page.goto(base + '/index.html', {waitUntil:'domcontentloaded'}); await page.locator('.btn-add').first().click(); await page.click('#cart-toggle-btn'); await page.click('#checkout-btn');
  await page.fill('#user-name','Cliente QA'); await page.fill('#user-phone','70000000'); await page.fill('#user-address','Dirección ficticia cancelación');
  await page.click('#checkout-form button[type="submit"]'); await page.waitForURL(/orderId=/, {waitUntil:'domcontentloaded'});
  orders.push(new URL(page.url()).searchParams.get('orderId')); await persistFixtures();
  await page.getByRole('button',{name:'Cancelar pedido',exact:true}).waitFor();
  page.once('dialog',dialog => dialog.accept()); await page.getByRole('button',{name:'Cancelar pedido',exact:true}).click();
  await page.waitForFunction(() => document.getElementById('current-status').textContent === 'Cancelado'); checks++;
  await page.reload({waitUntil:'domcontentloaded'}); await page.getByText('Datos consultados y verificados.',{exact:true}).waitFor();
  ok(await page.locator('#current-status').textContent() === 'Cancelado','Cancelación persistente');
  ok(await page.locator('.timer-display').textContent()==='Pedido cancelado','Cancelación detiene cuenta regresiva');
  report.push('Edge headless: login real, checkout, cambio de cantidad, recarga, rechazo de B, transiciones de personal y cancelación persistente verificados.');
  const pagesPreview = await pageFor(A,base+'/Burgerhouse_Caffee');
  await pagesPreview.goto(base+'/Burgerhouse_Caffee/Rastreo%20de%20pedido/rastreo.html?orderId='+uiId,{waitUntil:'domcontentloaded'});
  await pagesPreview.getByText('Datos consultados y verificados.',{exact:true}).waitFor();
  ok(await pagesPreview.locator('#current-status').textContent()==='Entregado','Artefacto Pages en subruta consulta el mismo pedido Cloud');
  ok(await pagesPreview.locator(`#order-history [data-order-id="${uiId}"]`).count()===1,'Historial funciona bajo /Burgerhouse_Caffee/');
  report.push('Artefacto dist servido localmente bajo /Burgerhouse_Caffee/: login y consulta del mismo pedido remoto correctos. Esto no es un despliegue GitHub Pages.');
  const recovery=await admin.auth.admin.generateLink({type:'recovery',email:A.email});
  if(recovery.error)throw new Error('No se pudo generar enlace QA de recuperación');
  const recoveryPage=await page.context().newPage();
  await recoveryPage.goto(base+'/Usuario/login.html?recovery=1',{waitUntil:'domcontentloaded'});
  await recoveryPage.evaluate(async hash=>{const {supabase}=await import('/assets/generated/supabase-client.js');const result=await supabase.auth.verifyOtp({token_hash:hash,type:'recovery'});if(result.error)throw new Error(result.error.message);},recovery.data.properties.hashed_token);
  const newPassword=randomBytes(24).toString('base64url');
  await recoveryPage.fill('#new-password',newPassword);await recoveryPage.fill('#confirm-password',newPassword);
  await recoveryPage.getByRole('button',{name:'Guardar contraseña',exact:true}).click();
  await recoveryPage.waitForURL(base+'/Usuario/login.html',{waitUntil:'domcontentloaded'});
  A.password=newPassword;await pageFor(A);ok(true,'Sesión recovery válida permite cambiar contraseña y volver a entrar; correo no enviado');
  ok(JSON.stringify((await anon.from('producto').select('*').order('id_producto')).data)===catalogSnapshot,'Catálogo intacto tras las pruebas');
  report.push('También: precios alterados, doble clic, pérdida de respuesta/reintento, fechas, paginación y logout/cierre/nuevo login verificados. Evidencia de fila real: EVIDENCIA_PEDIDO.json.');
  audit.durante=await inspectTables();
  ok(Object.values(audit.durante.integridad).every(value=>value===0),'Sin huérfanos ni totales inconsistentes durante la compra');
} catch(error) {
  report.push('FALLO: ' + error.message); process.exitCode = 1;
  if (qaPage) {
    report.push('Interfaz: ' + await qaPage.locator('.notification, #auth-feedback, [role="status"]').allTextContents().then(items => items.join(' | ')).catch(() => 'no disponible'));
    await qaPage.screenshot({path:'.docs/supabase-integration/imagenes/qa-fallo.png',fullPage:true,mask:[qaPage.locator('.info-card p, .info-card a, input, #auth-feedback')]}).catch(() => {});
  }
} finally {
  await browser?.close(); if (server) await new Promise(done => server.close(done));
  if (users.length) {
    try {
      await cleanup(users.map(user => user.id));
      report.push('Limpieza completada: únicamente usuarios y registros ficticios de esta ejecución. Catálogo conservado.');
    } catch(error) { report.push('LIMPIEZA PENDIENTE: consultar fixtures.json en la caché ignorada. ' + error.message); process.exitCode = 1; }
  }
  try {
    audit.despues=await inspectTables();
    audit.comprobacionFinal={conteosRestaurados:JSON.stringify(audit.antes?.conteos)===JSON.stringify(audit.despues.conteos),catalogoIntacto:JSON.stringify(audit.antes?.catalogo)===JSON.stringify(audit.despues.catalogo)};
    if (!audit.comprobacionFinal.conteosRestaurados || !audit.comprobacionFinal.catalogoIntacto) { report.push('REVISAR: estado final difiere del inicial; no se alterará información ajena para forzar igualdad.'); process.exitCode=1; }
  } catch(error) { report.push('No se pudo verificar el conteo final: '+redact(error.message)); process.exitCode=1; }
  await writeFile('.docs/supabase-integration/CINCO_TABLAS_EVIDENCIA.json',JSON.stringify(audit,null,2));
  const result = `# Verificación remota\n\nProyecto: ${projectRef}. Ejecución: ${runId}.\n\n${checks} comprobaciones automáticas pasaron; ${process.exitCode ? 1 : 0} fallaron. El registro público se informa por separado y no se presenta como confirmado.\n\n${report.map(s => '- '+redact(s)).join('\n')}\n\nLa recepción de correo real y la publicación GitHub Pages no se prueban aquí. Las peticiones a Supabase son reales; las imágenes externas se sustituyen solo durante QA.\n`;
  await writeFile('.docs/supabase-integration/VERIFICACION_REMOTA.md',result);
  console.log(result);
}
