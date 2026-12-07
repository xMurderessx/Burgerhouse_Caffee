export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || url.includes('YOUR_PROJECT_REF')) {
    throw new Error('Configura SUPABASE_URL con la URL real de Supabase Cloud en .env.local.');
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]{16,}$/.test(key || '') || key.includes('REPLACE_ME')) {
    throw new Error('Configura SUPABASE_PUBLISHABLE_KEY con una clave pública publishable real.');
  }
  return { url, key };
}
