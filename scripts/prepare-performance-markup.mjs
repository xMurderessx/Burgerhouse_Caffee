import{readFile,writeFile,readdir}from'node:fs/promises';
if((await readFile('index.html','utf8')).includes('class="hero__image"'))throw new Error('La migración de marcado responsive ya fue aplicada; no duplicar la portada.');
const manifest=JSON.parse(await readFile('data/image-assets.json','utf8'));const paths=['index.html'];for(const dir of['Menú','Usuario','Contacto','Rastreo de pedido'])for(const file of await readdir(dir))if(file.endsWith('.html'))paths.push(dir+'/'+file);
function entry(source){try{const u=new URL(source);if(u.hostname==='images.unsplash.com')return manifest[u.pathname.slice(1)];}catch{}return manifest[source.replace(/^\.\.\//,'')];}
for(const path of paths){const root=path==='index.html'?'':'../';let html=await readFile(path,'utf8');
 html=html.replace(/\s*<link[^>]*href="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>/g,'');
 html=html.replace(/(<title>[^<]+<\/title>)/,`$1\n    <link rel="stylesheet" href="${root}assets/fonts/${path.startsWith('Rastreo')?'tracking':'site'}-fonts.css">`);
 if(!html.includes('name="description"'))html=html.replace('</title>','</title>\n    <meta name="description" content="Hamburguesas artesanales, combos, bebidas y acompañamientos en Burgerhaus &amp; Café. Explora nuestro menú y realiza tu pedido.">');
 html=html.replace('</head>',`    <link rel="icon" type="image/svg+xml" href="${root}assets/favicon.svg">\n</head>`);
 html=html.replace(/<img\b[\s\S]*?>/g,tag=>{const source=tag.match(/\bsrc="([^"]+)"/)?.[1];const image=source&&entry(source.replaceAll('&amp;','&'));if(!image)return tag;const variants=image.variants;const selected=variants.find(v=>v.width>=640)||variants.at(-1);const detail=tag.includes('product-detail__image');
  return tag.replace(/\bsrc="[^"]+"/,`src="${root+selected.src}"`).replace(/\s+(?:width|height|srcset|sizes|loading|decoding)="[^"]*"/g,'').replace(/\s*\/?>(\s*)$/,` width="${selected.width}" height="${selected.height}" srcset="${variants.map(v=>root+v.src+' '+v.width+'w').join(', ')}" sizes="${detail?'(min-width:768px) 45vw, 90vw':'(min-width:1000px) 340px, (min-width:650px) 40vw, 85vw'}" loading="${detail?'eager':'lazy'}" decoding="async">`).replace('this.onerror=null;','this.onerror=null;this.removeAttribute(\'srcset\');');});
 if(path==='index.html'){
  const hero=manifest['photo-1568901346375-23c9450c58cd'].variants;const selected=hero.find(v=>v.width>=960);
  html=html.replace('<section class="hero">',`<main id="main-content">\n    <section class="hero">\n        <img class="hero__image" src="${selected.src}" srcset="${hero.map(v=>v.src+' '+v.width+'w').join(', ')}" sizes="100vw" width="${selected.width}" height="${selected.height}" fetchpriority="high" loading="eager" decoding="async" alt="">`);
  html=html.replace(/(\s*<footer\b)/,'\n    </main>\n$1');
  html=html.replace('</head>','    <link rel="preload" as="font" type="font/woff2" href="assets/fonts/inter-latin-wght-normal.woff2" crossorigin>\n    <link rel="preload" as="font" type="font/woff2" href="assets/fonts/playfair-display-latin-700-normal.woff2" crossorigin>\n</head>');
 }
 html=html.replace('<script src="app.js">','<script src="app.js" defer>');await writeFile(path,html);
}
let css=await readFile('styles.css','utf8');css=css.replace(/background: url\('[^']+'\) center\/cover;/,'background: var(--background);');css+='\n.hero__image { position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center; }\n';await writeFile('styles.css',css);
for(const file of['app.js','Usuario/login.js','Usuario/perfil.js','Rastreo de pedido/rastreo.js']){let s=await readFile(file,'utf8');s=s.replace(/import\(new URL\('assets\/generated\/supabase-client\.js', (appRoot|authRoot|root|trackingRoot)\)\.href\)/g,"import(window.burgerhausApiUrl || new URL('assets/generated/supabase-client.js', $1).href)");s=s.replaceAll("image.onerror = null; image.src", "image.onerror = null; image.removeAttribute('srcset'); image.src");await writeFile(file,s);}
let favicon=await readFile('node_modules/@fortawesome/fontawesome-free/svgs/solid/burger.svg','utf8');favicon=favicon.replace('<path','<path fill="#e67e22"');await writeFile('assets/favicon.svg',favicon);
