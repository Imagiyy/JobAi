import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Creates a server-only Supabase admin client using the secret service_role key.
 * NEVER import this file inside `src/app` client components or browser code.
 */
export function createSupabaseAdmin(): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment (.env.local or GitHub Secrets)."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
