import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { AppState } from "react-native";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";

const hasValidUrl =
  supabaseUrl.startsWith("https://") &&
  !supabaseUrl.includes("your-project-ref");

const hasValidKey =
  supabaseAnonKey.length > 20 &&
  !supabaseAnonKey.includes("your-anon-or-publishable-key");

export const isSupabaseConfigured = hasValidUrl && hasValidKey;

export const supabaseConfigError = isSupabaseConfigured
  ? null
  : "Supabase environment variables are missing or still placeholders. Check local .env configuration.";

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

let appStateListenerRegistered = false;

export function registerSupabaseAppStateRefresh() {
  if (!supabase || appStateListenerRegistered) {
    return;
  }
  appStateListenerRegistered = true;

  AppState.addEventListener("change", (nextState) => {
    if (nextState === "active") {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
