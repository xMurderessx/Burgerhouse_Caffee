// Solo catálogo remoto y carrito de borrador en perfil aislado. Sin compras.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
let evidence;
try {
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:3000/index.html');
  await page.waitForFunction(()=>document.querySelector('.btn-add')?.disabled===false);
  const products=await page.evaluate(async()=>{const api=await import('/assets/generated/supabase-client.js');return api.catalogo();});
  const cards=await page.locator('.product-card').evaluateAll(cards=>cards.map(card=>({name:card.querySelector('h3').textContent.trim(),price:Number(card.dataset.price)})));
  for(const card of cards) assert.ok(products.some(product=>product.nombre===card.name&&Number(product.precio_catalogo)===card.price));
  await page.locator('.btn-add').first().click();
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('burgerhausCart')));
  const initial=await saved();
  assert.equal(initial.length,1);assert.equal(initial[0].productIds[0],products.find(product=>product.nombre===cards[0].name).id_producto);
  await page.click('#cart-toggle-btn');await page.locator('[data-cart-action="increase"]').first().click();assert.equal((await saved())[0].quantity,2);
  await page.locator('[data-cart-action="decrease"]').first().click();assert.equal((await saved())[0].quantity,1);
  await page.locator('[data-cart-action="remove"]').first().click();assert.equal((await saved()).length,0);
  evidence={observedAt:new Date().toISOString(),source:'Supabase real + Edge con almacenamiento nuevo',catalogCount:products.length,displayedCards:cards.length,namesAndPricesMatch:true,cartRealProductIds:true,increase:true,decrease:true,remove:true,columns:Object.keys(products[0]),note:'Sin checkout ni escrituras en Supabase; no se infiere stock de la existencia de productos.'};
} finally {await browser.close();}
await writeFile('.docs/supabase-integration/AUDITORIA_CATALOGO_20261123.json',JSON.stringify(evidence,null,2));
console.log(JSON.stringify(evidence));
