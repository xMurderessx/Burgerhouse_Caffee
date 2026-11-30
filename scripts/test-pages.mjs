import {chromium} from 'playwright-core';
import {writeFile,mkdir} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.TEST_BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const results=[];
const base=process.env.TEST_BASE_URL || 'http://127.0.0.1:3000/';
await mkdir('.docs/supabase-integration/imagenes',{recursive:true});
const routes=['index.html','Menú/hamburguesas.html','Menú/combos.html','Menú/bebidas.html','Menú/acompanamientos.html','Menú/detalle-producto.html','Usuario/login.html','Rastreo de pedido/rastreo.html','Contacto/contacto.html'];
for(const width of [1440,768,390]) {
 const context=await browser.newContext({viewport:{width,height:900}});
 await context.route('**/*',route=>{const host=new URL(route.request().url()).hostname;return host===new URL(base).hostname||host==='bioaxsjlbfhsgpwtuoqb.supabase.co'?route.continue():route.abort();});
 const page=await context.newPage();
 for(const path of routes){
  const errors=[];const onError=error=>errors.push(error.message);page.on('pageerror',onError);
  const response=await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(1000);
  const fonts=await page.evaluate(async()=>{const fonts=await document.fonts.load('900 16px "Font Awesome 6 Free"');return fonts.length>0;});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
  const broken=await page.locator('img').evaluateAll(images=>images.filter(img=>img.complete&&!img.naturalWidth).length);
  if(width===390){const menu=page.locator('#hamburger-btn');await menu.click();if(await menu.getAttribute('aria-expanded')!=='true')errors.push('Menú móvil no abre');await menu.click();}
  const theme=page.locator('#theme-toggle-btn');if(await theme.count()){await theme.click();const state=await page.evaluate(()=>document.body.classList.contains('dark-mode'));await theme.click();if(!state)errors.push('Modo oscuro no activa');}
  results.push({path,width,http:response.status(),fontAwesome:fonts,overflow,brokenImages:broken,errors});
  if(path==='index.html'||path.includes('rastreo')||path.includes('login'))await page.screenshot({path:'.docs/supabase-integration/imagenes/ui-'+width+'-'+(path==='index.html'?'inicio':path.includes('rastreo')?'rastreo':'login')+'.png',fullPage:true,mask:[page.locator('input')]});
  page.off('pageerror',onError);
 }
 await context.close();
}
await browser.close();
const failures=results.filter(row=>row.http!==200||!row.fontAwesome||row.overflow||row.brokenImages||row.errors.length);
await writeFile('.docs/supabase-integration/PRUEBAS_PAGINAS.json',JSON.stringify({base,results,passed:results.length-failures.length,failed:failures.length},null,2));
console.log(JSON.stringify({passed:results.length-failures.length,failed:failures.length,failures}));
if(failures.length)process.exitCode=1;
