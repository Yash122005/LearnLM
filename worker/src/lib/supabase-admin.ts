import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getWorkerEnv } from "../config/env.js";

let adminClient: SupabaseClient | null = null;

/**
 * Returns the worker-only Supabase admin client authenticated with the
 * service-role key.
 *
 * SECURITY: Never import this file in frontend code. It bypasses RLS so the
 * background worker can read private Storage files, update source processing
 * status, and write `public.source_chunks`.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (adminClient) {
    return adminClient;
  }

  const env = getWorkerEnv();
  adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return adminClient;
}
