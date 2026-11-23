// Herramientas auxiliares instaladas en .npm-cache/pdf-tools, fuera del paquete web.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createCanvas, DOMMatrix, ImageData, Path2D } from '../../.npm-cache/pdf-tools/node_modules/@napi-rs/canvas/index.js';
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
const { getDocument } = await import('../../.npm-cache/pdf-tools/node_modules/pdfjs-dist/legacy/build/pdf.mjs');
const doc = await getDocument({ data: new Uint8Array(await readFile(new URL('../ER-CRUD/ER-CRUD.pdf', import.meta.url))), useSystemFonts: true }).promise;
await mkdir(new URL('./imagenes/', import.meta.url), { recursive: true });
let text = '# Texto extraído del PDF\n\nFuente: [ER-CRUD.pdf](../ER-CRUD/ER-CRUD.pdf). La posición visual debe cotejarse con las imágenes.\n';
for (let n = 1; n <= doc.numPages; n++) {
  const page = await doc.getPage(n);
  const content = await page.getTextContent();
  text += `\n## Página ${n}\n\n`;
  for (const item of content.items) text += item.str + (item.hasEOL ? '\n' : ' ');
  const viewport = page.getViewport({ scale: 1.5 });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  const name = `pagina-${String(n).padStart(3, '0')}.png`;
  await writeFile(new URL(`./imagenes/${name}`, import.meta.url), canvas.toBuffer('image/png'));
  text += `\n\n![Página ${n}](imagenes/${name})\n`;
}
await writeFile(new URL('./PDF_EXTRAIDO.md', import.meta.url), text);
console.log(`${doc.numPages} páginas extraídas y renderizadas.`);
