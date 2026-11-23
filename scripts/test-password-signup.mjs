// Dos registros públicos QA, sin SMTP ni confirmaciones administrativas de terceros.
import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright-core';
import { randomUUID, randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const ref='bioaxsjlbfhsgpwtuoqb',url=process.env.SUPABASE_URL;
if(url!==`https://${ref}.supabase.co`||process.argv[2]!=='--confirm-target'||process.argv[3]!==ref)throw new Error('Destino incorrecto.');
const runId=randomUUID(),results=[],network=[],fixtures=[];
const cli=await promisify(execFile)(process.execPath,['node_modules/supabase/dist/supabase.js','projects','api-keys',`--remote=${ref}`,'--output-format','json'],{windowsHide:true});
const keys=JSON.parse(cli.stdout.split(/\r?\n/).find(line=>line.startsWith('{"keys"')));
const admin=createClient(url,keys.keys.find(key=>key.id==='service_role').api_key,{auth:{persistSession:false,autoRefreshToken:false}});
const existing=await admin.auth.admin.listUsers({page:1,perPage:1000});if(existing.error)throw new Error('No se pudo inventariar Auth.');
const before=existing.data.users.map(user=>({id:user.id,confirmed:user.email_confirmed_at||null}));
let browser,step='preparación',cleaned=false;
const check=(name,condition)=>{assert.ok(condition,name);results.push({test:name,state:'aprobado'});};
async function fixtureList(){await mkdir('.npm-cache/password-signup',{recursive:true});await writeFile('.npm-cache/password-signup/fixtures.json',JSON.stringify({ref,runId,ids:fixtures.map(u=>u.id)}));}
try{
 browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 for(const label of ['A','B']){
  step=`registro ${label}`;
  const user={email:`burgerhaus-qa-password-${runId}-${label.toLowerCase()}@example.com`,password:randomBytes(24).toString('base64url')};
  const context=await browser.newContext(),page=await context.newPage();user.context=context;user.page=page;
  page.on('response',response=>{const u=new URL(response.url());if(u.origin===url)network.push({path:u.pathname,method:response.request().method(),status:response.status()});});
  await page.goto('http://127.0.0.1:3000/Usuario/login.html');await page.click('[data-tab="register"]');
  await page.fill('#register-name',`QA ${label}`);await page.fill('#register-email',user.email);await page.fill('#register-password',user.password);
  const response=page.waitForResponse(r=>r.url().includes('/auth/v1/signup')&&r.request().method()==='POST');
  await page.locator('#register-form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});
  const signup=await response;
  // Registrar la identidad creada incluso si falla después la redirección.
  const listed=await admin.auth.admin.listUsers({page:1,perPage:1000});if(listed.error)throw new Error('No se pudo inspeccionar QA.');
  const found=listed.data.users.find(candidate=>candidate.email===user.email);
  if(found){user.id=found.id;fixtures.push(user);await fixtureList();const marked=await admin.auth.admin.updateUserById(user.id,{app_metadata:{burgerhaus_password_qa:runId}});if(marked.error)throw new Error('No se pudo marcar QA.');}
  check(`Registro público ${label} devuelve HTTP 200`,signup.status()===200);
  check(`Auth ${label} autoconfirmado sin solicitud de correo`,!!found?.email_confirmed_at&&!found.confirmation_sent_at);
  await page.waitForURL('http://127.0.0.1:3000/index.html');await page.getByRole('button',{name:'Cerrar sesión',exact:true}).waitFor();
  const profile=await page.evaluate(async()=>{const api=await import('/assets/generated/supabase-client.js');return api.verificarCliente();});
  check(`Sesión inmediata y cliente único ${label}`,profile.id_cliente===user.id);
  await page.reload();await page.getByRole('button',{name:'Cerrar sesión',exact:true}).waitFor();
  check(`Persistencia ${label}`,true);
 }
 check('Doble submit no duplica las dos altas',network.filter(row=>row.path==='/auth/v1/signup').length===2);
 const [A,B]=fixtures;
 step='aislamiento';
 const isolation=await B.page.evaluate(async id=>{const {supabase}=await import('/assets/generated/supabase-client.js');const read=await supabase.from('cliente').select('id_cliente').eq('id_cliente',id);const update=await supabase.from('cliente').update({id_cliente:id}).eq('id_cliente',id);return {read:read.data?.length,error:read.error?.code,denied:!!update.error,staff:(await supabase.rpc('es_personal')).data};},A.id);
 check('B no consulta ni modifica cliente A',!isolation.error&&isolation.read===0&&isolation.denied);
 check('Registro público no concede personal',isolation.staff===false);
 step='logout y login';
 await A.page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();await A.page.waitForURL('http://127.0.0.1:3000/Usuario/login.html');
 check('Logout devuelve al formulario y elimina sesión',await A.page.evaluate(async()=>!(await(await import('/assets/generated/supabase-client.js')).supabase.auth.getSession()).data.session));
 const stillB=await B.page.evaluate(async()=>{const {supabase}=await import('/assets/generated/supabase-client.js');return (await supabase.auth.getUser()).data.user?.id;});
 check('Logout A no mezcla ni elimina sesión B',stillB===B.id);
 await A.page.fill('#login-email',A.email);await A.page.fill('#login-password','Clave-incorrecta-123!');await A.page.click('#login-form button[type="submit"]');
 await A.page.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('invalid_credentials'));check('Contraseña incorrecta rechazada',true);
 await A.page.fill('#login-password',A.password);await A.page.click('#login-form button[type="submit"]');await A.page.waitForURL('http://127.0.0.1:3000/index.html');check('Login posterior por correo y contraseña',true);
 step='duplicado';await A.page.goto('http://127.0.0.1:3000/Usuario/login.html');await A.page.click('[data-tab="register"]');await A.page.fill('#register-name','QA duplicado');await A.page.fill('#register-email',A.email);await A.page.fill('#register-password',A.password);
 await A.page.click('#register-form button[type="submit"]');await A.page.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('ya existe'));
 check('Duplicado presenta mensaje para iniciar sesión',true);
 check('No se usaron OTP, enlaces ni recover para entrar',!network.some(row=>/\/auth\/v1\/(otp|verify|recover)/.test(row.path)));
}catch(error){results.push({test:step,state:'fallido',errorType:error.name});process.exitCode=1;}
finally{
 await browser?.close();
 for(const user of fixtures){
  const found=await admin.auth.admin.getUserById(user.id);if(found.data.user?.app_metadata.burgerhaus_password_qa!==runId)throw new Error('QA sin marca; limpieza detenida.');
  const orders=await admin.from('pedido').select('id_pedido').eq('cliente_id',user.id);if(orders.error||orders.data.length)throw new Error('No se borran pedidos.');
  const removed=await admin.from('cliente').delete().eq('id_cliente',user.id);if(removed.error)throw new Error('Cliente QA sin limpiar.');
  const deleted=await admin.auth.admin.deleteUser(user.id);if(deleted.error)throw new Error('Auth QA sin limpiar.');
 }
 const after=await admin.auth.admin.listUsers({page:1,perPage:1000});if(after.error)throw new Error('No se verificó inventario final.');
 cleaned=fixtures.every(user=>!after.data.users.some(row=>row.id===user.id));
 const unchanged=before.every(user=>after.data.users.some(row=>row.id===user.id&&(row.email_confirmed_at||null)===user.confirmed));
 check('Cuentas anteriores conservan su confirmación y UUID',unchanged);
 const report={time:new Date().toISOString(),projectRef:ref,runId,results,network,cleaned,existing:{total:before.length,confirmed:before.filter(u=>u.confirmed).length,pending:before.filter(u=>!u.confirmed).length,unchanged},note:'Altas por formulario público con sesión real; administración privada solo marca y limpia las identidades QA creadas por esta ejecución.'};
 await writeFile('.docs/supabase-integration/PASSWORD_SIGNUP_20261123.json',JSON.stringify(report,null,2));await fixtureList();console.log(JSON.stringify(report,null,2));
}
