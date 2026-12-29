import { z } from "zod";

export const QUIZ_TOPIC_MAX = 200;

/**
 * Validation schema for the Generate Quiz settings form.
 * Mirrors the server-side validation in `supabase/functions/generate-quiz/index.ts`.
 */
export const quizSettingsSchema = z.object({
  questionCount: z.union([z.literal(5), z.literal(10), z.literal(15)]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  questionType: z.enum(["mcq", "true_false"]),
  topic: z
    .string()
    .trim()
    .max(QUIZ_TOPIC_MAX, `Topic must be ${QUIZ_TOPIC_MAX} characters or fewer.`)
    .optional()
    .or(z.literal("")),
});

export type QuizSettingsFormValues = z.infer<typeof quizSettingsSchema>;
