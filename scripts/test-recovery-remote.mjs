// Solo ejecutar con aprobación expresa: una identidad QA, sin envío de correo.
import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright-core';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID, randomBytes } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const ref='bioaxsjlbfhsgpwtuoqb',url=process.env.SUPABASE_URL;
if(url!==`https://${ref}.supabase.co`||process.argv[2]!=='--confirm-target'||process.argv[3]!==ref)throw new Error('Destino QA no confirmado.');
const runId=randomUUID(),results=[],network=[];
const raw=await promisify(execFile)(process.execPath,['node_modules/supabase/dist/supabase.js','projects','api-keys',`--remote=${ref}`,'--output-format','json'],{windowsHide:true});
const keys=JSON.parse(raw.stdout.split(/\r?\n/).find(line=>line.startsWith('{"keys"')));
const privateKey=keys.keys.find(item=>item.id==='service_role')?.api_key;
if(!privateKey)throw new Error('Sin acceso privado para QA.');
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const admin=createClient(url,privateKey,options);
const user={email:`burgerhaus-qa-recovery-${runId}@example.com`,password:randomBytes(24).toString('base64url')};
let browser,step='preparación',cleaned=false;
const check=(name,value)=>{assert.ok(value,name);results.push({test:name,state:'aprobado'});};
try{
  browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  step='crear identidad QA';
  const created=await admin.auth.admin.createUser({...user,email_confirm:true,app_metadata:{burgerhaus_recovery_qa:runId}});
  if(created.error)throw new Error('No se creó identidad QA.');user.id=created.data.user.id;
  await mkdir('.npm-cache/recovery-qa',{recursive:true});
  await writeFile('.npm-cache/recovery-qa/fixture.json',JSON.stringify({ref,runId,id:user.id,cleaned:false}));
  const context=await browser.newContext();const page=await context.newPage();
  page.on('response',response=>{const u=new URL(response.url());if(u.origin===url)network.push({path:u.pathname,status:response.status(),method:response.request().method()});});
  step='login normal';
  await page.goto('http://127.0.0.1:3000/Usuario/login.html');
  await page.fill('#login-email',user.email);await page.fill('#login-password',user.password);await page.click('#login-form button[type="submit"]');
  await page.waitForURL('http://127.0.0.1:3000/index.html');await page.getByRole('button',{name:'Cerrar sesión',exact:true}).waitFor();
  check('Login previo con cuenta QA existente',true);
  step='rechazar ruta sin enlace';
  await page.goto('http://127.0.0.1:3000/Usuario/login.html?recovery=1');
  await page.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('por sí sola'));
  check('Sesión ordinaria y query no autorizan recuperación',await page.getByRole('button',{name:'Guardar contraseña',exact:true}).isDisabled());
  step='generar enlace QA sin correo';
  const link=await admin.auth.admin.generateLink({type:'recovery',email:user.email,options:{redirectTo:'http://127.0.0.1:3000/Usuario/login.html?recovery=1'}});
  if(link.error)throw new Error('No se generó enlace QA.');
  step='abrir enlace real y redirección';
  // Tokens solo en memoria/URL del contexto aislado; nunca se imprimen ni se archivan.
  await page.goto(link.data.properties.action_link);
  await page.waitForFunction(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent==='Guardar contraseña');return b&&!b.disabled;});
  check('Enlace /verify real redirige al formulario autorizado',new URL(page.url()).pathname==='/Usuario/login.html');
  step='recargar recuperación';await page.reload();
  await page.waitForFunction(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent==='Guardar contraseña');return b&&!b.disabled;});
  check('Sesión de recuperación persiste al actualizar',true);
  step='contraseñas distintas';
  const password=randomBytes(24).toString('base64url');
  await page.fill('#new-password',password);await page.fill('#confirm-password','Otra-Clave-123!');await page.getByRole('button',{name:'Guardar contraseña',exact:true}).click();
  await page.getByText('Las contraseñas no coinciden.',{exact:true}).waitFor();
  check('Confirmación diferente no actualiza Auth',!network.some(row=>row.path==='/auth/v1/user'&&row.method==='PUT'));
  step='guardar contraseña nueva';await page.fill('#confirm-password',password);await page.getByRole('button',{name:'Guardar contraseña',exact:true}).click();
  await page.waitForURL('http://127.0.0.1:3000/Usuario/login.html');
  check('updateUser y logout local terminan correctamente',network.some(row=>row.path==='/auth/v1/user'&&row.method==='PUT'&&row.status===200));
  step='login con nueva contraseña';await page.fill('#login-email',user.email);await page.fill('#login-password',password);await page.click('#login-form button[type="submit"]');
  await page.waitForURL('http://127.0.0.1:3000/index.html');await page.getByRole('button',{name:'Cerrar sesión',exact:true}).waitFor();
  await page.reload();await page.getByRole('button',{name:'Cerrar sesión',exact:true}).waitFor();
  check('Nueva contraseña y persistencia de sesión funcionan',true);
  const publicClient=createClient(url,process.env.SUPABASE_PUBLISHABLE_KEY,options);
  const old=await publicClient.auth.signInWithPassword({email:user.email,password:user.password});
  check('La contraseña anterior queda rechazada',old.error?.code==='invalid_credentials');
  await context.close();
}catch(error){results.push({test:step,state:'fallido',errorType:error.name});process.exitCode=1;}
finally{
  await browser?.close();
  if(user.id){
    const found=await admin.auth.admin.getUserById(user.id);
    if(found.data.user?.app_metadata.burgerhaus_recovery_qa!==runId)throw new Error('Fixture sin marca QA; no se elimina.');
    const orders=await admin.from('pedido').select('id_pedido').eq('cliente_id',user.id);
    if(orders.error||orders.data.length)throw new Error('No se modifican pedidos durante QA recovery.');
    const profile=await admin.from('cliente').delete().eq('id_cliente',user.id);if(profile.error)throw new Error('Limpieza QA de cliente pendiente.');
    const deleted=await admin.auth.admin.deleteUser(user.id);if(deleted.error)throw new Error('Limpieza QA Auth pendiente.');
    cleaned=true;await writeFile('.npm-cache/recovery-qa/fixture.json',JSON.stringify({ref,runId,cleaned:true}));
  }
  const report={time:new Date().toISOString(),projectRef:ref,runId,results,network,cleaned,note:'Una identidad QA; enlace auténtico generado sin SMTP; entrega de correo real pendiente. No se cambió configuración ni datos de cuentas existentes.'};
  await writeFile('.docs/supabase-integration/RECOVERY_REAL_20261123.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
