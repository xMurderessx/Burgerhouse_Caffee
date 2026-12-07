// Usa la credencial Git existente en memoria; nunca la imprime ni la guarda.
import { execFileSync } from 'node:child_process';
import { getSupabaseConfig } from './supabase-config.mjs';
const credentials = execFileSync('git', ['credential','fill'], {
  input: 'protocol=https\nhost=github.com\n\n', encoding:'utf8', windowsHide:true,
  env: {...process.env, GIT_TERMINAL_PROMPT:'0', GCM_INTERACTIVE:'Never'},
});
const token = credentials.split(/\r?\n/).find(line=>line.startsWith('password='))?.slice(9);
if (!token) throw new Error('No hay una credencial GitHub disponible.');
const base='https://api.github.com/repos/xMurderessx/Burgerhouse_Caffee';
async function api(path, method='GET', body) {
  const response=await fetch(base+path,{method,headers:{Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:body?JSON.stringify(body):undefined});
  const data=response.status===204?{}:await response.json();
  if(!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${data.message}`);
  return data;
}
if(process.argv[2]==='dispatch') {
  await api('/actions/workflows/pages.yml/dispatches','POST',{ref:'main'});
  console.log('Publicación de main solicitada.');
} else if(process.argv[2]==='audit') {
  const {url,key}=getSupabaseConfig();
  const variables={};
  for(const name of ['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY']) {
    const row=await api(`/actions/variables/${name}`);
    variables[name]={matchesLocal:row.value===(name==='SUPABASE_URL'?url:key)};
  }
  const response=await fetch('https://xmurderessx.github.io/Burgerhouse_Caffee/assets/generated/supabase-client.js',{cache:'no-store'});
  const body=await response.text();
  console.log(JSON.stringify({variables,published:{http:response.status,urlMatches:body.includes(url),publicKeyMatches:body.includes(key)}},null,2));
} else if(process.argv[2]==='configure') {
  const {url,key}=getSupabaseConfig();
  for(const [name,value] of Object.entries({SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key})) {
    try { await api(`/actions/variables/${name}`,'PATCH',{name,value}); }
    catch(error) {if(!error.message.includes('HTTP 404'))throw error;await api('/actions/variables','POST',{name,value});}
  }
  await api('/pages','PUT',{build_type:'workflow'});
  console.log('Variables públicas y GitHub Pages configurados para Actions.');
} else {
  const pages=await api('/pages');
  const runs=await api('/actions/runs?per_page=3');
  console.log(JSON.stringify({pages:{status:pages.status,build_type:pages.build_type,source:pages.source},runs:runs.workflow_runs.map(r=>({id:r.id,status:r.status,conclusion:r.conclusion,sha:r.head_sha,url:r.html_url}))},null,2));
}
