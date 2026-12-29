import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteQuizSet,
  generateQuiz,
  getQuizById,
  getQuizSets,
  submitQuiz,
} from "../services/quiz.service";
import type {
  GenerateQuizPayload,
  SubmitQuizPayload,
} from "../types/quiz.types";

/**
 * Centralized TanStack Query keys for quizzes.
 */
export const quizKeys = {
  all: ["quizzes"] as const,
  list: (notebookId: string) => [...quizKeys.all, "list", notebookId] as const,
};

/**
 * Fetches saved quiz sets belonging to a notebook.
 */
export function useQuizSets(notebookId: string | undefined) {
  return useQuery({
    queryKey: quizKeys.list(notebookId ?? ""),
    queryFn: () => getQuizSets(notebookId!),
    enabled: Boolean(notebookId),
  });
}

/**
 * Generates a new quiz via the `generate-quiz` Edge Function and refreshes the list.
 */
export function useGenerateQuiz(notebookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Omit<GenerateQuizPayload, "notebookId">) =>
      generateQuiz({
        notebookId,
        ...payload,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quizKeys.list(notebookId) });
    },
  });
}

/**
 * Loads a saved quiz's answer-free questions from the `get-quiz` Edge Function.
 */
export function useLoadQuiz() {
  return useMutation({
    mutationFn: (quizId: string) => getQuizById(quizId),
  });
}

/**
 * Submits user answers to `submit-quiz` for server-side scoring and review.
 */
export function useSubmitQuiz() {
  return useMutation({
    mutationFn: (payload: SubmitQuizPayload) => submitQuiz(payload),
  });
}

/**
 * Deletes a saved quiz set and refreshes the notebook's quiz list.
 */
export function useDeleteQuizSet(notebookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (quizId: string) => deleteQuizSet(quizId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quizKeys.list(notebookId) });
    },
  });
}
