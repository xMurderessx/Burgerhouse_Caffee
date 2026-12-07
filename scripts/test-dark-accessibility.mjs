import {chromium} from 'playwright-core';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3000/';
const dir=process.env.QA_EVIDENCE_DIR||'.npm-cache/final-dark-audit/ui';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const routes=['index.html','Menú/hamburguesas.html','Menú/combos.html','Menú/bebidas.html','Menú/acompanamientos.html','Menú/detalle-producto.html','Usuario/login.html','Rastreo de pedido/rastreo.html','Contacto/contacto.html'];
const results=[];const errors=[];
try{
 for(const width of [360,390,768,1024,1440]){
  const context=await browser.newContext({viewport:{width,height:1000},colorScheme:'light'});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  for(const [i,path] of routes.entries()){
   await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.body.dataset.catalogReady==='true');
   const state=await page.evaluate(()=>({theme:document.documentElement.dataset.theme,bg:getComputedStyle(document.body).backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth+2}));
   assert.equal(state.theme,'dark');assert.equal(state.bg,'rgb(18, 18, 18)');
   let violations=[];
   if(width===390||width===1440){await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'});const r=await page.evaluate(async()=>await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}));violations=r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));await page.screenshot({path:`${dir}/${width}-${i}.png`,fullPage:true});}
   results.push({width,path,...state,violations});console.log(width,path,state.overflow?'OVERFLOW':'layout OK',violations.map(v=>v.id).join(','));
  }
  await context.close();
 }
 const c=await browser.newContext({colorScheme:'light'});const p=await c.newPage();
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.click('#theme-toggle-btn');assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'light');
 await p.goto(new URL('Contacto/contacto.html',base).href,{waitUntil:'domcontentloaded'});assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'light');
 const storage=await c.storageState();await c.close();const reopened=await browser.newContext({storageState:storage,colorScheme:'dark'});const rp=await reopened.newPage();
 await rp.goto(base,{waitUntil:'domcontentloaded'});assert.equal(await rp.evaluate(()=>document.documentElement.dataset.theme),'light');await rp.click('#theme-toggle-btn');await rp.reload({waitUntil:'domcontentloaded'});assert.equal(await rp.evaluate(()=>document.documentElement.dataset.theme),'dark');await rp.keyboard.press('Tab');const focused=await rp.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle);assert.notEqual(focused,'none');await reopened.close();
 console.log('Preferencia clara/oscura persiste al navegar, recargar y reabrir contexto; foco visible');
 assert.equal(results.filter(r=>r.overflow||r.violations.length).length,0,'La matriz debe quedar sin desbordamientos ni infracciones axe detectadas');
 assert.equal(errors.length,0,'Sin excepciones JavaScript');
}finally{await browser.close();await writeFile(dir+'/results.json',JSON.stringify({time:new Date().toISOString(),base,results,errors},null,2));}
