// Archiva evidencia de esta ejecución; no consulta ni modifica Supabase.
import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
const source='.docs/supabase-integration/';
const output=source+'auditoria-20261123/';
const snapshot=JSON.parse(await readFile(source+'CINCO_TABLAS_EVIDENCIA.json','utf8'));
if (!snapshot.durante || !snapshot.comprobacionFinal.conteosRestaurados || !snapshot.comprobacionFinal.catalogoIntacto) throw new Error('No se archiva como completa una ejecución sin snapshots o limpieza verificada.');
await mkdir(output,{recursive:true});
for (const file of ['VERIFICACION_REMOTA.md','CINCO_TABLAS_EVIDENCIA.json','EVIDENCIA_PEDIDO.json','PRUEBAS_PAGINAS.json','AUDITORIA_CATALOGO_20261123.json']) await copyFile(source+file,output+file);
const logs=JSON.parse(await readFile('.npm-cache/auth-audit/summary.json','utf8'));
await writeFile(output+'AUTH_CONFIG_LOGS.json',JSON.stringify({observedAt:logs.observedAt,projectRef:logs.projectRef,configLines:logs.configLines,emailLimits:logs.records.filter(row=>row.emailRateLimit),note:'Lectura de logs; no se intentó signup en esta auditoría. Los 429 son anteriores a esta ejecución. SMTP y cuota global efectiva no se exponen en la copia CLI.'},null,2));
await writeFile(output+'MANIFEST.json',JSON.stringify({savedAt:new Date().toISOString(),runId:snapshot.runId,projectRef:snapshot.projectRef,antes:snapshot.antes.conteos,durante:snapshot.durante.conteos,despues:snapshot.despues.conteos,integridad:snapshot.despues.integridad,comprobacionFinal:snapshot.comprobacionFinal},null,2));
console.log(`Evidencia archivada: ${output}; ejecución ${snapshot.runId}.`);
