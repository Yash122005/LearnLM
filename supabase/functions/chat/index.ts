// Supabase Edge Function: `chat`
// Thin authenticated API entry point supporting three chat modes:
//   - "notebook" (default): existing pgvector RAG pipeline only
//   - "web":                live Tavily Search API only (no DB writes, no Inngest)
//   - "combined":           notebook RAG + live Tavily Search in parallel
//
// Required secrets (`supabase secrets set`):
//   - GEMINI_API_KEY
//   - TAVILY_API_KEY (required for "web" and "combined" modes only)
// Auto-provided by Supabase: SUPABASE_URL, SUPABASE_ANON_KEY

import { createClient } from "jsr:@supabase/supabase-js@2";
import { z } from "npm:zod@^3.24.2";
import { corsHeaders, jsonResponse, UUID_REGEX } from "../_shared/cors.ts";
import { generateRagAnswer } from "../_shared/rag/answer-generator.ts";
import {
  buildRagContext,
  buildWebContext,
} from "../_shared/rag/context-builder.ts";
import { retrieveRelevantChunks } from "../_shared/rag/semantic-search.ts";
import type {
  CitationReference,
  WebCitationReference,
} from "../_shared/rag/types.ts";
import {
  searchWebWithTavily,
  WebSearchError,
} from "../_shared/rag/web-search.ts";

const MAX_QUESTION_LENGTH = 2000;

const ChatRequestSchema = z.object({
  notebookId: z
    .string()
    .trim()
    .regex(UUID_REGEX, "A valid notebookId UUID is required."),
  question: z
    .string()
    .trim()
    .min(1, "Please enter a question.")
    .max(
      MAX_QUESTION_LENGTH,
      `Question must be under ${MAX_QUESTION_LENGTH} characters.`
    ),
  mode: z.enum(["notebook", "web", "combined"]).default("notebook"),
});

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
    const tavilyApiKey = Deno.env.get("TAVILY_API_KEY");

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

    // 2. Parse and validate request body with Zod.
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON request body." }, 400);
    }

    const parsed = ChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return jsonResponse(
        { error: firstIssue?.message ?? "Invalid chat request." },
        400
      );
    }

    const { notebookId, question, mode } = parsed.data;

    // Only require Tavily when a mode actually performs live web search.
    if ((mode === "web" || mode === "combined") && !tavilyApiKey) {
      return jsonResponse(
        { error: "Web search is not configured yet (missing TAVILY_API_KEY)." },
        503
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

    // 4. Retrieve contexts based on selected chat mode.
    let notebookContextText = "";
    let notebookCitations: CitationReference[] = [];
    let webContextText = "";
    let webCitations: WebCitationReference[] = [];

    const needsNotebook = mode === "notebook" || mode === "combined";
    const needsWeb = mode === "web" || mode === "combined";

    let hasReadySources = false;
    if (needsNotebook) {
      const { count: readyCount, error: sourcesError } = await supabase
        .from("sources")
        .select("id", { count: "exact", head: true })
        .eq("notebook_id", notebookId)
        .eq("status", "ready");

      if (sourcesError) {
        return jsonResponse({ error: "Unable to check notebook sources." }, 500);
      }

      hasReadySources = Boolean(readyCount && readyCount > 0);
      if (mode === "notebook" && !hasReadySources) {
        return jsonResponse(
          {
            error:
              "This notebook does not have any ready sources yet. Wait for a source to finish processing before chatting, or switch to Web Search mode.",
          },
          409
        );
      }
    }

    const tasks: Promise<void>[] = [];

    if (needsNotebook && hasReadySources) {
      tasks.push(
        (async () => {
          const chunks = await retrieveRelevantChunks({
            question,
            notebookId,
            supabase,
            apiKey: geminiApiKey,
          });
          const built = buildRagContext(chunks);
          notebookContextText = built.contextText;
          notebookCitations = built.citations;
        })()
      );
    }

    if (needsWeb && tavilyApiKey) {
      tasks.push(
        (async () => {
          const results = await searchWebWithTavily({
            query: question,
            apiKey: tavilyApiKey,
          });
          const built = buildWebContext(results);
          webContextText = built.contextText;
          webCitations = built.webCitations;
        })()
      );
    }

    await Promise.all(tasks);

    // 5. Generate answer with the shared Gemini answer generator.
    const result = await generateRagAnswer({
      question,
      mode,
      contextText: notebookContextText,
      citations: notebookCitations,
      webContextText,
      webCitations,
      apiKey: geminiApiKey,
    });

    return jsonResponse({
      answer: result.answer,
      citations: result.citations,
      webCitations: result.webCitations,
      mode,
    });
  } catch (error) {
    if (error instanceof WebSearchError) {
      return jsonResponse({ error: error.message }, error.status);
    }

    return jsonResponse(
      { error: "Something went wrong while answering your question." },
      500
    );
  }
});
