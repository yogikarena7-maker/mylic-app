/// <reference lib="deno.ns" />
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  createMitraHandler,
  type ScopedSupabaseClient,
  type ServiceSupabaseClient,
} from "./handler.ts";

const handler = createMitraHandler({
  getConfig: () => ({
    supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
    supabaseAnonKey: Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    supabaseServiceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    geminiApiKey: Deno.env.get("GEMINI_API_KEY") ?? "",
  }),
  createUserClient: (url: string, anonKey: string, accessToken: string) =>
    createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    }) as unknown as ScopedSupabaseClient,
  createServiceClient: (url: string, serviceRoleKey: string) =>
    createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }) as unknown as ServiceSupabaseClient,
});

Deno.serve(handler);
