// Supabase Edge Function: `chat`
// Thin authenticated API entry point that orchestrates the shared RAG modules:
//   1. Authenticate caller via JWT (user-scoped client — RLS enforced!)
//   2. Validate `notebookId` and `question`
//   3. Verify notebook ownership and ready sources
//   4. retrieveRelevantChunks -> buildRagContext -> generateRagAnswer
//
// Required secret (`supabase secrets set`): GEMINI_API_KEY
// Automatically provided by Supabase: SUPABASE_URL, SUPABASE_ANON_KEY

import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders, jsonResponse, UUID_REGEX } from "../_shared/cors.ts";
import { generateRagAnswer } from "../_shared/rag/answer-generator.ts";
import { buildRagContext } from "../_shared/rag/context-builder.ts";
import { retrieveRelevantChunks } from "../_shared/rag/semantic-search.ts";

const MAX_QUESTION_LENGTH = 2000;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    // 1. Validate server config and caller JWT.
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Authentication required." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
    if (!supabaseUrl || !supabaseAnonKey || !geminiApiKey) {
      return jsonResponse({ error: "Chat service is not configured yet." }, 503);
    }

    // User-scoped client: PostgreSQL RLS enforces tenant isolation automatically.
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return jsonResponse({ error: "Invalid or expired session." }, 401);
    }

    // 2. Parse and validate request body.
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON request body." }, 400);
    }

    const notebookId =
      typeof body === "object" &&
      body !== null &&
      "notebookId" in body &&
      typeof (body as { notebookId: unknown }).notebookId === "string"
        ? (body as { notebookId: string }).notebookId.trim()
        : "";

    const question =
      typeof body === "object" &&
      body !== null &&
      "question" in body &&
      typeof (body as { question: unknown }).question === "string"
        ? (body as { question: string }).question.trim()
        : "";

    if (!UUID_REGEX.test(notebookId)) {
      return jsonResponse({ error: "A valid notebookId UUID is required." }, 400);
    }
    if (!question) {
      return jsonResponse({ error: "Please enter a question." }, 400);
    }
    if (question.length > MAX_QUESTION_LENGTH) {
      return jsonResponse(
        { error: `Question must be under ${MAX_QUESTION_LENGTH} characters.` },
        400
      );
    }

    // 3. Verify notebook ownership (RLS hides other users' notebooks).
    const { data: notebook, error: notebookError } = await supabase
      .from("notebooks")
      .select("id")
      .eq("id", notebookId)
      .maybeSingle();

    if (notebookError) {
      return jsonResponse({ error: "Unable to verify notebook access." }, 500);
    }
    if (!notebook) {
      return jsonResponse({ error: "Notebook not found." }, 404);
    }

    // 4. Require at least one `ready` source before calling Gemini.
    const { count: readyCount, error: sourcesError } = await supabase
      .from("sources")
      .select("id", { count: "exact", head: true })
      .eq("notebook_id", notebookId)
      .eq("status", "ready");

    if (sourcesError) {
      return jsonResponse({ error: "Unable to check notebook sources." }, 500);
    }
    if (!readyCount || readyCount === 0) {
      return jsonResponse(
        {
          error:
            "This notebook does not have any ready sources yet. Wait for a source to finish processing before chatting.",
        },
        409
      );
    }

    // 5. Run the 3-step RAG pipeline using the shared modules.
    const chunks = await retrieveRelevantChunks({
      question,
      notebookId,
      supabase,
      apiKey: geminiApiKey,
    });

    const { contextText, citations } = buildRagContext(chunks);

    const result = await generateRagAnswer({
      question,
      contextText,
      citations,
      apiKey: geminiApiKey,
    });

    return jsonResponse({
      answer: result.answer,
      citations: result.citations,
    });
  } catch {
    return jsonResponse(
      { error: "Something went wrong while answering your question." },
      500
    );
  }
});
