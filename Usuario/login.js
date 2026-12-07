(function () {
const authRoot = new URL('../', document.currentScript.src);
// Capturar antes de DOMContentLoaded: app.js también carga el SDK y puede consumir el hash.
const initialHash = new URLSearchParams(location.hash.slice(1));
let incomingRecoveryToken = initialHash.get('type') === 'recovery' ? initialHash.get('access_token') : null;
const recoveryRoute = new URLSearchParams(location.search).has('recovery') || initialHash.get('type') === 'recovery';
initialHash.delete('access_token'); initialHash.delete('refresh_token');
document.addEventListener('DOMContentLoaded', () => {
    if (document.documentElement.dataset.burgerhausAuthReady) return;
    document.documentElement.dataset.burgerhausAuthReady = 'true';
    const feedback = document.getElementById('auth-feedback');
    let busy = false;
    let describeError = error => error.message;
    let retryDelay = () => 60;
    let recoveryUserId = null;
    let recoverySession = null;
    let recoveryRejected = false;
    const recoveryKey = 'burgerhausRecoverySession';
    const cooldownKey = 'burgerhausAuthEmailUntil';
    const signupCooldownKey = 'burgerhausSignupUntil';
    const signupWait = () => { try { return Number(sessionStorage.getItem(signupCooldownKey)) > Date.now(); } catch { return false; } };
    const emailWait = () => { try { return Math.max(0, Number(localStorage.getItem(cooldownKey)) - Date.now()); } catch { return 0; } };
    const pauseEmail = seconds => { try { localStorage.setItem(cooldownKey, String(Date.now() + seconds * 1000)); } catch { /* bloqueo en curso permanece */ } };
    const handleError = (error, operation) => {
      if (error.code === 'over_email_send_rate_limit' || error.status === 429) pauseEmail(retryDelay());
      feedback.textContent = describeError(error, operation);
    };
    const recover=document.createElement('button');recover.type='button';recover.className='btn btn--secondary';recover.textContent='Recuperar contraseña';
    document.getElementById('login-form').append(recover);
    const reset=document.createElement('form');reset.hidden=true;reset.innerHTML='<h2>Nueva contraseña</h2><label>Nueva contraseña<input id="new-password" type="password" minlength="8" required autocomplete="new-password"></label><label>Confirmar contraseña<input id="confirm-password" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn btn--primary" type="submit">Guardar contraseña</button>';
    feedback.before(reset);
    reset.querySelector('[type=submit]').disabled = true;
    const client=import(window.burgerhausApiUrl || new URL('assets/generated/supabase-client.js',authRoot).href);
    client.then(({supabase,authErrorMessage,authDiagnostics,authCallback})=>{
      describeError = authErrorMessage;
      retryDelay = () => {
        const value = authDiagnostics().at(-1)?.retryAfter;
        const seconds = /^\d+$/.test(value || '') ? Number(value) : Math.ceil((Date.parse(value) - Date.now()) / 1000);
        return Number.isFinite(seconds) ? Math.max(60, seconds) : 60;
      };
      const showReset=()=>{reset.hidden=false;document.querySelectorAll('.auth__form,.auth__tabs').forEach(el=>el.hidden=true);};
      const rejectRecovery = message => {
        recoveryRejected=true; recoveryUserId=null; recoverySession=null;
        reset.querySelector('[type=submit]').disabled=true;
        try { sessionStorage.removeItem(recoveryKey); } catch { /* sin almacenamiento */ }
        feedback.textContent=`Confirmación o recuperación rechazada por Supabase: ${message}`;
      };
      const authorizeRecovery = session => {
        if (recoveryRejected) return;
        if (!session?.user?.id || !session.expires_at || session.expires_at * 1000 <= Date.now()) return;
        recoveryUserId = session.user.id;
        recoverySession = { userId: recoveryUserId, expiresAt: session.expires_at * 1000 };
        try { sessionStorage.setItem(recoveryKey, JSON.stringify(recoverySession)); } catch { /* solo memoria */ }
        showReset(); reset.querySelector('[type=submit]').disabled = false;
        feedback.textContent = 'Enlace de recuperación validado. Introduce tu nueva contraseña.';
      };
      // Callback síncrono: no hacer llamadas Auth dentro de su bloqueo interno.
      supabase.auth.onAuthStateChange((event,session)=>{
        if(event==='PASSWORD_RECOVERY') { recoveryRejected=false; authorizeRecovery(session); }
        if(event==='SIGNED_OUT') {
          recoveryUserId=null; recoverySession=null; reset.querySelector('[type=submit]').disabled=true;
          try { sessionStorage.removeItem(recoveryKey); } catch { /* sin almacenamiento */ }
        }
      });
      if(recoveryRoute) { showReset(); feedback.textContent='Validando el enlace de recuperación…'; }
      const callbackError = authCallback.errorDescription || initialHash.get('error_description') || new URLSearchParams(location.search).get('error_description');
      if (callbackError) rejectRecovery(callbackError);
      window.addEventListener('hashchange',()=>{
        const message=new URLSearchParams(location.hash.slice(1)).get('error_description');
        if(message) rejectRecovery(message);
      });
      // Cubre el evento de recuperación emitido antes de cargar este módulo y la recarga.
      void supabase.auth.getSession().then(({data,error})=>{
        if(error) { if(recoveryRoute && !callbackError) handleError(error,'validar el enlace de recuperación'); return; }
        let marker=recoverySession;
        try { marker ||= JSON.parse(sessionStorage.getItem(recoveryKey)); } catch { /* inválido */ }
        const session=data.session;
        const matchingLink=(incomingRecoveryToken && session?.access_token===incomingRecoveryToken) || (session?.user?.id && authCallback.recoveryUserId===session.user.id);
        incomingRecoveryToken=null;
        if (!callbackError && (matchingLink || (marker && session?.user?.id && marker.userId===session.user.id && marker.expiresAt>Date.now()))) authorizeRecovery(session);
        else if(recoveryRoute && !recoveryUserId && !callbackError) feedback.textContent='Abre un enlace de recuperación válido y vigente recibido por correo. La dirección de esta página por sí sola no acredita una recuperación.';
      }).catch(error=>handleError(error,'validar el enlace de recuperación'));
    }).catch(error=>{feedback.textContent=`No se pudo cargar el cliente Supabase: ${error.message}. Ejecuta npm.cmd run build:supabase y abre http://127.0.0.1:3000.`;});
    recover.onclick=async()=>{
      if (busy || recover.disabled) return;
      if (emailWait()) { feedback.textContent='Espera al menos un minuto antes de solicitar otro correo. El límite del proyecto puede requerir una espera mayor.'; return; }
      const email=document.getElementById('login-email');if(!email.value || !email.reportValidity())return;
      recover.disabled=true;busy=true;feedback.textContent='Solicitando el correo de recuperación…';
      // La petición pudo alcanzar Auth aunque el navegador no recibiera la respuesta.
      pauseEmail(60);
      try {const {supabase}=await client;const {error}=await supabase.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:new URL('Usuario/login.html?recovery=1',authRoot).href});if(error)throw error;feedback.textContent='Si el correo es elegible, recibirás un enlace de recuperación. Revisa también spam; no es necesario repetir la solicitud.';}catch(error){handleError(error,'solicitar recuperación de contraseña');}finally{recover.disabled=false;busy=false;}
    };
    reset.onsubmit=async event=>{
      event.preventDefault();if(!reset.reportValidity())return;
      if(!recoveryUserId || !recoverySession || recoverySession.expiresAt<=Date.now()){feedback.textContent='Abre un enlace de recuperación válido y vigente.';return;}
      const password=document.getElementById('new-password').value;
      if(password!==document.getElementById('confirm-password').value){feedback.textContent='Las contraseñas no coinciden.';return;}
      const submit=reset.querySelector('[type=submit]');if(busy||submit.disabled)return;submit.disabled=true;busy=true;
      let passwordSaved=false;
      try{const {supabase}=await client;const identity=await supabase.auth.getUser();if(identity.error)throw identity.error;if(identity.data.user?.id!==recoveryUserId)throw new Error('La sesión cambió. Abre nuevamente tu enlace de recuperación.');const {error}=await supabase.auth.updateUser({password});if(error)throw error;passwordSaved=true;recoveryUserId=null;recoverySession=null;try{sessionStorage.removeItem(recoveryKey);}catch{}const signedOut=await supabase.auth.signOut({scope:'local'});if(signedOut.error)throw signedOut.error;location.replace(new URL('Usuario/login.html',authRoot).href);}catch(error){handleError(error,passwordSaved?'cerrar la sesión tras guardar la contraseña':'guardar la nueva contraseña');if(passwordSaved)feedback.textContent='La contraseña se guardó. '+feedback.textContent;submit.disabled=passwordSaved;}finally{busy=false;}
    };
    feedback.setAttribute('role', 'status');
    document.querySelectorAll('.auth__tab-btn').forEach(button => button.addEventListener('click', () => {
        document.querySelectorAll('.auth__tab-btn').forEach(tab => tab.classList.toggle('active', tab === button));
        document.querySelectorAll('.auth__form').forEach(form => form.classList.toggle('active', form.id === button.dataset.tab + '-form'));
        feedback.textContent = '';
    }));
    for (const mode of ['login', 'register']) {
        const form = document.getElementById(mode + '-form');
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const button = form.querySelector('[type="submit"]');
            if (busy || button.disabled || !form.reportValidity()) return;
            if (mode === 'register' && signupWait()) { feedback.textContent='Supabase limitó el registro. Espera antes de volver a intentarlo.'; return; }
            busy = true;
            button.disabled = true;
            feedback.textContent = 'Conectando…';
            try {
                const { supabase, verificarCliente } = await client
                    .catch(() => { throw new Error('Supabase no está configurado. Ejecuta build:supabase con las variables reales.'); });
                const email = document.getElementById(mode + '-email').value.trim();
                const password = document.getElementById(mode + '-password').value;
                if (mode === 'register') {
                  if(document.getElementById('register-name').value.trim().length<2) throw new Error('Introduce tu nombre completo.');
                  if(password.length < 8) throw new Error('Usa una contraseña de al menos 8 caracteres.');
                  if(password!==document.getElementById('register-confirm').value) throw new Error('Las contraseñas no coinciden.');
                  if(document.getElementById('register-phone').value.replace(/\D/g,'').length<7) throw new Error('Introduce un celular válido de al menos 7 dígitos.');
                }
                const result = mode === 'login'
                    ? await supabase.auth.signInWithPassword({ email, password })
                    : await supabase.auth.signUp({ email, password, options: { data: { nombre: document.getElementById('register-name').value.trim(), telefono:document.getElementById('register-phone').value.trim() } } });
                if (result.error) throw result.error;
                localStorage.removeItem('burgerhausUser');
                if (!result.data.session) {
                  feedback.textContent='Supabase no devolvió una sesión. Revisa Confirm Email en el proyecto; no se ha simulado el acceso ni se repetirá el registro automáticamente.';
                  return;
                }
                try { await verificarCliente(); }
                catch (error) { throw new Error(`La sesión se inició, pero no se pudo verificar el registro cliente: ${error.message}`); }
                password && form.querySelectorAll('input[type="password"]').forEach(input=>input.value='');
                window.location.replace(new URL('Usuario/login.html?perfil=1', authRoot).href);
            } catch (error) {
                if (mode === 'register' && error.status === 429) { try { sessionStorage.setItem(signupCooldownKey,String(Date.now()+retryDelay()*1000)); } catch { /* sin almacenamiento */ } }
                handleError(error);
            } finally { button.disabled = false; busy = false; }
        });
    }
});
})();
