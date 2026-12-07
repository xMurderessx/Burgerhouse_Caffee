import { build } from 'esbuild';
import { getSupabaseConfig } from './supabase-config.mjs';
import './prepare-icons.mjs';
import './prepare-fonts.mjs';
import './prepare-catalog.mjs';

const { url, key } = getSupabaseConfig();
await build({
  entryPoints: ['./lib/supabase-api.js'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  outfile: 'assets/generated/supabase-client.js',
  define: {
    __SUPABASE_URL__: JSON.stringify(url),
    __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(key),
  },
});
console.log('Cliente generado en assets/generated/supabase-client.js (solo configuración pública).');
