import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteFlashcardSet,
  generateFlashcards,
  getFlashcardDeckById,
  getFlashcardSets,
} from "../services/flashcard.service";
import type { GenerateFlashcardsPayload } from "../types/flashcard.types";

/**
 * Centralized TanStack Query keys for flashcards.
 */
export const flashcardKeys = {
  all: ["flashcards"] as const,
  list: (notebookId: string) =>
    [...flashcardKeys.all, "list", notebookId] as const,
};

/**
 * Fetches saved flashcard decks belonging to a notebook.
 */
export function useFlashcardSets(notebookId: string | undefined) {
  return useQuery({
    queryKey: flashcardKeys.list(notebookId ?? ""),
    queryFn: () => getFlashcardSets(notebookId!),
    enabled: Boolean(notebookId),
  });
}

/**
 * Generates a new flashcard deck via the `generate-flashcards` Edge Function.
 */
export function useGenerateFlashcards(notebookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Omit<GenerateFlashcardsPayload, "notebookId">) =>
      generateFlashcards({
        notebookId,
        ...payload,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: flashcardKeys.list(notebookId),
      });
    },
  });
}

/**
 * Loads a saved flashcard deck and its cards directly under RLS.
 */
export function useLoadFlashcardDeck() {
  return useMutation({
    mutationFn: (setId: string) => getFlashcardDeckById(setId),
  });
}

/**
 * Deletes a saved flashcard deck and refreshes the notebook's deck list.
 */
export function useDeleteFlashcardSet(notebookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (setId: string) => deleteFlashcardSet(setId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: flashcardKeys.list(notebookId),
      });
    },
  });
}
