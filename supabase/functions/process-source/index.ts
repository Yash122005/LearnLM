// Supabase Edge Function: `process-source`
// Authenticates the caller, verifies they own the source's notebook via RLS,
// and dispatches `learnlm/source.process` to Inngest with ONLY `{ sourceId }`.
//
// Required Edge Function secrets (set via `supabase secrets set`):
//   - SUPABASE_URL (automatically provided by Supabase)
//   - SUPABASE_ANON_KEY (automatically provided by Supabase)
//   - INNGEST_EVENT_KEY (for Inngest Cloud) OR
//   - INNGEST_BASE_URL (e.g., http://host.docker.internal:8288 for local Inngest Dev Server)

import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight from the Vite browser app.
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    // 1. Require and validate the caller's Supabase Auth JWT.
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Authentication required." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ error: "Server configuration error." }, 500);
    }

    // Scoped to the caller's JWT so RLS policies run as the authenticated user.
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return jsonResponse({ error: "Invalid or expired session." }, 401);
    }

    // 2. Accept ONLY `sourceId` (ignore any untrusted storage paths/metadata).
    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON request body." }, 400);
    }

    const sourceId =
      typeof payload === "object" &&
      payload !== null &&
      "sourceId" in payload &&
      typeof (payload as { sourceId: unknown }).sourceId === "string"
        ? (payload as { sourceId: string }).sourceId.trim()
        : "";

    if (!UUID_REGEX.test(sourceId)) {
      return jsonResponse({ error: "A valid sourceId UUID is required." }, 400);
    }

    // 3. Verify ownership through RLS (`public.sources` SELECT policy checks notebook owner).
    const { data: source, error: sourceError } = await supabase
      .from("sources")
      .select("id, status")
      .eq("id", sourceId)
      .maybeSingle();

    if (sourceError) {
      return jsonResponse({ error: "Could not verify source ownership." }, 500);
    }

    if (!source) {
      return jsonResponse(
        { error: "Source not found or you do not have access." },
        404
      );
    }

    // 4. Dispatch the background job to Inngest (Cloud or local Dev Server).
    const inngestEventKey = Deno.env.get("INNGEST_EVENT_KEY");
    const inngestBaseUrl = (
      Deno.env.get("INNGEST_BASE_URL") ?? "https://inn.gs"
    ).replace(/\/+$/, "");

    if (!inngestEventKey && inngestBaseUrl === "https://inn.gs") {
      return jsonResponse(
        { error: "Processing queue is not configured yet." },
        503
      );
    }

    const eventEndpoint = `${inngestBaseUrl}/e/${inngestEventKey ?? "local"}`;
    const inngestResponse = await fetch(eventEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "learnlm/source.process",
        data: { sourceId: source.id },
      }),
    });

    if (!inngestResponse.ok) {
      return jsonResponse(
        { error: "Unable to queue source processing right now." },
        502
      );
    }

    return jsonResponse(
      { ok: true, sourceId: source.id, status: "queued" },
      202
    );
  } catch {
    return jsonResponse(
      { error: "Unexpected error while queuing source processing." },
      500
    );
  }
});
