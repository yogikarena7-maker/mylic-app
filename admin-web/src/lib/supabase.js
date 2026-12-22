import { createClient } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

const hasValidUrl =
  supabaseUrl.startsWith("https://") &&
  !supabaseUrl.includes("your-project-ref");

const hasValidKey =
  supabaseAnonKey.length > 20 &&
  !supabaseAnonKey.includes("your-anon-or-publishable-key");

export const isAdminSupabaseConfigured = hasValidUrl && hasValidKey;

export const adminSupabaseConfigError = isAdminSupabaseConfigured
  ? null
  : "Admin Web Supabase environment variables are missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in admin-web/.env (never use service_role keys).";

export const supabase = isAdminSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;
