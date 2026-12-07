import{chromium}from'playwright-core';import{mkdir,writeFile,readFile}from'node:fs/promises';import assert from'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3000/dist/';const folder=process.env.QA_EVIDENCE_DIR||'.npm-cache/performance-20261207/regression-local';await mkdir(folder,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});const results=[],errors=[];
const routes=['index.html','Menú/hamburguesas.html','Menú/combos.html','Menú/bebidas.html','Menú/acompanamientos.html','Menú/detalle-producto.html','Usuario/login.html','Rastreo de pedido/rastreo.html','Contacto/contacto.html'];
try{
for(const width of[320,360,390,414,768]){const context=await browser.newContext({viewport:{width,height:900},colorScheme:'light'});const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
for(const[i,path]of routes.entries()){
await p.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.body.dataset.catalogReady==='true');
await p.locator('img').evaluateAll(async imgs=>{await Promise.all(imgs.map(async img=>{img.loading='eager';try{await img.decode();}catch{}}));});
const state=await p.evaluate(()=>({theme:document.documentElement.dataset.theme,overflow:document.documentElement.scrollWidth>innerWidth+2,images:[...document.images].map(i=>({alt:i.alt,src:i.currentSrc,loaded:i.complete&&i.naturalWidth>0,width:i.getAttribute('width'),height:i.getAttribute('height')})),icons:[...document.querySelectorAll('.header i')].every(i=>getComputedStyle(i,':before').content!=='none')}));
assert.equal(state.theme,'dark');assert.equal(state.overflow,false,`${width} ${path} overflow`);assert.ok(state.images.every(i=>i.loaded),`${path} broken image`);assert.ok(state.icons,`${path} icons`);
if(width<993){await p.click('#hamburger-btn');assert.equal(await p.locator('#hamburger-btn').getAttribute('aria-expanded'),'true');await p.click('#hamburger-btn');}
if(width===390){await p.addScriptTag({path:'node_modules/axe-core/axe.min.js'});const a=await p.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));});assert.equal(a.length,0,JSON.stringify(a));await p.screenshot({path:`${folder}/390-${i}.png`,fullPage:true});}
results.push({width,path,...state});console.log(width,path,'OK');
}
await p.goto(new URL('index.html',base).href,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.body.dataset.catalogReady==='true');await p.locator('.btn-add').nth(0).click();await p.locator('.btn-add').nth(1).click();await p.click('#cart-toggle-btn');await p.locator('[data-cart-action=increase]').first().click();await p.locator('[data-cart-action=decrease]').first().click();await p.click('#checkout-btn');assert.equal(await p.locator('#checkout-modal').evaluate(e=>e.open),true);assert.equal(await p.locator('#user-name').isVisible(),true);await p.screenshot({path:`${folder}/${width}-checkout.png`,fullPage:true});await context.close();
}
assert.equal(errors.length,0,JSON.stringify(errors));
}finally{await browser.close();await writeFile(folder+'/results.json',JSON.stringify({time:new Date().toISOString(),base,results,errors},null,2));}
