// Shared authentication helper for Day 6 Supabase Edge Functions.
// Verifies the caller's JWT with a user-scoped client (RLS enforced) before
// any Edge Function creates a `service_role` client for privileged DB writes
// or answer-key lookups.

import { createClient, type SupabaseClient, type User } from "jsr:@supabase/supabase-js@2";
import { jsonResponse } from "./cors.ts";

export interface AuthenticatedContext {
  supabase: SupabaseClient;
  user: User;
  supabaseUrl: string;
  serviceRoleKey: string;
}

export type AuthCheckResult =
  | { ok: true; ctx: AuthenticatedContext }
  | { ok: false; response: Response };

export async function authenticateWithServiceEnv(
  req: Request,
  serviceNotConfiguredMessage: string
): Promise<AuthCheckResult> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return {
      ok: false,
      response: jsonResponse({ error: "Authentication required." }, 401),
    };
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return {
      ok: false,
      response: jsonResponse({ error: serviceNotConfiguredMessage }, 503),
    };
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return {
      ok: false,
      response: jsonResponse({ error: "Invalid or expired session." }, 401),
    };
  }

  return {
    ok: true,
    ctx: {
      supabase,
      user: userData.user,
      supabaseUrl,
      serviceRoleKey,
    },
  };
}
