const requests = [];
export function authDiagnostics() { return requests.map(item => ({ ...item })); }
export async function authFetch(input, init) {
  const url = new URL(typeof input === 'string' ? input : input.url || String(input));
  const tracked = url.pathname.startsWith('/auth/v1/');
  const row = { time: new Date().toISOString(), method: init?.method || input.method || 'GET', endpoint: url.origin + url.pathname, status: null };
  if (tracked) { requests.push(row); if (requests.length > 30) requests.shift(); }
  try {
    const response = await globalThis.fetch(input, init);
    if (tracked) {
      row.status = response.status;
      row.retryAfter = response.headers.get('retry-after');
      if (!response.ok) {
        const body = await response.clone().json().catch(() => ({}));
        row.code = body.code || body.error_code;
      }
    }
    return response;
  } catch (error) {
    if (tracked) {
      row.transport = error.name;
      // No guardar body, correo, cabeceras, query string, sesión ni tokens.
      console.warn('Supabase Auth: solicitud sin respuesta HTTP', { ...row });
    }
    throw error;
  }
}

export function authErrorMessage(error, operation = 'autenticación') {
  const code = error.code || (/email rate limit exceeded/i.test(error.message || '') ? 'over_email_send_rate_limit' : '');
  const status = error.status || null;
  const messages = {
    invalid_credentials: 'Correo o contraseña incorrectos.',
    user_already_exists: 'Esta cuenta ya existe. Abre Iniciar Sesión e introduce tu correo y contraseña.',
    anonymous_provider_disabled: 'La compra como invitado aún no está habilitada en Supabase. Activa Anonymous Sign-Ins para permitir confirmar pedidos sin registro.',
    email_exists: 'Esta cuenta ya existe. Abre Iniciar Sesión e introduce tu correo y contraseña.',
    email_not_confirmed: 'Confirma tu correo antes de iniciar sesión.',
    over_email_send_rate_limit: 'Supabase alcanzó el límite de envío de correos del proyecto. No reintentes el registro ni la recuperación hasta que se restablezca la cuota; el administrador debe revisar SMTP.',
    over_request_rate_limit: 'Supabase limitó las solicitudes. Espera antes de intentarlo de nuevo.',
    weak_password: 'La contraseña no cumple la política de seguridad configurada en Supabase.',
    email_address_invalid: 'Supabase rechazó esta dirección de correo.',
    email_address_not_authorized: 'El proveedor de correo del proyecto no permite enviar a esta dirección. El administrador debe configurar SMTP.',
    unexpected_failure: 'Supabase devolvió un error interno. Revisa los registros de Auth; no implica necesariamente un error en cliente.',
  };
  const recent = [...requests].reverse().find(item => item.status === status || (!status && item.transport));
  const detail = [status ? `HTTP ${status}` : '', code, recent ? `${recent.method} ${recent.endpoint}` : ''].filter(Boolean).join(' · ');
  if (!status && /fetch|network|load failed/i.test(error.message || '')) {
    return `No se recibió respuesta HTTP durante ${operation}${recent ? ` (${recent.method} ${recent.endpoint})` : ''}. Error original: ${error.message}. Revisa Network de Chrome para distinguir bloqueo del navegador, DNS, conexión o CORS. La cuota de correo se informa por separado con HTTP 429.`;
  }
  return `${messages[code] || error.message || 'Error sin descripción'}${detail ? ` (${detail})` : ''}${messages[code] && error.message ? ` Detalle: ${error.message}` : ''}`;
}
