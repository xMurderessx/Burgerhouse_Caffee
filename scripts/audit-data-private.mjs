// Private snapshots: never print personal records or commit .npm-cache.
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const folder=process.env.PRIVATE_AUDIT_DIR || '.npm-cache/audit-official-20261207';await mkdir(folder,{recursive:true});
const phase=process.argv[2]||'before';
const sql=`select jsonb_build_object(
 'tables',jsonb_build_object('producto',(select coalesce(jsonb_agg(t),'[]') from public.producto t),'cliente',(select coalesce(jsonb_agg(t),'[]') from public.cliente t),'pedido',(select coalesce(jsonb_agg(t),'[]') from public.pedido t),'detalle_pedido',(select coalesce(jsonb_agg(t),'[]') from public.detalle_pedido t),'personal',(select coalesce(jsonb_agg(t),'[]') from public.personal t)),
 'auth_profiles',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'anonymous',is_anonymous,'created_at',created_at)),'[]') from auth.users),
 'columns',(select jsonb_agg(t) from (select table_name,column_name,data_type from information_schema.columns where table_schema='public')t),
 'constraints',(select jsonb_agg(t) from (select conrelid::regclass::text as table_name,conname,pg_get_constraintdef(oid) as definition from pg_constraint where connamespace='public'::regnamespace)t),
 'rls',(select jsonb_agg(t) from (select relname,relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r')t),
 'policies',(select jsonb_agg(t) from pg_policies t where schemaname='public'),
 'functions',(select jsonb_agg(t) from (select p.proname,pg_get_functiondef(p.oid) as definition,has_function_privilege('anon',p.oid,'execute') as anon_execute,has_function_privilege('authenticated',p.oid,'execute') as authenticated_execute from pg_proc p where pronamespace='public'::regnamespace and prokind='f')t),
 'triggers',(select jsonb_agg(t) from (select tgname,pg_get_triggerdef(oid) as definition from pg_trigger where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace))t),
 'grants',(select jsonb_agg(t) from information_schema.role_table_grants t where table_schema='public'),
 'migrations',(select jsonb_agg(version) from supabase_migrations.schema_migrations)
) as snapshot`;
const raw=execFileSync(process.execPath,['node_modules/supabase/dist/supabase.js','db','query','--remote=bioaxsjlbfhsgpwtuoqb','--read-only',sql],{encoding:'utf8',windowsHide:true,maxBuffer:20*1024*1024});
const parsed=JSON.parse(raw.slice(raw.indexOf('{')));const s=parsed.rows[0].snapshot;
const snapshot=JSON.stringify(s,null,2);await writeFile(`${folder}/${phase}-snapshot-private.json`,snapshot);
const products=JSON.parse(await readFile('data/catalogo-recuperado.json','utf8')).products;
const mismatch=products.filter(x=>!s.tables.producto.some(p=>p.nombre===x.name&&Number(p.precio_catalogo)===x.price&&p.descripcion===x.description&&p.imagen===x.image&&p.categoria===x.category&&p.disponible));
const t=s.tables;
const summary={time:new Date().toISOString(),phase,sha256:createHash('sha256').update(snapshot).digest('hex'),counts:Object.fromEntries(Object.entries(t).map(([k,v])=>[k,v.length])),authCount:s.auth_profiles.length,catalogMissingOrDifferent:mismatch.map(x=>x.name),rls:s.rls,migrations:s.migrations,
 orphanClients:t.cliente.filter(c=>!s.auth_profiles.some(a=>a.id===c.id_cliente)).length,
 orphanOrders:t.pedido.filter(p=>!t.cliente.some(c=>c.id_cliente===p.cliente_id)).length,
 orphanDetails:t.detalle_pedido.filter(d=>!t.pedido.some(p=>p.id_pedido===d.pedido_id)||!t.producto.some(p=>p.id_producto===d.producto_id)).length,
 subtotalMismatches:t.pedido.filter(p=>Math.abs(Number(p.total)-t.detalle_pedido.filter(d=>d.pedido_id===p.id_pedido).reduce((v,d)=>v+d.cantidad*Number(d.precio_aplicado),0))>0.005).length,
 missingContact:t.pedido.filter(p=>!p.nombre_cliente||!p.telefono_cliente).length,
 duplicateRequests:t.pedido.length-new Set(t.pedido.map(p=>p.cliente_id+':'+p.request_id)).size,
 invalidQuantities:t.detalle_pedido.filter(d=>d.cantidad<1||d.cantidad>100).length,
 invalidShipping:t.pedido.filter(p=>Number(p.costo_envio)!==(p.metodo_entrega==='delivery'?15:0)).length};
summary.sourceProducts=products.length;
const seed=await readFile('supabase/seed.sql','utf8');
const seedRows=seed.split('\n').filter(x=>x.startsWith("('"));
summary.seedProducts=seedRows.length;
summary.seedMismatches=seedRows.filter(line=>{
 const fields=[...line.matchAll(/'((?:''|[^'])*)'/g)].map(m=>m[1].replace(/''/g,"'"));
 const price=Number(line.match(/^\('(?:''|[^'])*',\s*([\d.]+)/)?.[1]);
 return !t.producto.some(p=>p.nombre===fields[0]&&Number(p.precio_catalogo)===price&&p.descripcion===fields[1]&&p.imagen===fields[2]&&p.categoria===fields[3]);
}).length;
const norm=x=>x.replace(/--[^\n]*/g,'').replace(/\s+/g,' ').trim();
const localFunctions=new Map();
for(const file of (await readdir('supabase/migrations')).sort()){
 const body=await readFile('supabase/migrations/'+file,'utf8');
 for(const m of body.matchAll(/create(?: or replace)? function public\.(\w+)[\s\S]*?as \$\$([\s\S]*?)\$\$;/gi))localFunctions.set(m[1],m[2]);
}
summary.functionBodies=[...localFunctions].map(([name,body])=>({name,matches:s.functions.some(f=>f.proname===name&&norm(f.definition.split('$function$')[1]||'')===norm(body))}));
await writeFile(`${folder}/${phase}-summary.json`,JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
