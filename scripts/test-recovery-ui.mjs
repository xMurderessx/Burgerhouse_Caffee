// Respuestas interceptadas: no envía correos ni crea cuentas.
import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const results=[];
try{
 for(const mode of ['success','rate-limit','network']){
  const context=await browser.newContext();const page=await context.newPage();let calls=0,validRequest=false;
  await context.route('**/auth/v1/recover*',async route=>{
   calls++;const request=route.request(),body=request.postDataJSON(),url=new URL(request.url());
   validRequest=request.method()==='POST'&&body.email==='qa-recovery@example.com'&&url.searchParams.get('redirect_to')==='http://127.0.0.1:3000/Usuario/login.html?recovery=1';
   await new Promise(resolve=>setTimeout(resolve,150));
   if(mode==='network')return route.abort('failed');
   return route.fulfill({status:mode==='success'?200:429,headers:{'content-type':'application/json','retry-after':'120','access-control-expose-headers':'retry-after'},body:mode==='success'?'{}':JSON.stringify({code:'over_email_send_rate_limit',error_code:'over_email_send_rate_limit',msg:'email rate limit exceeded'})});
  });
  await page.goto('http://127.0.0.1:3000/Usuario/login.html');await page.fill('#login-email','qa-recovery@example.com');
  await page.getByRole('button',{name:'Recuperar contraseña',exact:true}).evaluate(button=>{button.click();button.click();});
  const expected=mode==='success'?'Si el correo es elegible':mode==='rate-limit'?'over_email_send_rate_limit':'No se recibió respuesta HTTP';
  await page.waitForFunction(expected=>document.getElementById('auth-feedback').textContent.includes(expected),expected);
  assert.equal(calls,1);assert.ok(validRequest);
  if(mode==='network')assert.match(await page.locator('#auth-feedback').textContent(),/solicitar recuperación de contraseña.*\/auth\/v1\/recover/);
  const wait=await page.evaluate(()=>Number(localStorage.getItem('burgerhausAuthEmailUntil'))-Date.now());
  assert.ok(wait>(mode==='rate-limit'?115000:55000),`${mode}: pausa restante ${wait}ms`);
  await page.getByRole('button',{name:'Recuperar contraseña',exact:true}).click();assert.equal(calls,1);
  results.push({test:mode,requestShape:true,singleRequest:true,cooldown:true,state:'aprobado'});await context.close();
 }
 const context=await browser.newContext();const page=await context.newPage();
 await page.goto('http://127.0.0.1:3000/Usuario/login.html?recovery=1');
 await page.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('por sí sola'));
 assert.ok(await page.getByRole('button',{name:'Guardar contraseña',exact:true}).isDisabled());
 results.push({test:'Ruta sin token/sesión de recuperación no permite guardar',state:'aprobado'});
 await page.goto('http://127.0.0.1:3000/Usuario/login.html?recovery=1#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
 await page.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('invalid or has expired'));
 assert.ok(await page.getByRole('button',{name:'Guardar contraseña',exact:true}).isDisabled());
 results.push({test:'Enlace expirado presenta error y no permite guardar',state:'aprobado'});
 await context.close();
}finally{await browser.close();}
await writeFile('.docs/supabase-integration/RECOVERY_UI_20261123.json',JSON.stringify({time:new Date().toISOString(),type:'Pruebas controladas sin envíos remotos',results},null,2));
console.log(JSON.stringify({passed:results.length,results}));
