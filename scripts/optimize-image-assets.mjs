// One-time/repeatable preparation from the existing photographs, never generates imagery.
import{readFile,writeFile,mkdir,readdir}from'node:fs/promises';import sharp from'sharp';import{createHash}from'node:crypto';
const files=['index.html','styles.css','supabase/seed.sql','data/catalogo-recuperado.json'];for(const dir of['Menú','Usuario','Contacto','Rastreo de pedido'])for(const f of await readdir(dir))if(/\.(html|css)$/.test(f))files.push(dir+'/'+f);
const sources=new Set(['assets/images/the-haus-double.jpg']);
for(const file of files){const body=await readFile(file,'utf8');for(const m of body.matchAll(/https:\/\/images\.unsplash\.com\/photo-[a-z0-9-]+(?:\?[^\s"'<>\\)]*)?/g))sources.add(m[0].replaceAll('&amp;','&'));}
const groups=new Map();for(const source of sources){const key=source.startsWith('http')?new URL(source).pathname.slice(1):source;const list=groups.get(key)||[];list.push(source);groups.set(key,list);}
await mkdir('assets/images/optimized',{recursive:true});await mkdir('.npm-cache/performance-20261207/original-images',{recursive:true});
const manifest={},inventory=[];
for(const[key,aliases]of groups){
 const remote=key.startsWith('photo-');const id=remote?key:'the-haus-double';
 const original=aliases.find(s=>!s.includes('?'))||aliases[0];
 let originalBytes;if(remote){const r=await fetch(original,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error('Original image HTTP '+r.status);originalBytes=Buffer.from(await r.arrayBuffer());}else originalBytes=await readFile(original);
 const metadata=await sharp(originalBytes).metadata();await writeFile('.npm-cache/performance-20261207/original-images/'+id+'.'+metadata.format,originalBytes);
 let master=originalBytes;
 if(remote&&metadata.width<1600){const r=await fetch(`https://images.unsplash.com/${key}?fit=max&w=1600&q=90&fm=jpg`,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error('Same photograph master HTTP '+r.status);master=Buffer.from(await r.arrayBuffer());}
 const variants=[];
 for(const width of[320,640,960,...(id==='photo-1568901346375-23c9450c58cd'?[1600]:[])]){const result=await sharp(master).rotate().resize({width,withoutEnlargement:true}).webp({quality:85,effort:5}).toBuffer({resolveWithObject:true});if(variants.some(v=>v.width===result.info.width))continue;
 const name=`${id}-${result.info.width}-${createHash('sha256').update(result.data).digest('hex').slice(0,10)}.webp`;const path='assets/images/optimized/'+name;await writeFile(path,result.data);variants.push({src:path,width:result.info.width,height:result.info.height,bytes:result.data.length});}
 manifest[key]={original,aliases,variants};inventory.push({key,original,originalBytes:originalBytes.length,originalWidth:metadata.width,originalHeight:metadata.height,originalFormat:metadata.format,variants});console.log(id,originalBytes.length,'=>',variants.map(v=>v.width+':'+v.bytes).join(', '));
}
await writeFile('data/image-assets.json',JSON.stringify(manifest,null,2));await writeFile('.npm-cache/performance-20261207/image-inventory.json',JSON.stringify(inventory,null,2));
