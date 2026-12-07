import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3001/';
const browser=await chromium.launch({executablePath:process.env.TEST_BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const results=[],errors=[];
const check=(test,value)=>{assert.ok(value,test);results.push({test,passed:true});console.log('OK:',test);};
async function testContext(){const context=await browser.newContext({colorScheme:'dark'});const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));return {context,page};}
try{
 const {context,page}=await testContext();let release;
 const gate=new Promise(resolve=>{release=resolve;});
 await context.route('**/rest/v1/producto*',async route=>{await gate;await route.continue();});
 await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('#menu-loading-status').waitFor();
 check('Carga visible mientras se espera a Supabase',(await page.locator('#menu-loading-status').textContent())==='Cargando nuestro menú…'&&await page.locator('#menu-grid').getAttribute('aria-busy')==='true');
 check('No permite añadir productos sin cargar',await page.locator('.btn-add:enabled').count()===0&&await page.locator('#info-add-btn').isDisabled());
 check('Mensaje respeta colores del tema',await page.locator('#menu-loading-status').evaluate(el=>getComputedStyle(el).color===getComputedStyle(document.body).color));
 release();await page.waitForFunction(()=>document.body.dataset.catalogReady==='true');
 check('Mensaje desaparece automáticamente',await page.locator('#menu-loading-status').isHidden()&&await page.locator('#menu-grid').getAttribute('aria-busy')==='false');
 check('Añadir se habilita con catálogo disponible',await page.locator('.btn-add:enabled').count()===16);await context.close();

 const failed=await testContext();await failed.context.route('**/rest/v1/producto*',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Fallo controlado de catálogo',code:'QA_CATALOG'})}));
 await failed.page.goto(base,{waitUntil:'domcontentloaded'});await failed.page.locator('#menu-loading-status[data-state="error"]').waitFor();
 check('Error de catálogo se distingue de carga',(await failed.page.locator('#menu-loading-status').textContent()).includes('No pudimos cargar el menú')&&await failed.page.locator('#menu-grid').getAttribute('aria-busy')==='false');
 check('Catálogo fallido mantiene Añadir bloqueado',await failed.page.locator('.btn-add:enabled').count()===0);await failed.context.close();

 const timeout=await testContext();let lateResponse;
 const delayed=new Promise(resolve=>{lateResponse=resolve;});
 await timeout.context.route('**/rest/v1/producto*',async route=>{await delayed;await route.fulfill({status:200,contentType:'application/json',body:'[]'});});
 await timeout.page.goto(base,{waitUntil:'domcontentloaded'});await timeout.page.locator('#menu-loading-status').waitFor();
 await timeout.page.locator('#menu-loading-status[data-state="error"]').waitFor({timeout:25000});
 check('Carga no queda indefinida: plazo máximo de 20 segundos',(await timeout.page.locator('#menu-loading-status').textContent()).includes('No pudimos cargar el menú')&&await timeout.page.locator('#menu-grid').getAttribute('aria-busy')==='false');
 lateResponse();await timeout.page.waitForTimeout(500);
 check('Respuesta tardía no activa controles después del error',await timeout.page.locator('.btn-add:enabled').count()===0&&await timeout.page.locator('#menu-loading-status').getAttribute('data-state')==='error');
 await timeout.context.close();check('Sin excepciones JavaScript',errors.length===0);
}finally{
 await browser.close();await mkdir('.docs/supabase-integration',{recursive:true});
 const suffix=new URL(base).hostname==='127.0.0.1'?'LOCAL':'PUBLICO';
 await writeFile(`.docs/supabase-integration/UX_CARGA_${suffix}_20261207.json`,JSON.stringify({time:new Date().toISOString(),base,results,errors},null,2));
 console.log(JSON.stringify({base,passed:results.length,errors}));
}
