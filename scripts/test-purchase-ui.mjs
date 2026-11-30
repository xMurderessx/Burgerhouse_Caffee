import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
const base=process.env.TEST_BASE_URL || 'http://127.0.0.1:3000/';
const browser=await chromium.launch({executablePath:process.env.TEST_BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const results=[],errors=[];
const check=(name,condition)=>{assert.ok(condition,name);results.push(name);};
try {
 const page=await browser.newPage();page.on('pageerror',error=>errors.push(error.message));
 await page.goto(new URL('index.html',base).href,{waitUntil:'domcontentloaded'});
 await page.locator('.btn-add:enabled').first().waitFor();
 const buttons=page.locator('.btn-add');
 await buttons.nth(0).click();await buttons.nth(0).click();await buttons.nth(1).click();
 await page.click('#cart-toggle-btn');
 const cart=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('burgerhausCart')));
 check('Productos iguales y distintos',(await cart()).length===2&&(await cart())[0].quantity===2);
 await page.locator('[data-cart-action="increase"]').first().click();
 check('Aumentar cantidad',(await cart())[0].quantity===3);
 await page.locator('[data-cart-action="decrease"]').first().click();
 check('Disminuir cantidad',(await cart())[0].quantity===2);
 const subtotal=(await cart()).reduce((sum,p)=>sum+p.price*p.quantity,0);
 const amount=async id=>Number((await page.locator(id).textContent()).match(/[0-9]+(?:\.[0-9]+)?/)?.[0]);
 check('Subtotal exacto',await amount('#cart-subtotal')===subtotal);
 check('Total con envío',await amount('#cart-total')===subtotal+15);
 await page.locator('[data-cart-action="remove"]').last().click();
 check('Eliminar producto',(await cart()).length===1);
 await page.click('#checkout-btn');await page.check('[name="deliveryMethod"][value="pickup"]');
 check('Recojo sin envío',await amount('#cart-shipping')===0&&await amount('#cart-total')===90);
 await page.fill('#user-name','QA');await page.fill('#user-phone','abc');await page.fill('#user-address','Local');
 await page.locator('#checkout-form [type="submit"]').click();
 await page.getByText('Introduce tu nombre y un teléfono válido de al menos 7 dígitos.',{exact:true}).waitFor();
 check('Teléfono inválido no crea pedido',await page.evaluate(async url=>!(await(await import(url)).supabase.auth.getSession()).data.session,new URL('assets/generated/supabase-client.js',base).href));
 for(const path of ['Menú/hamburguesas.html','Menú/combos.html']){
   await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});await page.locator('#menu-grid button').first().waitFor();
   check(path+' imágenes',await page.locator('#menu-grid .product-card img').count()>0);
   check(path+' descripciones',await page.locator('#menu-grid .product-card p').first().textContent()!=='');
   await page.locator('#menu-grid button').first().click();
 }
 check('Sin excepciones JavaScript',errors.length===0);
 await mkdir('.docs/supabase-integration',{recursive:true});
 await writeFile('.docs/supabase-integration/PURCHASE_UI_20261130.json',JSON.stringify({base,results,errors},null,2));
 console.log(JSON.stringify({base,passed:results.length,results,errors},null,2));
} finally {await browser.close();}
