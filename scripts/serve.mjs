import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve('.');
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.svg':'image/svg+xml', '.ico':'image/x-icon' };
Object.assign(types,{'.avif':'image/avif','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.json':'application/json; charset=utf-8'});
const server = createServer(async (req,res) => {
  try {
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file = resolve(root, '.' + (pathname.endsWith('/') ? pathname+'index.html' : pathname));
    const relative = file.slice(root.length + 1);
    if (!file.startsWith(root + sep) || relative.split(/[\\/]/).some(part => part.startsWith('.')) || /^(node_modules|lib|scripts|supabase)([\\/]|$)/.test(relative) || !types[extname(file)]) {
      res.writeHead(404); res.end('No encontrado'); return;
    }
    const body = await readFile(file);
    res.setHeader('Content-Type',types[extname(file)]);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404); res.end('No encontrado'); }
});
server.on('error',error => { console.error(error.code === 'EADDRINUSE' ? 'El puerto 3000 está ocupado. Cierra el otro servidor antes de iniciar.' : error.message); process.exitCode = 1; });
const port=Number(process.env.PORT || 3000);
server.listen(port,'127.0.0.1',() => console.log(`Burgerhaus local: http://127.0.0.1:${port} — Supabase Cloud remoto.`));
