// Metadatos derivados exclusivamente del contenido comercial existente.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const home=await readFile('index.html','utf8');
const detail=await readFile('Menú/detalle-producto.html','utf8');
const catalog={};
const recovered=JSON.parse(await readFile('data/catalogo-recuperado.json','utf8'));
for(const product of recovered.products)catalog[product.name]={description:product.description,image:product.image,category:product.category};
for(const match of home.matchAll(/<div class="product-card"([^>]*)>([\s\S]*?)<h3>([^<]+)<\/h3>/g)){
  const [,attrs,body,name]=match;
  catalog[name.trim()]={description:attrs.match(/data-desc="([^"]*)"/)?.[1]||'',image:body.match(/\bsrc="([^"]*)"/)?.[1],category:attrs.match(/data-category="([^"]*)"/)?.[1]};
}
const name=detail.match(/<h1 class="product-detail__name">([^<]+)<\/h1>/)?.[1];
if(!name)throw new Error('Falta el nombre del producto en el detalle.');
catalog[name]={
  description:detail.match(/<p class="product-detail__desc">([^<]+)<\/p>/)?.[1].trim(),
  image:detail.match(/<img\s+src="\.\.\/([^"]+)"/)?.[1],category:'hamburguesa'
};
if(!catalog[name].description||!catalog[name].image)throw new Error('Detalle sin imagen o descripción.');
await mkdir('assets/generated',{recursive:true});
await writeFile('assets/generated/catalog.json',JSON.stringify(catalog,null,2));
console.log('Metadatos de catálogo preparados a partir de portada y detalle existentes.');
