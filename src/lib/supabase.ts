import { createClient } from "@supabase/supabase-js";

const url = (import.meta.env.VITE_SUPABASE_URL || "https://odmpuxpahvzuckenscyd.supabase.co") as string;
// This is the active project's public publishable key. It is safe for browser use.
const key = "sb_publishable_HsE3mnnIm05Yz1T0uF9F0A_kLc3xScZ";

export const isSupabaseConfigured = Boolean(url && key);

export const supabase = isSupabaseConfigured
  ? createClient(url!, key!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
