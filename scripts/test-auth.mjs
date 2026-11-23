// QA: dos identidades temporales necesarias para aislamiento. No envía correos.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID, randomBytes } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const ref = 'bioaxsjlbfhsgpwtuoqb', url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
if (url !== `https://${ref}.supabase.co` || process.argv[2] !== '--confirm-target' || process.argv[3] !== ref) throw new Error('Confirma el proyecto de QA.');
const runId = randomUUID(), fixtures = [], results = [], network = [], failures = [];
const options = { auth: { persistSession:false, autoRefreshToken:false, detectSessionInUrl:false } };
const cli = await promisify(execFile)(process.execPath, ['node_modules/supabase/dist/supabase.js','projects','api-keys',`--remote=${ref}`,'--output-format','json'], { windowsHide:true });
const payload = JSON.parse(cli.stdout.split(/\r?\n/).find(line => line.startsWith('{"keys"')));
const adminKey = payload.keys.find(item => item.id === 'service_role')?.api_key;
if (!adminKey) throw new Error('No hay credencial privada de QA disponible.');
const admin = createClient(url, adminKey, options);
let browser;
const check = (name, value, expected) => { assert.ok(value, name); results.push({ name, expected, result:'aprobada' }); };
async function login(page, user) {
  await page.goto('http://127.0.0.1:3000/Usuario/login.html');
  await page.fill('#login-email',user.email); await page.fill('#login-password',user.password);
  await page.click('#login-form button[type="submit"]');
}
async function track(page) {
  page.on('response', response => {
    const parsed = new URL(response.url());
    if (parsed.origin === url && /^\/auth\/v1\//.test(parsed.pathname)) network.push({method:response.request().method(),path:parsed.pathname,status:response.status()});
  });
  page.on('requestfailed', request => {
    const parsed = new URL(request.url());
    if (parsed.origin === url) failures.push({path:parsed.pathname,error:request.failure()?.errorText});
  });
}
try {
  browser = await chromium.launch({executablePath:process.env.TEST_BROWSER_EXECUTABLE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  for (const [name, confirmed] of [['A',true],['B',false]]) {
    const user = {email:`burgerhaus-qa-auth-${runId}-${name.toLowerCase()}@example.com`,password:randomBytes(24).toString('base64url')};
    const created = await admin.auth.admin.createUser({...user,email_confirm:confirmed,app_metadata:{burgerhaus_auth_audit:runId}});
    if (created.error) throw new Error(`No se creó fixture ${name}: ${created.error.code}`);
    user.id=created.data.user.id; fixtures.push(user);
  }
  const [A,B]=fixtures;
  const context=await browser.newContext();
  const page=await context.newPage(); await track(page);
  await login(page,B);
  await page.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('email_not_confirmed'));
  check('E: correo no confirmado',true,'HTTP 400 email_not_confirmed, sin sesión');
  await page.fill('#login-email',A.email); await page.fill('#login-password','Clave-incorrecta-123!'); await page.click('#login-form button[type="submit"]');
  await page.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('invalid_credentials'));
  check('D: credenciales incorrectas',true,'HTTP 400 invalid_credentials');
  await login(page,A); await page.waitForURL('http://127.0.0.1:3000/index.html');
  await page.getByRole('button',{name:'Cerrar sesión',exact:true}).waitFor();
  check('C: login navegador con Auth',true,'POST /token 200 y sesión');
  await page.reload(); await page.getByRole('button',{name:'Cerrar sesión',exact:true}).waitFor();
  const own=await page.evaluate(async()=>{const {supabase}=await import('/assets/generated/supabase-client.js');const u=await supabase.auth.getUser();const profile=await supabase.from('cliente').select('id_cliente');return {id:u.data.user?.id,profile:profile.data,error:profile.error?.code};});
  check('H: sesión persiste tras recarga',own.id===A.id,'Mismo UUID Auth');
  check('I: Auth y cliente',!own.error&&own.profile.length===1&&own.profile[0].id_cliente===A.id,'Único cliente del UUID autenticado');
  const confirmed=await admin.auth.admin.updateUserById(B.id,{email_confirm:true}); if(confirmed.error)throw confirmed.error;
  const clientB=createClient(url,key,options); const signedB=await clientB.auth.signInWithPassword({email:B.email,password:B.password});
  check('C: segunda cuenta autorizada',!signedB.error,'Login B exitoso sin alterar A');
  const foreign=await clientB.from('cliente').select('id_cliente').eq('id_cliente',A.id);
  const update=await clientB.from('cliente').update({id_cliente:B.id}).eq('id_cliente',A.id);
  check('J: aislamiento A/B',!foreign.error&&foreign.data.length===0&&!!update.error,'B no lee ni modifica cliente A');
  check('Sin privilegios automáticos', (await clientB.rpc('es_personal')).data===false,'B no pertenece a personal');
  await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();
  await page.waitForURL('http://127.0.0.1:3000/Usuario/login.html');
  const session=await page.evaluate(async()=>{const {supabase}=await import('/assets/generated/supabase-client.js');return (await supabase.auth.getSession()).data.session;});
  check('F: logout local',session===null,'Sesión local eliminada');
  check('F: B conserva su sesión',!!(await clientB.auth.getUser()).data.user,'Logout A no cierra B');
  // Recuperación real por token privado QA: no llama a /recover ni envía correo.
  const recovery=await admin.auth.admin.generateLink({type:'recovery',email:A.email}); if(recovery.error)throw recovery.error;
  await page.goto('http://127.0.0.1:3000/Usuario/login.html?recovery=1');
  await page.evaluate(async hash=>{const {supabase}=await import('/assets/generated/supabase-client.js');const r=await supabase.auth.verifyOtp({token_hash:hash,type:'recovery'});if(r.error)throw new Error(r.error.code);},recovery.data.properties.hashed_token);
  const nextPassword=randomBytes(24).toString('base64url');
  await page.fill('#new-password',nextPassword);await page.fill('#confirm-password',nextPassword);await page.getByRole('button',{name:'Guardar contraseña',exact:true}).click();
  await page.waitForURL('http://127.0.0.1:3000/Usuario/login.html');
  A.password=nextPassword;await login(page,A);await page.waitForURL('http://127.0.0.1:3000/index.html');
  check('G: recuperación con token QA',true,'Contraseña cambiada y login posterior correcto; entrega de correo no probada');
  const controlled=await browser.newContext();const testPage=await controlled.newPage();await track(testPage);
  let signupCalls=0;
  await controlled.route('**/auth/v1/signup*',async route=>{signupCalls++;await new Promise(resolve=>setTimeout(resolve,250));await route.fulfill({status:429,contentType:'application/json',body:JSON.stringify({code:'over_email_send_rate_limit',error_code:'over_email_send_rate_limit',msg:'email rate limit exceeded'})});});
  await testPage.goto('http://127.0.0.1:3000/Usuario/login.html');await testPage.click('[data-tab="register"]');
  await testPage.fill('#register-name','QA');await testPage.fill('#register-email',A.email);await testPage.fill('#register-password',A.password);
  await testPage.evaluate(()=>{const form=document.getElementById('register-form');form.requestSubmit();form.requestSubmit();});
  await testPage.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('over_email_send_rate_limit'));
  await testPage.locator('#register-form').evaluate(form=>form.requestSubmit());
  check('B local: doble envío y cuota',signupCalls===1,'Una sola solicitud; respuesta 429 controlada, no es prueba de signup remoto');
  await controlled.route('**/auth/v1/token*',route=>route.abort('failed'));
  await login(testPage,A);
  await testPage.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('No se recibió respuesta HTTP'));
  check('Diagnóstico de red controlado', (await testPage.locator('#auth-feedback').textContent()).includes('/auth/v1/token'),'Endpoint y error original visibles; no prueba la causa histórica del navegador del usuario');
  await controlled.close();await context.close();
} catch(error) { results.push({name:'Fallo de QA',result:'falló',error:String(error.message).replace(/[\w.+-]+@[\w.-]+/g,'[correo oculto]')});process.exitCode=1; }
finally {
  await browser?.close();
  for(const user of fixtures) {
    const found=await admin.auth.admin.getUserById(user.id);
    if(found.data.user?.app_metadata.burgerhaus_auth_audit!==runId)throw new Error('No se limpia una identidad sin marca QA.');
    const orders=await admin.from('pedido').select('id_pedido').eq('cliente_id',user.id);
    if(orders.error||orders.data.length)throw new Error('No se eliminan pedidos durante esta prueba.');
    const removed=await admin.from('cliente').delete().eq('id_cliente',user.id);if(removed.error)throw new Error('Limpieza de cliente QA pendiente.');
    const deleted=await admin.auth.admin.deleteUser(user.id);if(deleted.error)throw new Error('Limpieza de Auth QA pendiente.');
  }
  await mkdir('.docs/supabase-integration',{recursive:true});
  const report={projectRef:ref,runId,time:new Date().toISOString(),browser:process.env.TEST_BROWSER_EXECUTABLE || 'Microsoft Edge headless con perfil QA nuevo; Chrome no disponible en este entorno',results,network,failures,cleaned:fixtures.length,publicSignup:'No ejecutado: cuota real agotada observada en logs; sin envíos adicionales',emailDelivery:'Pendiente de SMTP/buzón autorizado'};
  await writeFile('.docs/supabase-integration/AUTH_20261123.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
}
