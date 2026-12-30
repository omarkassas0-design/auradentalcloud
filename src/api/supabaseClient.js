import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  console.error('Supabase is not configured. Copy .env.example to .env and set the public project URL and publishable key.');
}

export const supabase = supabaseUrl && supabasePublishableKey
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export function requireSupabase() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}


// Capture the recovery event as soon as the client processes the email link.
// detectSessionInUrl clears the URL hash (including type=recovery) during
// startup, before the reset page mounts, so the page cannot rely on reading
// the marker from the URL. Persist it for this tab instead.
if (supabase && typeof window !== 'undefined') {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      try { window.sessionStorage.setItem('adc-password-recovery', '1'); } catch { /* ignore */ }
    }
  });
}
