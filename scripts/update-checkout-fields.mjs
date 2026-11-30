import { readFile, writeFile, readdir } from 'node:fs/promises';
const paths=['index.html'];
for(const dir of ['Menú','Contacto','Usuario','Rastreo de pedido'])for(const f of await readdir(dir))if(f.endsWith('.html'))paths.push(`${dir}/${f}`);
for(const path of paths){
  let html=await readFile(path,'utf8');
  if(!html.includes('id="checkout-form"'))continue;
  if(!html.includes('id="user-name"'))html=html.replace(/(<form[^>]*id="checkout-form"[^>]*>)/,'$1\n<div class="form__group"><label for="user-name">Nombre completo *</label><input type="text" id="user-name" required minlength="2" maxlength="120" autocomplete="name"></div>\n<div class="form__group"><label for="user-phone">Teléfono *</label><input type="tel" id="user-phone" required maxlength="25" autocomplete="tel"></div>');
  html=html.replace('id="user-name" required autocomplete','id="user-name" required minlength="2" maxlength="120" autocomplete').replace('id="user-phone" required autocomplete','id="user-phone" required maxlength="25" autocomplete');
  await writeFile(path,html);
}
