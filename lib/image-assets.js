import manifest from '../data/image-assets.json';
export function imagenProducto(image, source, root) {
  if (!source) return;
  let key=source.replace(/^\.\.\//,'');
  try {const url=new URL(source,root);if(url.hostname==='images.unsplash.com')key=url.pathname.slice(1);}catch{}
  const entry=manifest[key];
  image.loading='lazy';image.decoding='async';
  if(entry){const options=entry.variants;const largest=options.at(-1);
    image.width=largest.width;image.height=largest.height;
    image.sizes='(min-width:1000px) 340px, (min-width:650px) 40vw, 85vw';
    image.srcset=options.map(v=>new URL(v.src,root).href+' '+v.width+'w').join(', ');
    const next=new URL(options.find(v=>v.width>=640)?.src||largest.src,root).href;
    if(image.src!==next)image.src=next;
  }else{image.removeAttribute('srcset');image.removeAttribute('sizes');const next=new URL(source,root).href;if(image.src!==next)image.src=next;}
}
