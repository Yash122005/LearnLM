import { supabase } from "../../../lib/supabase/client";
import type {
  GeneratedQuizSession,
  GenerateQuizPayload,
  QuizDifficulty,
  QuizQuestionType,
  QuizSet,
  QuizSubmissionResult,
  SubmitQuizPayload,
} from "../types/quiz.types";

interface QuizSetRow {
  id: string;
  notebook_id: string;
  title: string;
  difficulty: QuizDifficulty;
  question_type: QuizQuestionType;
  created_at: string;
}

function mapQuizSetRow(row: QuizSetRow): QuizSet {
  return {
    id: row.id,
    notebookId: row.notebook_id,
    title: row.title,
    difficulty: row.difficulty,
    questionType: row.question_type,
    createdAt: row.created_at,
  };
}

/**
 * Reads the safe `{ error: "..." }` JSON message returned by a Supabase Edge
 * Function HTTP error response, falling back to a friendly default message.
 */
async function extractEdgeFunctionError(
  error: unknown,
  fallback: string
): Promise<string> {
  if (error && typeof error === "object" && "context" in error) {
    const response = (error as { context?: Response }).context;
    if (response && typeof response.json === "function") {
      const body = await response.json().catch(() => null);
      if (body && typeof body.error === "string" && body.error.trim()) {
        return body.error;
      }
    }
  }
  return fallback;
}

/**
 * Calls the authenticated `generate-quiz` Edge Function.
 * Never exposes Gemini keys or quiz answer keys to the browser.
 */
export async function generateQuiz(
  payload: GenerateQuizPayload
): Promise<GeneratedQuizSession> {
  const { data, error } = await supabase.functions.invoke<GeneratedQuizSession>(
    "generate-quiz",
    {
      body: {
        notebookId: payload.notebookId,
        questionCount: payload.questionCount,
        difficulty: payload.difficulty,
        questionType: payload.questionType,
        topic: payload.topic?.trim() || undefined,
      },
    }
  );

  if (error) {
    const message = await extractEdgeFunctionError(
      error,
      "Unable to generate a quiz right now. Make sure the generate-quiz function is deployed and try again."
    );
    throw new Error(message);
  }

  if (!data || !data.quiz || !Array.isArray(data.questions)) {
    throw new Error("Received an unexpected response from the quiz service.");
  }

  return data;
}

/**
 * Lists saved quiz sets for a notebook (RLS limits results to the owner).
 * Questions/answer keys live in `quiz_questions`, which is blocked from browsers.
 */
export async function getQuizSets(notebookId: string): Promise<QuizSet[]> {
  const { data, error } = await supabase
    .from("quiz_sets")
    .select("id, notebook_id, title, difficulty, question_type, created_at")
    .eq("notebook_id", notebookId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Unable to load saved quizzes right now.");
  }

  return ((data ?? []) as QuizSetRow[]).map(mapQuizSetRow);
}

/**
 * Loads a saved quiz's answer-free questions via the `get-quiz` Edge Function.
 */
export async function getQuizById(
  quizId: string
): Promise<GeneratedQuizSession> {
  const { data, error } = await supabase.functions.invoke<GeneratedQuizSession>(
    "get-quiz",
    {
      body: { quizId },
    }
  );

  if (error) {
    const message = await extractEdgeFunctionError(
      error,
      "Unable to open this quiz right now. Make sure the get-quiz function is deployed and try again."
    );
    throw new Error(message);
  }

  if (!data || !data.quiz || !Array.isArray(data.questions)) {
    throw new Error("Received an unexpected response while loading the quiz.");
  }

  return data;
}

/**
 * Sends user answers to the `submit-quiz` Edge Function for server-side scoring.
 * Never calculates or sends a score from the browser.
 */
export async function submitQuiz(
  payload: SubmitQuizPayload
): Promise<QuizSubmissionResult> {
  const { data, error } = await supabase.functions.invoke<QuizSubmissionResult>(
    "submit-quiz",
    {
      body: {
        quizId: payload.quizId,
        answers: payload.answers,
      },
    }
  );

  if (error) {
    const message = await extractEdgeFunctionError(
      error,
      "Unable to grade this quiz right now. Make sure the submit-quiz function is deployed and try again."
    );
    throw new Error(message);
  }

  if (!data || !data.score || !Array.isArray(data.results)) {
    throw new Error("Received an unexpected grading response.");
  }

  return data;
}

/**
 * Deletes an owned quiz set (PostgreSQL cascades to its `quiz_questions`).
 */
export async function deleteQuizSet(quizId: string): Promise<void> {
  const { error } = await supabase.from("quiz_sets").delete().eq("id", quizId);

  if (error) {
    throw new Error("Unable to delete this quiz right now.");
  }
}
