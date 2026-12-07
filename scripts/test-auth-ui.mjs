// Respuestas controladas: no crea usuarios ni envía correos a Supabase.
import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const results=[];
try {
  const context=await browser.newContext();const page=await context.newPage();
  let count=0;
  await context.route('**/auth/v1/signup*',async route=>{count++;await new Promise(resolve=>setTimeout(resolve,250));await route.fulfill({status:429,contentType:'application/json',body:JSON.stringify({code:'over_email_send_rate_limit',error_code:'over_email_send_rate_limit',msg:'email rate limit exceeded'})});});
  await page.goto('http://127.0.0.1:3000/Usuario/login.html');await page.click('[data-tab="register"]');
  await page.fill('#register-name','QA local');await page.fill('#register-email','qa-local@example.com');await page.fill('#register-password','Solo-Prueba-123!');
  await page.fill('#register-phone','70000000');await page.fill('#register-confirm','Solo-Prueba-123!');
  await page.evaluate(()=>{const form=document.getElementById('register-form');form.requestSubmit();form.requestSubmit();});
  await page.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('over_email_send_rate_limit'));
  assert.equal(count,1);results.push('Doble submit produce una sola petición; HTTP 429 y cuota diferenciados');
  await page.locator('#register-form').evaluate(form=>form.requestSubmit());assert.equal(count,1);results.push('Reintento inmediato bloqueado sin otro envío');
  await context.route('**/auth/v1/token*',route=>route.abort('failed'));
  await page.click('[data-tab="login"]');await page.fill('#login-email','qa-local@example.com');await page.fill('#login-password','Solo-Prueba-123!');await page.click('#login-form button[type="submit"]');
  await page.waitForFunction(()=>document.getElementById('auth-feedback').textContent.includes('No se recibió respuesta HTTP'));
  const message=await page.locator('#auth-feedback').textContent();assert.match(message,/POST https:\/\/bioaxsjlbfhsgpwtuoqb.supabase.co\/auth\/v1\/token/);assert.match(message,/Failed to fetch/);
  results.push('Fallo de transporte controlado muestra método, endpoint y error original sin atribuir causa no observada');
  await context.close();
} finally {await browser.close();}
await writeFile('.npm-cache/final-dark-audit/AUTH_UI_20261207.json',JSON.stringify({time:new Date().toISOString(),type:'Respuestas controladas, sin registro remoto',results},null,2));
console.log(JSON.stringify({passed:results.length,results}));
