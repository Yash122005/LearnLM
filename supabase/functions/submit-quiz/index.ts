// Supabase Edge Function: `submit-quiz`
// Day 6 — Stage 4: Grade a user's quiz answers securely on the backend.
//
// Security flow:
//   1. Verify caller JWT with a user-scoped Supabase client (RLS enforced).
//   2. Validate `quizId` and `answers` with Zod (reject duplicate/invalid IDs).
//   3. Verify ownership of `quiz_sets` row via the user-scoped client.
//   4. Fetch `quiz_questions` (including `correct_answer` and `explanation`)
//      using `service_role` strictly for that verified quiz ID.
//   5. Reject any submitted `questionId` that does not belong to this quiz.
//   6. Calculate score strictly on the backend — never trust client scores.
//   7. Return score, per-question correctness, correct answers, and explanations.
//
// Auto-provided by Supabase: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "jsr:@supabase/supabase-js@2";
import { z } from "npm:zod@^3.24.2";
import { corsHeaders, jsonResponse, UUID_REGEX } from "../_shared/cors.ts";

const SubmitQuizRequestSchema = z
  .object({
    quizId: z
      .string()
      .trim()
      .regex(UUID_REGEX, "A valid quizId UUID is required."),
    answers: z
      .array(
        z.object({
          questionId: z
            .string()
            .trim()
            .regex(UUID_REGEX, "Each answer must include a valid questionId."),
          selectedAnswer: z.string().trim().max(250),
        })
      )
      .max(50, "Too many answers submitted."),
  })
  .superRefine((payload, ctx) => {
    const seen = new Set<string>();
    for (const item of payload.answers) {
      if (seen.has(item.questionId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Duplicate questionId found in submitted answers.",
        });
        return;
      }
      seen.add(item.questionId);
    }
  });

interface QuizQuestionAnswerRow {
  id: string;
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  difficulty: "easy" | "medium" | "hard";
  question_order: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    // 1. Validate server configuration and caller JWT.
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Authentication required." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
      return jsonResponse(
        { error: "Quiz grading service is not configured yet." },
        503
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return jsonResponse({ error: "Invalid or expired session." }, 401);
    }

    // 2. Parse and validate request JSON with Zod.
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON request body." }, 400);
    }

    const parsed = SubmitQuizRequestSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return jsonResponse(
        { error: firstIssue?.message ?? "Invalid quiz submission payload." },
        400
      );
    }

    const { quizId, answers } = parsed.data;

    // 3. Verify ownership of the quiz set via user-scoped client (RLS enforced).
    const { data: quizSet, error: quizSetError } = await supabase
      .from("quiz_sets")
      .select("id, title, difficulty, question_type")
      .eq("id", quizId)
      .maybeSingle();

    if (quizSetError) {
      return jsonResponse({ error: "Unable to verify quiz access." }, 500);
    }
    if (!quizSet) {
      return jsonResponse({ error: "Quiz not found." }, 404);
    }

    // 4. Load the authoritative answer key server-side with `service_role`.
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { persistSession: false },
    });

    const { data: questionRows, error: questionsError } = await supabaseAdmin
      .from("quiz_questions")
      .select(
        "id, question, options, correct_answer, explanation, difficulty, question_order"
      )
      .eq("quiz_id", quizSet.id)
      .order("question_order", { ascending: true });

    if (questionsError) {
      return jsonResponse({ error: "Unable to load quiz questions." }, 500);
    }

    const questions = (questionRows ?? []) as QuizQuestionAnswerRow[];
    if (questions.length === 0) {
      return jsonResponse(
        { error: "This quiz does not contain any questions." },
        409
      );
    }

    // 5. Reject answer entries targeting questions outside this quiz.
    const validQuestionIds = new Set(questions.map((q) => q.id));
    for (const item of answers) {
      if (!validQuestionIds.has(item.questionId)) {
        return jsonResponse(
          { error: "Submitted answers contain an unknown question ID." },
          400
        );
      }
    }

    // 6. Score strictly on the backend and build the review payload.
    const answerByQuestionId = new Map(
      answers.map((a) => [a.questionId, a.selectedAnswer])
    );

    let correctCount = 0;
    let answeredCount = 0;

    const results = questions.map((q) => {
      const selectedAnswer = answerByQuestionId.get(q.id) ?? "";
      const hasAnswer = selectedAnswer.length > 0;
      const isCorrect =
        hasAnswer && selectedAnswer === q.correct_answer.trim();

      if (hasAnswer) answeredCount += 1;
      if (isCorrect) correctCount += 1;

      return {
        questionId: q.id,
        question: q.question,
        options: Array.isArray(q.options) ? q.options : [],
        difficulty: q.difficulty,
        questionOrder: q.question_order,
        selectedAnswer: hasAnswer ? selectedAnswer : null,
        correctAnswer: q.correct_answer,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const totalQuestions = questions.length;
    const percentage = Math.round((correctCount / totalQuestions) * 100);

    return jsonResponse({
      quizId: quizSet.id,
      title: quizSet.title,
      score: {
        correct: correctCount,
        total: totalQuestions,
        answered: answeredCount,
        percentage,
      },
      results,
    });
  } catch {
    return jsonResponse(
      { error: "Something went wrong while grading your quiz." },
      500
    );
  }
});
