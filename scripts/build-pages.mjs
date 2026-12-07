// Solo prepara un artefacto local. No hace commits, push ni despliegues.
import { mkdir, copyFile, readdir, readFile, writeFile, lstat } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { transform } from 'esbuild';
import { createHash } from 'node:crypto';
const root = resolve('.'), output = resolve(root,'dist');
const files = ['index.html','app.js','theme.js','styles.css','assets/generated/supabase-client.js','assets/generated/catalog.json'];
for (const directory of ['Menú','Usuario','Contacto','Rastreo de pedido']) {
  for (const name of await readdir(directory)) if (['.html','.js','.css'].includes(extname(name))) files.push(join(directory,name));
}
// Copia assets existentes, nunca enlaces a rutas externas.
async function assets(directory) {
  for (const entry of await readdir(directory,{withFileTypes:true})) {
    const path=join(directory,entry.name);
    if (entry.isSymbolicLink()) throw new Error('No se empaquetan enlaces simbólicos.');
    if (entry.name.startsWith('.')) continue;
    if (entry.isDirectory()) await assets(path);
    else if (['.png','.jpg','.jpeg','.webp','.avif','.svg','.ico','.woff','.woff2','.ttf','.css','.txt'].includes(extname(path))) files.push(path);
  }
}
await assets('assets');
await mkdir(output,{recursive:true});
if ((await lstat(output)).isSymbolicLink()) throw new Error('dist debe ser un directorio real.');
const allowed = new Set([...files,'.nojekyll'].map(file=>resolve(output,file)));
async function inspect(directory) {
  for (const entry of await readdir(directory,{withFileTypes:true})) {
    const path=join(directory,entry.name);
    if (entry.isSymbolicLink()) throw new Error('Enlace no permitido en dist.');
    if (entry.isDirectory()) await inspect(path);
    else if (!allowed.has(resolve(path))) throw new Error('dist contiene archivos ajenos al artefacto; revísalos antes de compilar.');
  }
}
await inspect(output);
const prepared = new Map();
for (const file of files) {
  const body = await readFile(file);
  if (/sb_secret_[A-Za-z0-9_-]+/.test(body.toString())) throw new Error('Clave privada detectada; no se prepara el artefacto.');
  for (const token of body.toString().match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g) || []) {
    try { if (JSON.parse(Buffer.from(token.split('.')[1],'base64url')).role === 'service_role') throw new Error('JWT privado en el frontend.'); }
    catch (error) { if (error.message === 'JWT privado en el frontend.') throw error; }
  }
  const extension=extname(file);
  const result=['.js','.css'].includes(extension)
    ? Buffer.from((await transform(body.toString(),{loader:extension==='.js'?'js':'css',minify:true,legalComments:'eof',target:['chrome100','firefox100','safari15']})).code)
    : body;
  prepared.set(file,result);
}
const version=createHash('sha256');for(const [file,body]of prepared){version.update(file);version.update(body);}const buildVersion=version.digest('hex').slice(0,16);
for(const [file,body]of prepared){
  const result=extname(file)==='.html'?Buffer.from(body.toString().replace(/\b(src|href)="([^"?:]+\.(?:js|css))"/g,(_,attr,url)=>`${attr}="${url}?v=${buildVersion}"`)):body;
  await mkdir(resolve(output,file,'..'),{recursive:true});await writeFile(resolve(output,file),result);
}
await writeFile(join(output,'.nojekyll'),'');
console.log(`Artefacto dist: ${files.length} archivos, CSS/JS minificados, versión ${buildVersion}. No se publicó.`);
