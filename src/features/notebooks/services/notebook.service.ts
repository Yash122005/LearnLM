import type { PostgrestError } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase/client";
import {
  notebookIdSchema,
  notebookSchema,
} from "../schemas/notebook.schema";
import type {
  CreateNotebookPayload,
  Notebook,
  UpdateNotebookPayload,
} from "../types/notebook.types";

// Explicit column list avoids accidentally selecting unexpected columns later.
const NOTEBOOK_COLUMNS =
  "id, user_id, title, description, created_at, updated_at";

/**
 * Error class carrying a flag for non-retryable client/domain failures
 * (such as invalid IDs, missing notebooks, or unauthenticated state).
 */
export class NotebookServiceError extends Error {
  readonly code: "INVALID_ID" | "NOT_FOUND" | "UNAUTHENTICATED" | "REQUEST_FAILED";

  constructor(
    message: string,
    code: NotebookServiceError["code"],
    options?: { cause?: unknown }
  ) {
    super(message, options);
    this.name = "NotebookServiceError";
    this.code = code;
  }
}

/**
 * Validates a notebook UUID before sending a request to Supabase.
 */
function assertValidNotebookId(notebookId: string): string {
  const result = notebookIdSchema.safeParse(notebookId);
  if (!result.success) {
    throw new NotebookServiceError("Invalid notebook ID.", "INVALID_ID");
  }
  return result.data;
}

/**
 * Converts an optional description string into either trimmed text or `null`
 * so empty inputs are stored consistently in PostgreSQL.
 */
function normalizeDescription(description?: string | null): string | null {
  const trimmed = description?.trim() ?? ""; // ?? -> 
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Maps Supabase/PostgREST errors to safe, user-facing messages so internal
 * database schema or policy details are never leaked to the UI.
 */
function mapPostgrestError(
  error: PostgrestError,
  fallback: string
): NotebookServiceError {
  if (error.code === "22P02") {
    return new NotebookServiceError("Invalid notebook ID.", "INVALID_ID", {
      cause: error,
    });
  }

  if (error.code === "PGRST116") {
    return new NotebookServiceError("Notebook not found.", "NOT_FOUND", {
      cause: error,
    });
  }

  return new NotebookServiceError(fallback, "REQUEST_FAILED", {
    cause: error,
  });
}

/**
 * Fetches the authenticated user's notebooks ordered by most recently updated.
 * Ownership filtering is enforced independently by Supabase RLS policies.
 */
export async function getNotebooks(): Promise<Notebook[]> {
  const { data, error } = await supabase
    .from("notebooks")
    .select(NOTEBOOK_COLUMNS)
    .order("updated_at", { ascending: false });

  if (error) {
    throw mapPostgrestError(
      error,
      "Unable to load notebooks right now. Please try again."
    );
  }

  return (data ?? []) as Notebook[];
}

/**
 * Fetches a single notebook by ID.
 * Returns a NOT_FOUND error if the notebook does not exist or belongs to another user.
 */
export async function getNotebookById(notebookId: string): Promise<Notebook> {
  const validId = assertValidNotebookId(notebookId);

  const { data, error } = await supabase
    .from("notebooks")
    .select(NOTEBOOK_COLUMNS)
    .eq("id", validId)
    .maybeSingle();

  if (error) {
    throw mapPostgrestError(
      error,
      "Unable to load this notebook right now. Please try again."
    );
  }

  if (!data) {
    throw new NotebookServiceError("Notebook not found.", "NOT_FOUND");
  }

  return data as Notebook;
}

/**
 * Creates a new notebook owned by the currently authenticated Supabase user.
 * Never accepts a `user_id` from the caller/form — reads it from `auth.getUser()`,
 * and Supabase RLS independently checks `user_id = (select auth.uid())`.
 */
export async function createNotebook(
  input: CreateNotebookPayload
): Promise<Notebook> {
  // Validate again at the service boundary (defense-in-depth).
  const parsed = notebookSchema.parse({
    title: input.title,
    description: input.description ?? "",
  });

  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) {
    throw new NotebookServiceError(
      "You must be signed in to create a notebook.",
      "UNAUTHENTICATED",
      { cause: userError }
    );
  }

  const { data, error } = await supabase
    .from("notebooks")
    .insert({
      user_id: userData.user.id,
      title: parsed.title,
      description: normalizeDescription(parsed.description),
    })
    .select(NOTEBOOK_COLUMNS)
    .single();

  if (error) {
    throw mapPostgrestError(
      error,
      "Unable to create notebook right now. Please try again."
    );
  }

  return data as Notebook;
}

/**
 * Updates an existing notebook's title and description.
 * Sets `updated_at` explicitly because the initial schema does not yet have
 * an automatic `updated_at` trigger.
 */
export async function updateNotebook(
  notebookId: string,
  input: UpdateNotebookPayload
): Promise<Notebook> {
  const validId = assertValidNotebookId(notebookId);
  const parsed = notebookSchema.parse({
    title: input.title,
    description: input.description ?? "",
  });

  const { data, error } = await supabase
    .from("notebooks")
    .update({
      title: parsed.title,
      description: normalizeDescription(parsed.description),
      updated_at: new Date().toISOString(),
    })
    .eq("id", validId)
    .select(NOTEBOOK_COLUMNS)
    .maybeSingle();

  if (error) {
    throw mapPostgrestError(
      error,
      "Unable to update notebook right now. Please try again."
    );
  }

  if (!data) {
    throw new NotebookServiceError("Notebook not found.", "NOT_FOUND");
  }

  return data as Notebook;
}

/**
 * Deletes a notebook by ID.
 * Selecting the deleted row ensures we report NOT_FOUND if the ID does not
 * exist or is blocked by RLS.
 */
export async function deleteNotebook(notebookId: string): Promise<void> {
  const validId = assertValidNotebookId(notebookId);

  const { data, error } = await supabase
    .from("notebooks")
    .delete()
    .eq("id", validId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw mapPostgrestError(
      error,
      "Unable to delete notebook right now. Please try again."
    );
  }

  if (!data) {
    throw new NotebookServiceError("Notebook not found.", "NOT_FOUND");
  }
}
