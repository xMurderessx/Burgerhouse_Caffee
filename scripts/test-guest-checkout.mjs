// Compra QA real sin formulario de acceso. Limpia solo identidades invitadas marcadas.
import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright-core';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir,writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const ref='bioaxsjlbfhsgpwtuoqb',url=process.env.SUPABASE_URL;
const base=process.env.TEST_BASE_URL || 'http://127.0.0.1:3000/';
console.log('Destino de prueba:',base);
if(url!==`https://${ref}.supabase.co`||process.argv[2]!=='--confirm-target'||process.argv[3]!==ref)throw new Error('Confirma destino QA.');
const raw=await promisify(execFile)(process.execPath,['node_modules/supabase/dist/supabase.js','projects','api-keys',`--remote=${ref}`,'--output-format','json'],{windowsHide:true});
const keys=JSON.parse(raw.stdout.split(/\r?\n/).find(line=>line.startsWith('{"keys"')));
const admin=createClient(url,keys.keys.find(key=>key.id==='service_role').api_key,{auth:{persistSession:false,autoRefreshToken:false}});
const runId=randomUUID(),ids=[],results=[],pages=[];
let browser,orderEvidence,cleaned=false,step='preparación';
const check=(test,value)=>{assert.ok(value,test);results.push({test,state:'aprobado'});};
async function counts(){const rows={};for(const table of ['cliente','producto','pedido','detalle_pedido','personal']){const r=await admin.from(table).select('*',{count:'exact',head:true});if(r.error)throw new Error('No se pudo contar '+table);rows[table]=r.count;}return rows;}
const before=await counts();
const existing=await admin.auth.admin.listUsers({page:1,perPage:1000});if(existing.error)throw new Error('No se pudo inventariar Auth.');
const existingIds=new Set(existing.data.users.map(user=>user.id));
console.log('Preparación QA completada; iniciando navegador.');
async function track(page){
 const user=await page.evaluate(async()=>{const {supabase}=await import(globalThis.qaApiUrl);const r=await supabase.auth.getUser();return r.data.user?{id:r.data.user.id,anonymous:r.data.user.is_anonymous}:null;});
 if(!user||existingIds.has(user.id)||!user.anonymous)return;
 if(!ids.includes(user.id))ids.push(user.id);
 const marked=await admin.auth.admin.updateUserById(user.id,{app_metadata:{burgerhaus_guest_qa:runId}});if(marked.error)throw new Error('No se pudo marcar QA.');
 await mkdir('.npm-cache/guest-qa',{recursive:true});await writeFile('.npm-cache/guest-qa/fixtures.json',JSON.stringify({ref,runId,ids}));
 return user.id;
}
try{
 browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const contextA=await browser.newContext();
 await contextA.addInitScript(url=>{globalThis.qaApiUrl=url;},new URL('assets/generated/supabase-client.js',base).href);
 const A=await contextA.newPage();pages.push(A);
 step='checkout invitado';await A.goto(new URL('index.html',base).href,{waitUntil:'domcontentloaded'});
 console.log('Página abierta; comprobando carrito.');
 await A.locator('.btn-add').first().click();await A.click('#cart-toggle-btn');await A.locator('[data-cart-action="increase"]').first().click();
 const noSession=await A.evaluate(async()=>!(await(await import(globalThis.qaApiUrl)).supabase.auth.getSession()).data.session);
 check('Añadir al carrito no exige ni crea sesión',noSession);
 await A.click('#checkout-btn');await A.fill('#user-name','QA invitado');await A.fill('#user-phone','70000000');await A.fill('#user-address','Dirección ficticia QA');
 await A.locator('#checkout-form button[type="submit"]').evaluate(button=>{button.click();button.click();});
 await A.waitForURL(/orderId=/,{waitUntil:'domcontentloaded'});await A.getByText('Datos consultados y verificados.',{exact:true}).waitFor();
 const owner=await track(A);const id=new URL(A.url()).searchParams.get('orderId');
 console.log('Pedido registrado; verificando persistencia y aislamiento.');
 const saved=await A.evaluate(async id=>{const api=await import(globalThis.qaApiUrl);return {order:await api.pedido(id),profile:await api.verificarCliente(),orders:await api.pedidos(),staff:await api.esPersonal()};},id);
 check('Pedido real sin visitar el formulario de acceso',!!id&&!!owner);
 check('Cliente invitado coincide con propietario',saved.profile.id_cliente===owner&&saved.order.cliente_id===owner);
 check('Nombre y teléfono guardados en el pedido',saved.order.nombre_cliente==='QA invitado'&&saved.order.telefono_cliente==='70000000');
 check('Dos clics guardan un solo pedido',saved.orders.length===1);
 check('Detalle, precio y total correctos',saved.order.detalle_pedido.length===1&&saved.order.detalle_pedido[0].cantidad===2&&Number(saved.order.total)===90&&Number(saved.order.costo_envio)===15);
 check('Invitado sin privilegios de personal',saved.staff===false);
 orderEvidence={id:saved.order.id_pedido,total:saved.order.total,shipping:saved.order.costo_envio,lines:saved.order.detalle_pedido.map(line=>({product:line.producto_id,quantity:line.cantidad,price:line.precio_aplicado}))};
 step='persistencia';await A.reload({waitUntil:'domcontentloaded'});await A.getByText('Datos consultados y verificados.',{exact:true}).waitFor();
 check('Rastreo sigue disponible al actualizar',await A.evaluate(async id=>(await(await import(globalThis.qaApiUrl)).pedido(id)).id_pedido===id,id));
 const contextB=await browser.newContext();
 await contextB.addInitScript(url=>{globalThis.qaApiUrl=url;},new URL('assets/generated/supabase-client.js',base).href);
 const B=await contextB.newPage();pages.push(B);await B.goto(new URL('index.html',base).href,{waitUntil:'domcontentloaded'});
 step='aislamiento';await B.evaluate(async()=>{const api=await import(globalThis.qaApiUrl);await Promise.all([api.asegurarClienteCompra(),api.asegurarClienteCompra()]);});
 const other=await track(B);check('Otro navegador obtiene un invitado distinto',other&&other!==owner);
 const isolated=await B.evaluate(async id=>{const {supabase}=await import(globalThis.qaApiUrl);const rows=await supabase.from('pedido').select('id_pedido').eq('id_pedido',id);const changed=await supabase.rpc('cancelar_pedido',{p_pedido:id});return {rows:rows.data?.length,error:rows.error?.code,denied:!!changed.error};},id);
 check('Otro invitado no lee ni cancela el pedido',!isolated.error&&isolated.rows===0&&isolated.denied);
 check('Pedido de A permanece pendiente',await A.evaluate(async id=>(await(await import(globalThis.qaApiUrl)).pedido(id)).estado==='pendiente',id));
}catch(error){console.error('Prueba fallida:',step,error.message);results.push({test:step,state:'fallido',errorType:error.name});process.exitCode=1;}
finally{
 // Recoger una identidad QA creada antes de un posible timeout del checkout.
 for(const page of pages)if(!page.isClosed())await track(page).catch(()=>{});
 await browser?.close();
 for(const id of ids){
  const found=await admin.auth.admin.getUserById(id);if(!found.data.user?.is_anonymous||found.data.user.app_metadata.burgerhaus_guest_qa!==runId)throw new Error('No se elimina una identidad ajena.');
  const orders=await admin.from('pedido').select('id_pedido').eq('cliente_id',id);if(orders.error)throw new Error('No se pudo consultar QA.');
  for(const order of orders.data){const d=await admin.from('detalle_pedido').delete().eq('pedido_id',order.id_pedido);if(d.error)throw new Error('Detalles QA pendientes.');}
  for(const table of ['pedido','cliente']){const r=await admin.from(table).delete().eq(table==='pedido'?'cliente_id':'id_cliente',id);if(r.error)throw new Error('Limpieza QA pendiente.');}
  const r=await admin.auth.admin.deleteUser(id);if(r.error)throw new Error('Auth QA pendiente.');
 }
 const after=await counts();cleaned=JSON.stringify(before)===JSON.stringify(after);check('Conteos iniciales restaurados tras limpiar QA',cleaned);
 const report={time:new Date().toISOString(),base,projectRef:ref,runId,results,orderEvidence,before,after,cleaned,note:'Navegadores aislados sin correo/contraseña. Solo fixtures nuevas marcadas; tablas y RLS conservados. Pedido QA eliminado después de verificar persistencia.'};
 await writeFile('.docs/supabase-integration/GUEST_CHECKOUT_20261130.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
