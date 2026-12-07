import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './supabase-config.mjs';

const { url, key } = getSupabaseConfig();
const client = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
if (typeof client.from !== 'function') throw new Error('No se pudo inicializar el SDK.');
// Consulta de solo lectura al servicio; no crea usuarios ni accede a tablas.
const response = await fetch(`${url}/auth/v1/settings`, {
  headers: { apikey: key },
  signal: AbortSignal.timeout(15000),
});
if (!response.ok) throw new Error(`Supabase Cloud respondió HTTP ${response.status}.`);
const catalog = await client.from('producto').select('id_producto,nombre,precio_catalogo').eq('disponible',true).limit(1).abortSignal(AbortSignal.timeout(15000));
if (catalog.error) throw new Error(`Catálogo remoto: ${catalog.error.message}`);
if (!catalog.data.length) throw new Error('Catálogo vacío: carga las semillas antes de validar la integración.');
const privateOrders = await client.from('pedido').select('id_pedido').limit(1).abortSignal(AbortSignal.timeout(15000));
if (!privateOrders.error && privateOrders.data?.length) throw new Error('Un visitante pudo leer pedidos privados.');
if (privateOrders.error && privateOrders.error.code !== '42501') throw new Error(`No se pudo comprobar el acceso anónimo: ${privateOrders.error.message}`);
console.log('SDK, clave pública y catálogo verificados. Un visitante no obtuvo pedidos. Faltan las pruebas con usuarios A/B y personal.');
