import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
const expected = 'bioaxsjlbfhsgpwtuoqb';
if (process.argv[2] !== '--confirm-target' || process.argv[3] !== expected || process.env.SUPABASE_URL !== `https://${expected}.supabase.co`) {
  throw new Error(`Prueba con escrituras: indica --confirm-target ${expected} y configura .env.local para ese destino.`);
}
for (const script of ['scripts/build-supabase.mjs','scripts/build-pages.mjs']) {
  const built = await promisify(execFile)(process.execPath,[script],{windowsHide:true});
  process.stdout.write(built.stdout);
}
// Se captura la salida privada de la CLI; nunca se reenvía al terminal ni se escribe.
let result;
try {
  result = await promisify(execFile)(process.execPath,['node_modules/supabase/dist/supabase.js','projects','api-keys',`--remote=${expected}`,'--output-format','json'],{windowsHide:true});
} catch { throw new Error('No se pudieron obtener credenciales de pruebas mediante la sesión CLI. Revisa login y permisos del proyecto.'); }
const line = result.stdout.split(/\r?\n/).find(line => line.startsWith('{"keys"'));
const adminKey = line && JSON.parse(line).keys.find(key => key.id === 'service_role')?.api_key;
if (!adminKey) throw new Error('La cuenta CLI no dispone de una clave administrativa para crear y limpiar fixtures. No se modificó la seguridad.');
const child = spawn(process.execPath,['.docs/supabase-integration/verificar-remoto.mjs'],{stdio:['pipe','inherit','inherit'],windowsHide:true});
child.stdin.end(JSON.stringify({adminKey,projectRef:expected})+'\n');
child.on('exit',code => { process.exitCode = code ?? 1; });
child.on('error',() => { console.error('No se pudo iniciar el verificador.'); process.exitCode=1; });
