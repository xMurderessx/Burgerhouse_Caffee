import assert from 'node:assert/strict';
import { authFetch, authDiagnostics, authErrorMessage } from '../lib/auth-diagnostics.js';
const original = globalThis.fetch;
try {
  globalThis.fetch = async () => new Response(JSON.stringify({code:'over_email_send_rate_limit'}), {status:429});
  await authFetch('https://example.supabase.co/auth/v1/signup?token=NO_GUARDAR', {method:'POST',body:'NO_GUARDAR'});
  assert.match(authErrorMessage({status:429,code:'over_email_send_rate_limit',message:'email rate limit exceeded'}),/HTTP 429/);
  assert.ok(!JSON.stringify(authDiagnostics()).includes('NO_GUARDAR'));
  assert.match(authErrorMessage({code:'invalid_credentials',status:400,message:'Invalid login credentials'}),/Correo o contraseña incorrectos/);
  assert.match(authErrorMessage({code:'email_not_confirmed',status:400,message:'Email not confirmed'}),/Confirma tu correo/);
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(authFetch('https://example.supabase.co/auth/v1/token?grant_type=password',{method:'POST'}));
  const message=authErrorMessage({status:0,message:'Failed to fetch'});
  assert.match(message,/No se recibió respuesta HTTP/);assert.match(message,/\/auth\/v1\/token/);assert.match(message,/Failed to fetch/);
  console.log('Auth: cuota, credenciales, confirmación y diagnóstico sin datos sensibles verificados con respuestas controladas.');
} finally { globalThis.fetch=original; }
