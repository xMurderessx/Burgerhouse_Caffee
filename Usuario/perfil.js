(() => {
 const root=new URL('../',document.currentScript.src);
 document.addEventListener('DOMContentLoaded',async()=>{
  document.querySelectorAll('input[type="password"]').forEach(input=>{
   const wrap=document.createElement('div');wrap.className='password-control';input.before(wrap);wrap.append(input);
   const eye=document.createElement('button');eye.type='button';eye.className='password-eye';eye.setAttribute('aria-controls',input.id);eye.setAttribute('aria-label','Mostrar contraseña');eye.setAttribute('aria-pressed','false');
   eye.innerHTML='<i class="fa-solid fa-eye" aria-hidden="true"></i>';wrap.append(eye);
   eye.onclick=()=>{const show=input.type==='password';input.type=show?'text':'password';eye.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');eye.setAttribute('aria-pressed',String(show));eye.firstChild.className=show?'fa-solid fa-eye-slash':'fa-solid fa-eye';};
  });
  const feedback=document.getElementById('auth-feedback');
  if(new URLSearchParams(location.search).has('recovery')||location.hash.includes('type=recovery'))return;
  try{
   const {supabase}=await import(window.burgerhausApiUrl || new URL('assets/generated/supabase-client.js',root));
   const identity=await supabase.auth.getUser();if(identity.error&&identity.error.name!=='AuthSessionMissingError')throw identity.error;
   const user=identity.data.user;if(!user||user.is_anonymous)return;
   const profile=await supabase.from('cliente').select('nombre,telefono').eq('id_cliente',user.id).single();if(profile.error)throw profile.error;
   document.querySelectorAll('.auth__tabs,.auth__form').forEach(el=>el.hidden=true);
   document.getElementById('profile-panel').hidden=false;
   document.getElementById('profile-email').textContent=user.email;
   document.getElementById('profile-name').value=profile.data.nombre||'';
   document.getElementById('profile-phone').value=profile.data.telefono||'';
   document.getElementById('profile-form').onsubmit=async event=>{
    event.preventDefault();const button=event.currentTarget.querySelector('[type="submit"]');button.disabled=true;
    try{const r=await supabase.rpc('actualizar_perfil',{p_nombre:document.getElementById('profile-name').value,p_telefono:document.getElementById('profile-phone').value});if(r.error)throw r.error;feedback.textContent='Perfil guardado correctamente.';}catch(e){feedback.textContent=e.message;}finally{button.disabled=false;}
   };
   document.getElementById('profile-logout').onclick=async()=>{const r=await supabase.auth.signOut({scope:'local'});if(r.error){feedback.textContent=r.error.message;return;}location.replace(new URL('Usuario/login.html',root));};
  }catch(e){feedback.textContent='No pudimos cargar el perfil. '+e.message;}
 });
})();
