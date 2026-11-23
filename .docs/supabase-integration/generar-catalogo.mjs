import { readFile, writeFile } from 'node:fs/promises';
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
const sql = '-- Catálogo inicial derivado de index.html y Menú/detalle-producto.html.\n-- Repetible: no sobrescribe precios existentes ni duplica nombres.\ninsert into public.producto(nombre, precio_catalogo) values\n' + [...products].map(([name, price]) => `('${name.replaceAll("'", "''")}', ${price.toFixed(2)})`).join(',\n') + '\non conflict (nombre) do nothing;\n';
await writeFile(new URL('supabase/seed.sql', root), sql);
console.log(`${products.size} productos/extras preparados, sin carga remota.`);
