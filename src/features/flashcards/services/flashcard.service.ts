import { supabase } from "../../../lib/supabase/client";
import { extractEdgeFunctionError } from "../../../utils/edgeFunctionError";
import type {
  Flashcard,
  FlashcardDeckSession,
  FlashcardDifficulty,
  FlashcardSet,
  GenerateFlashcardsPayload,
} from "../types/flashcard.types";

interface FlashcardSetRow {
  id: string;
  notebook_id: string;
  title: string;
  created_at: string;
}

interface FlashcardRow {
  id: string;
  front: string;
  back: string;
  difficulty: FlashcardDifficulty;
  card_order: number;
}

function mapFlashcardSetRow(row: FlashcardSetRow): FlashcardSet {
  return {
    id: row.id,
    notebookId: row.notebook_id,
    title: row.title,
    createdAt: row.created_at,
  };
}

function mapFlashcardRow(row: FlashcardRow): Flashcard {
  return {
    id: row.id,
    front: row.front,
    back: row.back,
    difficulty: row.difficulty,
    cardOrder: row.card_order,
  };
}

/**
 * Calls the authenticated `generate-flashcards` Edge Function.
 * Never exposes Gemini API keys to the browser.
 */
export async function generateFlashcards(
  payload: GenerateFlashcardsPayload
): Promise<FlashcardDeckSession> {
  const { data, error } = await supabase.functions.invoke<FlashcardDeckSession>(
    "generate-flashcards",
    {
      body: {
        notebookId: payload.notebookId,
        cardCount: payload.cardCount,
        difficulty: payload.difficulty,
        topic: payload.topic?.trim() || undefined,
      },
    }
  );

  if (error) {
    const message = await extractEdgeFunctionError(
      error,
      "Unable to generate flashcards right now. Make sure the generate-flashcards function is deployed and try again."
    );
    throw new Error(message);
  }

  if (!data || !data.deck || !Array.isArray(data.cards)) {
    throw new Error(
      "Received an unexpected response from the flashcard service."
    );
  }

  return data;
}

/**
 * Lists saved flashcard decks for a notebook (RLS limits results to the owner).
 */
export async function getFlashcardSets(
  notebookId: string
): Promise<FlashcardSet[]> {
  const { data, error } = await supabase
    .from("flashcard_sets")
    .select("id, notebook_id, title, created_at")
    .eq("notebook_id", notebookId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Unable to load saved flashcard decks right now.");
  }

  return ((data ?? []) as FlashcardSetRow[]).map(mapFlashcardSetRow);
}

/**
 * Loads one saved flashcard deck and its ordered cards directly via Supabase RLS.
 * Unlike `quiz_questions`, flashcards are study content (not hidden answer keys),
 * so owners are permitted to read them directly.
 */
export async function getFlashcardDeckById(
  setId: string
): Promise<FlashcardDeckSession> {
  const { data: setRow, error: setError } = await supabase
    .from("flashcard_sets")
    .select("id, notebook_id, title, created_at")
    .eq("id", setId)
    .maybeSingle();

  if (setError) {
    throw new Error("Unable to load this flashcard deck right now.");
  }
  if (!setRow) {
    throw new Error("Flashcard deck not found.");
  }

  const { data: cardRows, error: cardsError } = await supabase
    .from("flashcards")
    .select("id, front, back, difficulty, card_order")
    .eq("set_id", setId)
    .order("card_order", { ascending: true });

  if (cardsError) {
    throw new Error("Unable to load flashcards for this deck right now.");
  }

  const cards = ((cardRows ?? []) as FlashcardRow[]).map(mapFlashcardRow);

  return {
    deck: {
      ...mapFlashcardSetRow(setRow as FlashcardSetRow),
      cardCount: cards.length,
    },
    cards,
  };
}

/**
 * Deletes an owned flashcard deck (PostgreSQL cascades to its `flashcards`).
 */
export async function deleteFlashcardSet(setId: string): Promise<void> {
  const { error } = await supabase
    .from("flashcard_sets")
    .delete()
    .eq("id", setId);

  if (error) {
    throw new Error("Unable to delete this flashcard deck right now.");
  }
}
