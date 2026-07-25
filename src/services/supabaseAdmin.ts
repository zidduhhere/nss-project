import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseServiceKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.warn('Missing Supabase Service Role Key. Admin features requiring elevated privileges will not work.');
}

// NOTE: Exposing the SERVICE_ROLE_KEY in a Vite application bundle is generally a security risk
// as it bypasses Row Level Security (RLS). This should only be used in trusted admin-only 
// environments or strictly controlled panels.
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey || '', {
    auth: {
        autoRefreshToken: false,
        persistSession: false
    }
});
