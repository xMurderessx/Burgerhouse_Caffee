import {chromium} from 'playwright-core';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base='https://xmurderessx.github.io/Burgerhouse_Caffee/';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const results=[];
try{
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900}});const page=await context.newPage();
  for(const path of ['index.html','Menú/hamburguesas.html','Menú/combos.html','Menú/bebidas.html','Menú/acompanamientos.html','Menú/detalle-producto.html']){
   await page.goto(new URL(path,base).href);await page.waitForFunction(()=>document.body.dataset.catalogReady==='true');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,`overflow ${path} ${width}`);
   results.push({path,width,catalogReady:true,noOverflow:true});
  }
  const audit=await page.evaluate(async base=>{const api=await import(new URL('assets/generated/supabase-client.js',base).href);const products=await api.catalogo();let rejected=0;for(const [name,phone] of [['','70000000'],['QA','']]){try{await api.crearPedido([], '', 'pickup','cash',name,phone);}catch{rejected++;}}return {products,rejected};},base);
  assert.equal(audit.rejected,2);
  const source=JSON.parse(await readFile('data/catalogo-recuperado.json','utf8')).products;
  assert.ok(source.every(s=>audit.products.some(p=>p.nombre===s.name&&Number(p.precio_catalogo)===s.price&&p.imagen===s.image&&p.descripcion===s.description&&p.categoria===s.category&&p.disponible)));
  results.push({width,metadataMatches:true,missingContactRejected:true});await context.close();
 }
 console.log(JSON.stringify(results));
}finally{await browser.close();await writeFile('.docs/supabase-integration/CATALOGO_PUBLICO_20261207.json',JSON.stringify({time:new Date().toISOString(),base,results},null,2));}
