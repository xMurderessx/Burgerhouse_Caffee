import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({executablePath: process.env.TEST_BROWSER_EXECUTABLE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless:true});
const results=[];
try {
  const context=await browser.newContext();
  const page=await context.newPage();
  let calls=0;
  await context.route('**/rest/v1/producto*', route => {
    calls++;
    return route.fulfill({status:503,contentType:'application/json',body:'{"message":"QA temporary failure","code":"QA"}'});
  });
  await page.goto('http://127.0.0.1:3000/',{waitUntil:'domcontentloaded'});
  await page.locator('#menu-loading-status[data-state="error"]').waitFor();
  assert.equal(calls,3); results.push('Tres intentos automáticos ante HTTP 503');
  assert.equal(await page.locator('.btn-add:enabled').count(),0); results.push('Añadir bloqueado sin conexión válida');
  await page.getByRole('button',{name:'Reintentar',exact:true}).click();
  await page.locator('#menu-loading-status[data-state="error"]').waitFor();
  assert.equal(calls,6); results.push('Reintentar consulta sin recargar');
  await page.screenshot({path:'.npm-cache/menu-retry-local.png',fullPage:true});
  await context.close();
  console.log(results);
} finally {
  await browser.close();
  await mkdir('.docs/supabase-integration',{recursive:true});
  await writeFile('.docs/supabase-integration/REINTENTOS_20261207.json',JSON.stringify({time:new Date().toISOString(),scope:'Local, errores HTTP controlados; no prueba compra real',results},null,2));
}
