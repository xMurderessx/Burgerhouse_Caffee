// Pruebas A–F con pedidos QA reales. Nunca reutiliza ni borra usuarios existentes.
import {createClient} from '@supabase/supabase-js';
import {chromium} from 'playwright-core';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const ref='bioaxsjlbfhsgpwtuoqb',url=process.env.SUPABASE_URL;
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3000/';
if(url!==`https://${ref}.supabase.co`||process.argv[2]!=='--confirm-target'||process.argv[3]!==ref)throw new Error('Confirma el destino QA.');
const raw=await promisify(execFile)(process.execPath,['node_modules/supabase/dist/supabase.js','projects','api-keys',`--remote=${ref}`,'--output-format','json'],{windowsHide:true});
const keys=JSON.parse(raw.stdout.split(/\r?\n/).find(line=>line.startsWith('{"keys"')));
const admin=createClient(url,keys.keys.find(k=>k.id==='service_role').api_key,{auth:{persistSession:false,autoRefreshToken:false}});
const runId=randomUUID(),ids=[],results=[],errors=[],evidence=[];
let browser,stage='Preparación';
const check=(test,value)=>{assert.ok(value,test);results.push({test,passed:true});console.log('OK:',test);};
async function counts(){const out={};for(const table of ['cliente','producto','pedido','detalle_pedido','personal']){const r=await admin.from(table).select('*',{count:'exact',head:true});if(r.error)throw r.error;out[table]=r.count;}return out;}
const before=await counts();
const old=await admin.auth.admin.listUsers({page:1,perPage:1000});if(old.error)throw old.error;
const existingIds=new Set(old.data.users.map(user=>user.id));
async function track(page){
 const id=await page.evaluate(async()=>{const {supabase}=await import(globalThis.qaApiUrl);return (await supabase.auth.getUser()).data.user?.id;});
 if(!id||existingIds.has(id))throw new Error('Identidad QA no aislada.');
 if(!ids.includes(id))ids.push(id);
 const marked=await admin.auth.admin.updateUserById(id,{app_metadata:{burgerhaus_full_qa:runId}});if(marked.error)throw marked.error;
 await mkdir('.npm-cache/full-qa',{recursive:true});await writeFile('.npm-cache/full-qa/fixtures.json',JSON.stringify({ref,runId,ids}));
 return id;
}
try{
 browser=await chromium.launch({executablePath:process.env.TEST_BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const context=await browser.newContext();
 await context.addInitScript(api=>{globalThis.qaApiUrl=api;},new URL('assets/generated/supabase-client.js',base).href);
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 const go=async path=>{await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.body.dataset.catalogReady==='true');};
 const cart=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('burgerhausCart')||'[]'));
 stage='B: cantidades';await go('index.html');await page.locator('.btn-add:enabled').first().waitFor();
 const catalog=await page.evaluate(async()=>await(await import(globalThis.qaApiUrl)).catalogo());
 const recovered=JSON.parse(await readFile('data/catalogo-recuperado.json','utf8')).products;
 check('E: precios, descripciones, imágenes, categorías y disponibilidad coinciden con la fuente histórica',recovered.every(source=>catalog.some(p=>p.nombre===source.name&&Number(p.precio_catalogo)===source.price&&p.descripcion===source.description&&p.imagen===source.image&&p.categoria===source.category&&p.disponible)));
 check('E: portada muestra los 16 productos y filtros de todas las categorías',await page.locator('#menu-grid .product-card').count()===16&&await page.locator('[data-filter="bebida"]').count()===1&&await page.locator('[data-filter="acompanamiento"]').count()===1);
 await page.locator('.btn-add').first().evaluate(button=>{for(let n=0;n<101;n++)button.click();});
 check('B: 101 clics dejan exactamente 100 unidades',(await cart())[0].quantity===100);
 await page.click('#cart-toggle-btn');await page.locator('[data-cart-action="increase"]').first().click();
 check('B: + no supera 100',(await cart())[0].quantity===100);
 await page.locator('[data-cart-action="decrease"]').first().click();check('B: - reduce a 99',(await cart())[0].quantity===99);
 await page.locator('[data-cart-action="increase"]').first().click();
 const total100=await page.locator('#cart-total').textContent();check('B: total de 100 productos y envío',total100.includes('4515.00'));
 await page.evaluate(()=>{const cart=JSON.parse(localStorage.getItem('burgerhausCart'));cart[0].quantity=101;localStorage.setItem('burgerhausCart',JSON.stringify(cart));});
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('.btn-add:enabled').first().waitFor();
 check('B: borrador antiguo de 101 reparado',(await cart())[0].quantity===100);
 await page.evaluate(()=>localStorage.removeItem('burgerhausCart'));
 await go('Menú/detalle-producto.html');await page.waitForFunction(()=>document.querySelector('#product-detail-total')?.textContent.includes('90'));
 await page.locator('[data-action="increase"]').evaluate(button=>{for(let i=0;i<99;i++)button.click();});await page.click('#product-detail-add-to-cart');
 await page.check('[name="remove"][value="onion"]');await page.click('#product-detail-add-to-cart');
 check('B: variantes acumulan máximo 100 en la interfaz',(await cart()).length===1&&(await cart())[0].quantity===100);
 await page.evaluate(()=>localStorage.removeItem('burgerhausCart'));await go('index.html');await page.locator('.btn-add:enabled').first().waitFor();
 await page.locator('.btn-add').nth(0).click();await page.locator('.btn-add').nth(0).click();await page.locator('.btn-add').nth(1).click();
 await page.click('#cart-toggle-btn');await page.locator('[data-cart-action="remove"]').last().click();
 check('F: productos repetidos, distintos y eliminación',(await cart()).length===1&&(await cart())[0].quantity===2);
 check('F: explorar y añadir no exige sesión',await page.evaluate(async()=>!(await(await import(globalThis.qaApiUrl)).supabase.auth.getSession()).data.session));

 stage='C: producto';await go('Menú/hamburguesas.html');
 const hausCard=page.locator('.product-card').filter({has:page.locator('h3',{hasText:'The Haus Double'})});await hausCard.locator('button').waitFor();
 const meta=await hausCard.evaluate(card=>({description:card.querySelector('p').textContent,image:card.querySelector('img').src}));
 await hausCard.locator('img').evaluate(image=>image.decode());
 await hausCard.locator('button').click(); // variante sin personalización
 await go('Menú/detalle-producto.html');await page.waitForFunction(()=>document.querySelector('#product-detail-total')?.textContent.includes('90'));
 check('C: descripción idéntica entre catálogo y detalle',meta.description===await page.locator('.product-detail__desc').textContent());
 check('C: misma imagen local real y cargada',meta.image===await page.locator('.product-detail__image').evaluate(image=>image.src)&&await page.locator('.product-detail__image').evaluate(async image=>{await image.decode();return image.naturalWidth>0;}));
 stage='D: personalización';await page.check('[name="remove"][value="onion"]');
 check('D: quitar cebolla no cambia precio',(await page.locator('#product-detail-total').textContent()).includes('90.00'));
 await page.check('[name="extra"][value="bacon"]');await page.locator('[data-action="increase"]').click();await page.click('#product-detail-add-to-cart');
 const custom=(await cart()).find(item=>item.personalizaciones?.includes('sin_cebolla'));
 check('D: carrito conserva Sin cebolla, extra y cantidad',custom?.quantity===2&&custom.price===100&&custom.title.includes('Sin cebolla'));
 await page.click('#cart-toggle-btn');check('D: personalización visible',await page.locator('#cart-items-container').getByText(/Sin cebolla/).count()===1);
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#product-detail-total')?.textContent.includes('90'));
 check('D: personalización sobrevive a recarga',(await cart()).some(item=>item.personalizaciones?.includes('sin_cebolla')));
 stage='E: categorías';for(const [path,expected] of [['Menú/bebidas.html',4],['Menú/acompanamientos.html',3]]){
  await go(path);await page.locator('#menu-grid button').first().waitFor();
  check('E: productos históricos y metadatos completos: '+path,await page.locator('#menu-grid .product-card').evaluateAll((cards,expected)=>cards.length===expected&&cards.every(card=>card.querySelector('h3')?.textContent&&card.querySelector('p')?.textContent&&card.querySelector('img')?.src),expected));
  await page.locator('#menu-grid button').first().click();await page.click('#cart-toggle-btn');
  check('E: productos recuperados se añaden al carrito: '+path,(await cart()).length===4);
  await page.locator('[data-cart-action="remove"]').last().click();
 }
 const emptyContext=await browser.newContext();
 await emptyContext.route('**/rest/v1/producto*',route=>route.fulfill({status:200,contentType:'application/json',body:'[]'}));
 const emptyPage=await emptyContext.newPage();await emptyPage.goto(new URL('Menú/bebidas.html',base).href,{waitUntil:'domcontentloaded'});
 await emptyPage.getByText(/Esta categoría todavía no tiene productos disponibles/).waitFor();
 check('E: respuesta vacía controlada muestra aviso y no permite añadir',await emptyPage.locator('#menu-grid button').count()===0);await emptyContext.close();
 stage='A: contacto y seguridad';await page.evaluate(async()=>{await(await import(globalThis.qaApiUrl)).asegurarClienteCompra();});const owner=await track(page);
 const negatives=await page.evaluate(async()=>{
  const api=await import(globalThis.qaApiUrl);const products=await api.catalogo();const product=products.find(p=>p.nombre==='The Haus Double');
  const args={p_lineas:[{producto_id:product.id_producto,cantidad:1}],p_direccion:'Local QA',p_entrega:'pickup',p_pago:'cash',p_request_id:crypto.randomUUID(),p_nombre:'QA controlado',p_telefono:'70000000'};
  const absentName=await api.supabase.rpc('crear_pedido_contacto',{...args,p_nombre:null});
  const absentPhone=await api.supabase.rpc('crear_pedido_contacto',{...args,p_telefono:null});
  const invalidPhone=await api.supabase.rpc('crear_pedido_contacto',{...args,p_telefono:'-------'});
  const {p_nombre,p_telefono,...legacy}=args;const old=await api.supabase.rpc('crear_pedido',legacy);
  const tooMany=await api.supabase.rpc('crear_pedido_contacto',{...args,p_lineas:[{producto_id:product.id_producto,cantidad:101}]});
  const variants=await api.supabase.rpc('crear_pedido_contacto',{...args,p_lineas:[{producto_id:product.id_producto,cantidad:60},{producto_id:product.id_producto,cantidad:41,personalizaciones:['sin_cebolla']}]});
  const invalidCustom=await api.supabase.rpc('crear_pedido_contacto',{...args,p_lineas:[{producto_id:product.id_producto,cantidad:1,personalizaciones:['inventado']}]});
  const insert=await api.supabase.from('pedido').insert({cliente_id:(await api.getUser()).id,total:0});
  return {absentName:!!absentName.error,absentPhone:!!absentPhone.error,invalidPhone:!!invalidPhone.error,legacyDenied:old.error?.code==='42501',tooMany:!!tooMany.error,variants:!!variants.error,invalidCustom:!!invalidCustom.error,directInsert:!!insert.error,orders:(await api.pedidos()).length};
 });
 for(const [name,value] of Object.entries(negatives))check('A/seguridad: '+name,name==='orders'?value===0:value);
 const incomplete=await admin.from('pedido').insert({cliente_id:owner,direccion:'QA',metodo_entrega:'pickup',metodo_pago:'cash',costo_envio:0,request_id:randomUUID()});
 check('A: trigger rechaza inserción privilegiada sin contacto',!!incomplete.error);

 stage='F: compra real';await go('index.html');await page.locator('.btn-add:enabled').first().waitFor();await page.click('#cart-toggle-btn');await page.click('#checkout-btn');
 const draftBeforeFailure=JSON.stringify(await cart());
 await page.locator('#checkout-form [type="submit"]').click();
 check('UX B: datos obligatorios incompletos impiden confirmar',await page.locator('#checkout-form').evaluate(form=>!form.checkValidity())&&!page.url().includes('orderId=')&&JSON.stringify(await cart())===draftBeforeFailure);
 await page.fill('#user-name','QA completo '+runId.slice(0,8));await page.fill('#user-phone','70000000');await page.fill('#user-address','Prueba técnica controlada - no preparar');
 let failedRequests=0;
 const saveFailure=async route=>{failedRequests++;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'No se pudo guardar el pedido de prueba. Inténtalo nuevamente.',code:'QA_SAVE_FAILURE'})});};
 await page.route('**/rest/v1/rpc/crear_pedido_contacto',saveFailure);
 await page.locator('#checkout-form [type="submit"]').evaluate(button=>{button.click();button.click();});
 await page.getByText('No se pudo guardar el pedido de prueba. Inténtalo nuevamente.',{exact:true}).waitFor();
 check('UX B: error de guardado conserva carrito y no confirma',failedRequests===1&&!page.url().includes('orderId=')&&JSON.stringify(await cart())===draftBeforeFailure);
 check('UX B: el error no creó pedidos reales',await page.evaluate(async()=>!(await(await import(globalThis.qaApiUrl)).pedidos()).length));
 await page.unroute('**/rest/v1/rpc/crear_pedido_contacto',saveFailure);
 await page.locator('#checkout-form [type="submit"]').evaluate(button=>{button.click();button.click();});
 await page.waitForURL(/orderId=/,{waitUntil:'domcontentloaded'});await page.getByText('Datos consultados y verificados.',{exact:true}).waitFor();
 const id=new URL(page.url()).searchParams.get('orderId');
 const saved=await page.evaluate(async id=>{const api=await import(globalThis.qaApiUrl);return {order:await api.pedido(id),orders:await api.pedidos()};},id);
 const order=saved.order;evidence.push({id,total:order.total,shipping:order.costo_envio,details:order.detalle_pedido});
 check('F: doble clic guarda un solo pedido',saved.orders.length===1);
 check('F: contacto persistido',order.nombre_cliente==='QA completo '+runId.slice(0,8)&&order.telefono_cliente==='70000000');
 check('UX A: confirmación muestra el código real de Supabase',(await page.locator('.status-note').textContent()).includes('¡Tu pedido se registró correctamente!')&&(await page.locator('.status-note').textContent()).includes(order.codigo));
 check('UX A: carrito vacío únicamente tras éxito',(await cart()).length===0);
 check('F: total servidor coincide con detalles e interfaz',Number(order.total)===380&&Number(order.costo_envio)===15);
 check('D/F: variantes distintas y Sin cebolla guardado',order.detalle_pedido.filter(line=>line.producto.nombre==='The Haus Double').length===2&&order.detalle_pedido.some(line=>line.personalizaciones.includes('sin_cebolla')&&line.cantidad===2&&Number(line.precio_aplicado)===90));
 check('D/F: personalización visible en confirmación',await page.getByText('Sin cebolla',{exact:true}).count()===1);
 await page.reload({waitUntil:'domcontentloaded'});await page.getByText('Datos consultados y verificados.',{exact:true}).waitFor();
 check('F: pedido confirmado persiste al recargar',await page.getByText('Sin cebolla',{exact:true}).count()===1);
 const protectedAmounts=await page.evaluate(async id=>{
  const api=await import(globalThis.qaApiUrl);const order=await api.pedido(id);const product=order.detalle_pedido.find(line=>line.personalizaciones.length);
  const args={p_lineas:[{producto_id:product.producto_id,cantidad:1,precio_aplicado:0.01}],p_direccion:'QA - no preparar',p_entrega:'pickup',p_pago:'cash',p_request_id:crypto.randomUUID(),p_nombre:'QA precios',p_telefono:'70000000'};
  const r=await api.supabase.rpc('crear_pedido_contacto',args);if(r.error)throw r.error;
  const read=await api.pedido(r.data);const replay=await api.supabase.rpc('crear_pedido_contacto',args);
  const quantity=await api.supabase.rpc('cambiar_cantidad',{p_pedido:id,p_detalle:product.id_detalle,p_cantidad:100});
  const priceUpdate=await api.supabase.from('producto').update({precio_catalogo:0.01}).eq('id_producto',product.producto_id);
  const totalUpdate=await api.supabase.from('pedido').update({total:0.01}).eq('id_pedido',id);
  return {id:read.id_pedido,serverPrice:Number(read.detalle_pedido[0].precio_aplicado),serverTotal:Number(read.total),idempotent:replay.data===r.data,quantityDenied:!!quantity.error,priceDenied:!!priceUpdate.error,totalDenied:!!totalUpdate.error};
 },id);evidence.push(protectedAmounts);
 check('Seguridad: servidor ignora precio manipulado',protectedAmounts.serverPrice===90&&protectedAmounts.serverTotal===90);
 check('Seguridad: reintento RPC idempotente',protectedAmounts.idempotent);
 check('Seguridad: actualización respeta límite acumulado',protectedAmounts.quantityDenied);
 check('Seguridad: no permite modificar precio/total directamente',protectedAmounts.priceDenied&&protectedAmounts.totalDenied);
 const contextB=await browser.newContext();await contextB.addInitScript(api=>{globalThis.qaApiUrl=api;},new URL('assets/generated/supabase-client.js',base).href);
 const B=await contextB.newPage();await B.goto(new URL('index.html',base).href,{waitUntil:'domcontentloaded'});
 await B.evaluate(async()=>{await(await import(globalThis.qaApiUrl)).asegurarClienteCompra();});await track(B);
 const isolated=await B.evaluate(async id=>{const api=await import(globalThis.qaApiUrl);const read=await api.supabase.from('pedido').select('*').eq('id_pedido',id);const cancel=await api.supabase.rpc('cancelar_pedido',{p_pedido:id});return read.data?.length===0&&!!cancel.error;},id);
 check('Seguridad: otro invitado no lee ni cancela el pedido',isolated);
 check('Sin excepciones JavaScript',errors.length===0);
}catch(error){console.error('Fallo:',stage,error.message);results.push({test:stage,passed:false,error:error.name});process.exitCode=1;}
finally{
 await browser?.close();
 for(const id of ids){
  const found=await admin.auth.admin.getUserById(id);if(!found.data.user?.is_anonymous||found.data.user.app_metadata.burgerhaus_full_qa!==runId)throw new Error('No se limpia una identidad ajena.');
  const orders=await admin.from('pedido').select('id_pedido').eq('cliente_id',id);if(orders.error)throw orders.error;
  for(const order of orders.data){const r=await admin.from('detalle_pedido').delete().eq('pedido_id',order.id_pedido);if(r.error)throw r.error;}
  for(const table of ['pedido','cliente']){const r=await admin.from(table).delete().eq(table==='pedido'?'cliente_id':'id_cliente',id);if(r.error)throw r.error;}
  const r=await admin.auth.admin.deleteUser(id);if(r.error)throw r.error;
 }
 const after=await counts();check('Limpieza: conteos originales restaurados',JSON.stringify(before)===JSON.stringify(after));
 await mkdir('.docs/supabase-integration',{recursive:true});
 const suffix=new URL(base).hostname==='127.0.0.1'?'LOCAL':'PUBLICO';
 await writeFile(`.docs/supabase-integration/UX_COMPRA_${suffix}_20261130.json`,JSON.stringify({time:new Date().toISOString(),base,runId,results,before,after,evidence,errors},null,2));
 console.log(JSON.stringify({base,passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,qaOrders:evidence.map(row=>row.id)},null,2));
}
