// Supabase Edge Function: `get-quiz`
// Day 6 — Stage 4: Load a saved quiz's answer-free questions for its owner.
//
// Why this exists:
//   Direct browser reads on `public.quiz_questions` are revoked so
//   `correct_answer` and `explanation` can never leak before submission.
//   This endpoint verifies ownership with the caller's JWT (RLS), then returns
//   ONLY safe public columns (`id, question, options, difficulty, question_order`).
//
// Auto-provided by Supabase: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "jsr:@supabase/supabase-js@2";
import { authenticateWithServiceEnv } from "../_shared/auth.ts";
import { corsHeaders, jsonResponse, UUID_REGEX } from "../_shared/cors.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    // 1. Validate server config and caller JWT via shared helper.
    const auth = await authenticateWithServiceEnv(
      req,
      "Quiz service is not configured yet."
    );
    if (!auth.ok) return auth.response;

    const { supabase, supabaseUrl, serviceRoleKey } = auth.ctx;

    // 2. Parse and validate `quizId`.
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON request body." }, 400);
    }

    const quizId =
      typeof body === "object" &&
      body !== null &&
      "quizId" in body &&
      typeof (body as { quizId: unknown }).quizId === "string"
        ? (body as { quizId: string }).quizId.trim()
        : "";

    if (!UUID_REGEX.test(quizId)) {
      return jsonResponse({ error: "A valid quizId UUID is required." }, 400);
    }

    // 3. Verify ownership of the quiz set via user-scoped client (RLS enforced).
    const { data: quizSet, error: quizSetError } = await supabase
      .from("quiz_sets")
      .select("id, notebook_id, title, difficulty, question_type, created_at")
      .eq("id", quizId)
      .maybeSingle();

    if (quizSetError) {
      return jsonResponse({ error: "Unable to verify quiz access." }, 500);
    }
    if (!quizSet) {
      return jsonResponse({ error: "Quiz not found." }, 404);
    }

    // 4. Select ONLY answer-free columns with `service_role`.
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const { data: questions, error: questionsError } = await supabaseAdmin
      .from("quiz_questions")
      .select("id, question, options, difficulty, question_order")
      .eq("quiz_id", quizSet.id)
      .order("question_order", { ascending: true });

    if (questionsError) {
      return jsonResponse({ error: "Unable to load quiz questions." }, 500);
    }

    const safeQuestions = (questions ?? []).map((q) => ({
      id: q.id,
      question: q.question,
      options: Array.isArray(q.options) ? q.options : [],
      difficulty: q.difficulty,
      questionOrder: q.question_order,
    }));

    return jsonResponse({
      quiz: {
        id: quizSet.id,
        notebookId: quizSet.notebook_id,
        title: quizSet.title,
        difficulty: quizSet.difficulty,
        questionType: quizSet.question_type,
        questionCount: safeQuestions.length,
        createdAt: quizSet.created_at,
      },
      questions: safeQuestions,
    });
  } catch {
    return jsonResponse(
      { error: "Something went wrong while loading this quiz." },
      500
    );
  }
});
