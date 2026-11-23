// Diagnóstico de transporte: cuerpos vacíos, sin destinatarios ni envíos de correo.
import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';
import { getSupabaseConfig } from './supabase-config.mjs';
import { lookup } from 'node:dns/promises';
const {url,key}=getSupabaseConfig();
if(url!=='https://bioaxsjlbfhsgpwtuoqb.supabase.co')throw new Error('Proyecto incorrecto.');
const redirect='http://127.0.0.1:3000/Usuario/login.html?recovery=1';
const endpoint=url+'/auth/v1/recover?redirect_to='+encodeURIComponent(redirect);
const headers={apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json','X-Client-Info':'burgerhaus-recovery-diagnostic'};
const report={time:new Date().toISOString(),projectRef:'bioaxsjlbfhsgpwtuoqb',purpose:'Sin email en body: no se solicita recuperar ninguna cuenta',dns:null,node:null,options:null,browser:null,networkFailures:[]};
try {report.dns={resolved:(await lookup(new URL(url).hostname,{all:true})).length>0};}catch(error){report.dns={error:error.code};}
async function inspect(response){const body=await response.json().catch(()=>({}));return {status:response.status,code:body.code||body.error_code,message:body.msg||body.message||body.error_description,allowOrigin:response.headers.get('access-control-allow-origin'),allowHeaders:response.headers.get('access-control-allow-headers')};}
try{report.node=await inspect(await fetch(endpoint,{method:'POST',headers,body:'{}',signal:AbortSignal.timeout(15000)}));}catch(error){report.node={error:error.message,cause:error.cause?.code};}
try{report.options=await inspect(await fetch(endpoint,{method:'OPTIONS',headers:{Origin:'http://127.0.0.1:3000','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'apikey,authorization,content-type,x-client-info'},signal:AbortSignal.timeout(15000)}));}catch(error){report.options={error:error.message,cause:error.cause?.code};}
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try{
  const page=await browser.newPage();
  page.on('requestfailed',request=>{if(request.url().startsWith(url))report.networkFailures.push({path:new URL(request.url()).pathname,error:request.failure()?.errorText});});
  await page.goto('http://127.0.0.1:3000/Usuario/login.html');
  report.browser=await page.evaluate(async({endpoint,headers})=>{try{const response=await fetch(endpoint,{method:'POST',headers,body:'{}',signal:AbortSignal.timeout(15000)});const body=await response.json().catch(()=>({}));return {status:response.status,code:body.code||body.error_code,message:body.msg||body.message||body.error_description};}catch(error){return {error:error.message,name:error.name};}},{endpoint,headers});
}finally{await browser.close();}
await writeFile('.docs/supabase-integration/RECOVERY_TRANSPORT_20261123.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
