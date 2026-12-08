import { createClient } from "@supabase/supabase-js";

const url = (import.meta.env.VITE_SUPABASE_URL || "https://odmpuxpahvzuckenscyd.supabase.co") as string;
// Ignore any stale legacy anon-key variable; use the current project publishable key.
const key = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_HsE3mnnIm05Yz1T0uF9F0A_kLc3xSc"
) as string;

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
