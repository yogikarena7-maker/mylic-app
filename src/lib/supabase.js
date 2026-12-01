import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";

const hasValidUrl =
  supabaseUrl.startsWith("https://") &&
  !supabaseUrl.includes("your-project-ref");

const hasValidKey =
  supabaseAnonKey.length > 20 &&
  !supabaseAnonKey.includes("your-anon-or-publishable-key");

export const isSupabaseConfigured = hasValidUrl && hasValidKey;

// Create client only when valid public credentials are provided.
// Service-role keys must NEVER be placed in the mobile app.
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;
