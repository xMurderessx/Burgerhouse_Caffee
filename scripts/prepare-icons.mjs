import {mkdir,copyFile,readdir} from 'node:fs/promises';
await mkdir('assets/fontawesome/css',{recursive:true});
await mkdir('assets/fontawesome/webfonts',{recursive:true});
await copyFile('node_modules/@fortawesome/fontawesome-free/css/all.min.css','assets/fontawesome/css/all.min.css');
await copyFile('node_modules/@fortawesome/fontawesome-free/LICENSE.txt','assets/fontawesome/LICENSE.txt');
for(const file of await readdir('node_modules/@fortawesome/fontawesome-free/webfonts')) await copyFile('node_modules/@fortawesome/fontawesome-free/webfonts/'+file,'assets/fontawesome/webfonts/'+file);
console.log('Font Awesome Free 6.5.1 servido localmente.');
