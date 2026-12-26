import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addUrlSource,
  deleteSource,
  getSources,
  SourceServiceError,
  triggerSourceProcessing,
  uploadSource,
} from "../services/source.service";
import type {
  AddUrlSourcePayload,
  UploadSourcePayload,
} from "../types/source.types";

// Poll every 3 seconds ONLY while at least one source is still queued/processing.
const ACTIVE_POLL_INTERVAL_MS = 3000;

/**
 * Centralized React Query keys for sources.
 * Keeps cache invalidation simple and scoped to each notebook.
 */
export const sourceKeys = {
  all: ["sources"] as const,
  byNotebook: (notebookId: string) =>
    [...sourceKeys.all, "notebook", notebookId] as const,
};

/**
 * Skip retries for permanent errors (invalid ID, missing row, signed out).
 */
function shouldRetrySourceQuery(failureCount: number, error: Error): boolean {
  if (
    error instanceof SourceServiceError &&
    (error.code === "INVALID_INPUT" ||
      error.code === "NOT_FOUND" ||
      error.code === "UNAUTHENTICATED")
  ) {
    return false;
  }

  return failureCount < 2;
}

/**
 * Fetches all sources belonging to a notebook.
 * Automatically polls while any source is `queued` or `processing` and stops
 * polling once all sources are `ready` or `failed`.
 */
export function useSources(notebookId: string | undefined) {
  return useQuery({
    queryKey: sourceKeys.byNotebook(notebookId ?? ""),
    queryFn: () => getSources(notebookId!),
    enabled: Boolean(notebookId),
    retry: shouldRetrySourceQuery,
    refetchInterval: (query) => {
      const items = query.state.data;
      if (!items || items.length === 0) {
        return false;
      }
      const hasActiveWork = items.some(
        (source) => source.status === "queued" || source.status === "processing"
      );
      return hasActiveWork ? ACTIVE_POLL_INTERVAL_MS : false;
    },
  });
}

/**
 * Uploads a PDF, TXT, or VTT file and refreshes the notebook's source list.
 */
export function useUploadSource() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UploadSourcePayload) => uploadSource(payload),
    onSuccess: (_createdSource, variables) => {
      queryClient.invalidateQueries({
        queryKey: sourceKeys.byNotebook(variables.notebookId),
      });
    },
  });
}

/**
 * Adds a YouTube or webpage URL source and refreshes the notebook's source list.
 */
export function useAddUrlSource() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AddUrlSourcePayload) => addUrlSource(payload),
    onSuccess: (_createdSource, variables) => {
      queryClient.invalidateQueries({
        queryKey: sourceKeys.byNotebook(variables.notebookId),
      });
    },
  });
}

/**
 * Triggers (or retries) background ingestion for an existing source
 * via the authenticated `process-source` Edge Function.
 */
export function useTriggerSourceProcessing(notebookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sourceId: string) => triggerSourceProcessing(sourceId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: sourceKeys.byNotebook(notebookId),
      });
    },
  });
}

/**
 * Deletes a source from a notebook and refreshes that notebook's source list.
 */
export function useDeleteSource(notebookId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sourceId: string) => deleteSource(sourceId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: sourceKeys.byNotebook(notebookId),
      });
    },
  });
}
