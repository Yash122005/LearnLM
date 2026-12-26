import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createNotebook,
  deleteNotebook,
  getNotebookById,
  getNotebooks,
  NotebookServiceError,
  updateNotebook,
} from "../services/notebook.service";
import type {
  CreateNotebookPayload,
  UpdateNotebookPayload,
} from "../types/notebook.types";

/**
 * Centralized query keys for notebook queries.
 * Makes cache invalidation predictable and prevents key typos.
 */
export const notebookKeys = {
  all: ["notebooks"] as const,
  lists: () => [...notebookKeys.all, "list"] as const,
  detail: (notebookId: string) =>
    [...notebookKeys.all, "detail", notebookId] as const,
};

/**
 * Avoid retrying permanent client/domain errors like invalid IDs or 404s.
 */
function shouldRetryNotebookQuery(failureCount: number, error: Error): boolean {
  if (
    error instanceof NotebookServiceError &&
    (error.code === "INVALID_ID" ||
      error.code === "NOT_FOUND" ||
      error.code === "UNAUTHENTICATED")
  ) {
    return false;
  }

  return failureCount < 2;
}

/**
 * Fetches all notebooks for the currently authenticated user.
 */
export function useNotebooks() {
  return useQuery({
    queryKey: notebookKeys.lists(),
    queryFn: getNotebooks,
    retry: shouldRetryNotebookQuery,
  });
}

/**
 * Fetches a single notebook by its ID.
 * Stays disabled until a non-empty `notebookId` is provided.
 */
export function useNotebook(notebookId: string | undefined) {
  return useQuery({
    queryKey: notebookKeys.detail(notebookId ?? ""),
    queryFn: () => getNotebookById(notebookId!),
    enabled: Boolean(notebookId),
    retry: shouldRetryNotebookQuery,
  });
}

/**
 * Creates a notebook, caches its detail entry, and refreshes the notebook list.
 */
export function useCreateNotebook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateNotebookPayload) => createNotebook(payload),
    onSuccess: (createdNotebook) => {
      // Seed the detail cache so opening the new notebook feels instant.
      queryClient.setQueryData(
        notebookKeys.detail(createdNotebook.id),
        createdNotebook
      );
      queryClient.invalidateQueries({ queryKey: notebookKeys.lists() });
    },
  });
}

/**
 * Updates a notebook's title/description and refreshes affected caches.
 */
export function useUpdateNotebook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      notebookId,
      payload,
    }: {
      notebookId: string;
      payload: UpdateNotebookPayload;
    }) => updateNotebook(notebookId, payload),
    onSuccess: (updatedNotebook) => {
      queryClient.setQueryData(
        notebookKeys.detail(updatedNotebook.id),
        updatedNotebook
      );
      queryClient.invalidateQueries({ queryKey: notebookKeys.lists() });
    },
  });
}

/**
 * Deletes a notebook, removes its detail cache entry, and refreshes the list.
 */
export function useDeleteNotebook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notebookId: string) => deleteNotebook(notebookId),
    onSuccess: (_data, notebookId) => {
      queryClient.removeQueries({ queryKey: notebookKeys.detail(notebookId) });
      queryClient.invalidateQueries({ queryKey: notebookKeys.lists() });
    },
  });
}
