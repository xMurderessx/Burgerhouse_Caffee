import { createClient } from '@supabase/supabase-js';
import { authFetch } from './auth-diagnostics.js';

// Capturar antes de que initialize() del SDK consuma el enlace. Sin tokens.
const callbackParams = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.hash.slice(1));
export const authCallback = {
  errorDescription: callbackParams.get('error_description'),
  errorCode: callbackParams.get('error_code'),
  recoveryUserId: null,
};
callbackParams.delete('access_token'); callbackParams.delete('refresh_token');

// Sustituidos durante npm run build:supabase; nunca incluir claves privadas.
export const supabase = createClient(__SUPABASE_URL__, __SUPABASE_PUBLISHABLE_KEY__, {
  global: { fetch: authFetch },
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') authCallback.recoveryUserId = session?.user?.id || null;
  if (event === 'SIGNED_OUT') authCallback.recoveryUserId = null;
});
