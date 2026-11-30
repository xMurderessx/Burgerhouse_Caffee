import { readFile, writeFile } from 'node:fs/promises';
import '../../scripts/prepare-catalog.mjs';
const root = new URL('../../', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
const products = new Map();
for (const match of html.matchAll(/<div class="product-card"([^>]*)>([\s\S]*?)(?=<div class="product-card"|<\/section>)/g)) {
  const name = match[2].match(/<h3[^>]*>(.*?)<\/h3>/)?.[1];
  const price = Number(match[1].match(/data-price="([^"]+)"/)?.[1]);
  if (!name || !Number.isFinite(price)) throw new Error('Tarjeta sin nombre/precio');
  products.set(name, price);
}
for (const match of html.matchAll(/class="extra-checkbox" data-price="([^"]+)"[^>]*>\s*([^<(]+)/g)) products.set(match[2].trim(), Number(match[1]));
const detail = await readFile(new URL('Menú/detalle-producto.html', root), 'utf8');
products.set(detail.match(/class="product-detail__name">([^<]+)/)[1], Number(detail.match(/id="product-detail-total">Bs\. ([0-9.]+)/)[1]));
for (const match of detail.matchAll(/data-name="([^"]+)" data-price="([^"]+)"/g)) products.set(match[1], Number(match[2]));
const recovered=JSON.parse(await readFile(new URL('data/catalogo-recuperado.json',root),'utf8'));
for(const product of recovered.products)products.set(product.name,product.price);
const metadata=JSON.parse(await readFile(new URL('assets/generated/catalog.json',root),'utf8'));
const quote=value=>`'${String(value).replaceAll("'","''")}'`;
const sql = '-- Catálogo derivado de portada/detalle y data/catalogo-recuperado.json (fuente Git documentada).\n-- Ejecutar tras las migraciones. No reemplaza precios existentes.\ninsert into public.producto(nombre, precio_catalogo, descripcion, imagen, categoria) values\n' + [...products].map(([name, price]) => {
 const p=metadata[name]||{description:name,image:'assets/product-placeholder.svg',category:'extra'};
 return `(${quote(name)}, ${price.toFixed(2)}, ${quote(p.description)}, ${quote(p.image)}, ${quote(p.category)})`;
}).join(',\n') + '\non conflict (nombre) do nothing;\n';
await writeFile(new URL('supabase/seed.sql', root), sql);
console.log(`${products.size} productos/extras preparados, sin carga remota.`);
