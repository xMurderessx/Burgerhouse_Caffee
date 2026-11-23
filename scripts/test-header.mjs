import {chromium} from 'playwright-core';
import {writeFile,readFile} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.TEST_BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
const css=await readFile('assets/fontawesome/css/all.min.css','utf8');
for(const icon of ['house','utensils','circle-info','clock-rotate-left','right-to-bracket','moon','cart-shopping'])if(!css.includes('.fa-'+icon+':'))throw new Error('Icono ausente: '+icon);
const routes=['index.html','Menú/hamburguesas.html','Menú/combos.html','Menú/bebidas.html','Menú/acompanamientos.html','Menú/detalle-producto.html','Usuario/login.html','Rastreo de pedido/rastreo.html','Contacto/contacto.html'];
const results=[];
for(const width of [1440,768,390]){
 const context=await browser.newContext({viewport:{width,height:900}});
 await context.route('**/*',route=>{const host=new URL(route.request().url()).hostname;return ['127.0.0.1','bioaxsjlbfhsgpwtuoqb.supabase.co'].includes(host)?route.continue():route.abort();});
 const page=await context.newPage();
 for(const path of routes){
  const errors=[];const onError=error=>errors.push(error.message);page.on('pageerror',onError);
  await page.goto('http://127.0.0.1:3000/'+path,{waitUntil:'domcontentloaded'});
  await page.locator('#login-btn.header-icon').waitFor();
  const font=await page.evaluate(async()=> (await document.fonts.load('900 16px "Font Awesome 6 Free"')).length>0);
  if(width<993)await page.click('#hamburger-btn');
  const state=await page.evaluate(()=>{
    const icons=[...document.querySelectorAll('.header .header-icon')];
    const links=[...document.querySelectorAll('.nav__link')];
    const boxes=icons.filter(el=>el.getBoundingClientRect().width && el.getBoundingClientRect().height).map(el=>el.getBoundingClientRect());
    let overlap=false;for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)overlap=true;}
    return {duplicates:links.filter(el=>el.getAttribute('aria-label')==='Iniciar Sesión').length,
      rightLogin:document.getElementById('login-btn').getBoundingClientRect().width>0,
      accessible:icons.every(el=>el.getAttribute('aria-label')&&el.title&&el.querySelector('i[aria-hidden="true"]')),
      overflow:document.documentElement.scrollWidth>innerWidth+2,overlap,
      background:getComputedStyle(document.querySelector('.header')).backgroundColor,
      links:links.map(el=>({name:el.getAttribute('aria-label'),href:el.getAttribute('href')}))};
  });
  const destinations=await page.locator('.nav__link').evaluateAll(async links=>{
    const failures=[];
    for(const link of links){const target=new URL(link.href);const response=await fetch(target.href);if(!response.ok){failures.push(link.getAttribute('aria-label'));continue;}if(target.hash){const document=new DOMParser().parseFromString(await response.text(),'text/html');if(!document.getElementById(decodeURIComponent(target.hash.slice(1))))failures.push('Ancla: '+link.getAttribute('aria-label'));}}
    return failures;
  });errors.push(...destinations);
  await page.getByRole('link',{name:'Inicio',exact:true}).focus();await page.keyboard.press('Tab');
  const focus=await page.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle!=='none');
  if(width<993)await page.click('#hamburger-btn');
  await page.click('#theme-toggle-btn');const dark=await page.evaluate(()=>document.body.classList.contains('dark-mode'));await page.click('#theme-toggle-btn');
  await page.click('#cart-toggle-btn');const cart=await page.locator('#cart-drawer').evaluate(el=>el.classList.contains('open'));await page.locator('.cart-drawer__close').click();
  if(path==='index.html'){
    await page.locator('.btn-add').first().click();
    if(await page.locator('.cart-badge').textContent()!=='1')errors.push('Contador incorrecto');
    await page.click('#cart-toggle-btn');await page.locator('[data-cart-action="remove"]').first().click();await page.locator('.cart-drawer__close').click();
    await page.getByRole('button',{name:'Iniciar Sesión',exact:true}).click();
    await page.waitForURL('**/Usuario/login.html');await page.goBack({waitUntil:'domcontentloaded'});
    await page.locator('#login-btn.header-icon').waitFor();
    if(width<993)await page.click('#hamburger-btn');
    await page.mouse.move(0,210);await page.waitForTimeout(250);
    await page.screenshot({path:'.docs/supabase-integration/imagenes/header-despues-'+width+'.png',clip:{x:0,y:0,width,height:220}});
  }
  results.push({path,width,font,focus,dark,cart,...state,errors});page.off('pageerror',onError);
 }
 await context.close();
}
await browser.close();
const failures=results.filter(r=>r.duplicates||!r.rightLogin||!r.accessible||r.overflow||r.overlap||!r.font||!r.focus||!r.dark||!r.cart||r.errors.length);
await writeFile('.docs/supabase-integration/PRUEBAS_HEADER.json',JSON.stringify({passed:results.length-failures.length,failed:failures.length,results},null,2));
console.log(JSON.stringify({passed:results.length-failures.length,failed:failures.length,failures}));if(failures.length)process.exitCode=1;
