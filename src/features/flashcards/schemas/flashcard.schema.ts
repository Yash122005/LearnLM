import { z } from "zod";

export const FLASHCARD_TOPIC_MAX = 200;

/**
 * Validation schema for the Generate Flashcards settings form.
 * Mirrors `supabase/functions/generate-flashcards/index.ts`.
 */
export const flashcardSettingsSchema = z.object({
  cardCount: z.union([z.literal(5), z.literal(10), z.literal(15)]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  topic: z
    .string()
    .trim()
    .max(
      FLASHCARD_TOPIC_MAX,
      `Topic must be ${FLASHCARD_TOPIC_MAX} characters or fewer.`
    )
    .optional()
    .or(z.literal("")),
});

export type FlashcardSettingsFormValues = z.infer<
  typeof flashcardSettingsSchema
>;
