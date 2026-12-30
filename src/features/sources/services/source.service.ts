import type { PostgrestError } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase/client";
import { extractEdgeFunctionError } from "../../../utils/edgeFunctionError";
import { notebookIdSchema } from "../../notebooks/schemas/notebook.schema";
import {
  createUrlSourceSchema,
  SOURCES_BUCKET,
  sourceTitleSchema,
  validateSourceFile,
} from "../schemas/source.schema";
import type {
  AddUrlSourcePayload,
  DeleteSourceResult,
  Source,
  UploadSourcePayload,
} from "../types/source.types";

// Only select the columns the frontend needs.
const SOURCE_COLUMNS =
  "id, notebook_id, title, source_type, original_url, storage_path, status, error_message, created_at, updated_at";

/**
 * Custom error class with clear codes so UI and React Query hooks
 * know whether an error can be retried or shown directly to the user.
 */
export class SourceServiceError extends Error {
  readonly code:
    | "INVALID_INPUT"
    | "UNAUTHENTICATED"
    | "NOT_FOUND"
    | "STORAGE_ERROR"
    | "REQUEST_FAILED";

  constructor(
    message: string,
    code: SourceServiceError["code"],
    options?: { cause?: unknown }
  ) {
    super(message, options);
    this.name = "SourceServiceError";
    this.code = code;
  }
}

/**
 * Builds the required private storage path:
 * user-id/notebook-id/source-id/original.extension
 */
function buildSourceStoragePath(
  userId: string,
  notebookId: string,
  sourceId: string,
  extension: string
): string {
  return `${userId}/${notebookId}/${sourceId}/original.${extension}`;
}

/**
 * Validates that a UUID (notebook ID or source ID) has the correct format.
 */
function assertUuid(id: string, label: string): string {
  const result = notebookIdSchema.safeParse(id);
  if (!result.success) {
    throw new SourceServiceError(`Invalid ${label}.`, "INVALID_INPUT");
  }
  return result.data;
}

/**
 * Converts Supabase database errors into safe, user-friendly messages
 * without exposing internal schema or policy details.
 */
function mapPostgrestError(
  error: PostgrestError,
  fallback: string
): SourceServiceError {
  if (error.code === "22P02") {
    return new SourceServiceError("Invalid request data.", "INVALID_INPUT", {
      cause: error,
    });
  }

  if (error.code === "42501") {
    return new SourceServiceError(
      "You do not have permission to perform this action.",
      "NOT_FOUND",
      { cause: error }
    );
  }

  if (error.code === "PGRST116") {
    return new SourceServiceError("Source not found.", "NOT_FOUND", {
      cause: error,
    });
  }

  return new SourceServiceError(fallback, "REQUEST_FAILED", {
    cause: error,
  });
}

/**
 * Gets all sources that belong to a notebook, newest first.
 * Ownership is enforced automatically by Supabase RLS policies.
 */
export async function getSources(notebookId: string): Promise<Source[]> {
  const validNotebookId = assertUuid(notebookId, "notebook ID");

  const { data, error } = await supabase
    .from("sources")
    .select(SOURCE_COLUMNS)
    .eq("notebook_id", validNotebookId)
    .order("created_at", { ascending: false });

  if (error) {
    throw mapPostgrestError(
      error,
      "Unable to load sources right now. Please try again."
    );
  }

  return (data ?? []) as Source[];
}

/**
 * Uploads a PDF, TXT, or VTT file to the private `learnlm-sources` bucket
 * and saves its metadata row in `public.sources`.
 *
 * If saving the database row fails, we try to delete the uploaded file so
 * it does not become an orphan file in Storage.
 */
export async function uploadSource(
  payload: UploadSourcePayload
): Promise<Source> {
  // 1. Validate notebook ID, title, and file on the client.
  const validNotebookId = assertUuid(payload.notebookId, "notebook ID");
  const titleResult = sourceTitleSchema.safeParse(payload.title);
  if (!titleResult.success) {
    throw new SourceServiceError(
      titleResult.error.issues[0]?.message ?? "Please enter a valid title.",
      "INVALID_INPUT"
    );
  }

  const fileCheck = validateSourceFile(payload.file);
  if (!fileCheck.ok) {
    throw new SourceServiceError(fileCheck.message, "INVALID_INPUT");
  }

  // 2. Get the verified authenticated user from Supabase Auth.
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new SourceServiceError(
      "You must be signed in to upload a source.",
      "UNAUTHENTICATED",
      { cause: userError }
    );
  }

  // 3. Generate a unique source ID and build the private storage path.
  const sourceId = crypto.randomUUID();
  const storagePath = buildSourceStoragePath(
    userData.user.id,
    validNotebookId,
    sourceId,
    fileCheck.extension
  );

  // 4. Upload the file to private Supabase Storage (never overwrite existing files).
  const { error: uploadError } = await supabase.storage
    .from(SOURCES_BUCKET)
    .upload(storagePath, payload.file, {
      contentType: payload.file.type || undefined,
      upsert: false,
    });

  if (uploadError) {
    throw new SourceServiceError(
      "Unable to upload the file. Please check the file and try again.",
      "STORAGE_ERROR",
      { cause: uploadError }
    );
  }

  // 5. Insert the source metadata row into `public.sources`.
  const { data: createdSource, error: insertError } = await supabase
    .from("sources")
    .insert({
      id: sourceId,
      notebook_id: validNotebookId,
      title: titleResult.data,
      source_type: fileCheck.sourceType,
      original_url: null,
      storage_path: storagePath,
      status: "queued",
    })
    .select(SOURCE_COLUMNS)
    .single();

  if (insertError) {
    // 6. Try to clean up the uploaded file if the database insert failed.
    const { error: cleanupError } = await supabase.storage
      .from(SOURCES_BUCKET)
      .remove([storagePath]);

    if (cleanupError) {
      throw new SourceServiceError(
        "Source could not be saved, and automatic file cleanup failed. Please contact support if this keeps happening.",
        "REQUEST_FAILED",
        { cause: insertError }
      );
    }

    throw mapPostgrestError(
      insertError,
      "File uploaded, but saving source details failed. The upload was rolled back."
    );
  }

  return createdSource as Source;
}

/**
 * Adds a YouTube or webpage URL source to a notebook.
 * Only saves the URL — never uploads it as a file or scrapes it in the browser.
 */
export async function addUrlSource(
  payload: AddUrlSourcePayload
): Promise<Source> {
  const validNotebookId = assertUuid(payload.notebookId, "notebook ID");

  const schema = createUrlSourceSchema(payload.sourceType);
  const parsed = schema.safeParse({
    title: payload.title,
    url: payload.url,
  });

  if (!parsed.success) {
    throw new SourceServiceError(
      parsed.error.issues[0]?.message ?? "Please check the title and URL.",
      "INVALID_INPUT"
    );
  }

  const { data, error } = await supabase
    .from("sources")
    .insert({
      notebook_id: validNotebookId,
      title: parsed.data.title,
      source_type: payload.sourceType,
      original_url: parsed.data.url,
      storage_path: null,
      status: "queued",
    })
    .select(SOURCE_COLUMNS)
    .single();

  if (error) {
    throw mapPostgrestError(
      error,
      "Unable to add this URL source right now. Please try again."
    );
  }

  return data as Source;
}

/**
 * Creates a short-lived signed URL so an authenticated user can preview or
 * download a private file. Never uses public URLs.
 */
export async function getSourceSignedUrl(
  storagePath: string,
  expiresInSeconds = 60
): Promise<string> {
  if (!storagePath.trim()) {
    throw new SourceServiceError("File path is missing.", "INVALID_INPUT");
  }

  const { data, error } = await supabase.storage
    .from(SOURCES_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new SourceServiceError(
      "Unable to open this file right now. Please try again.",
      "STORAGE_ERROR",
      { cause: error }
    );
  }

  return data.signedUrl;
}

/**
 * Deletes a source record and its associated Storage file (if any).
 *
 * Security & partial failure handling:
 * - We delete the database row first so an unauthorized request cannot
 *   delete a Storage file.
 * - We use the `storage_path` returned by Postgres (not a client-provided value).
 * - If the file cannot be removed from Storage afterward, we return a warning
 *   instead of pretending everything succeeded.
 */
export async function deleteSource(
  sourceId: string
): Promise<DeleteSourceResult> {
  const validSourceId = assertUuid(sourceId, "source ID");

  const { data: deletedRow, error: deleteError } = await supabase
    .from("sources")
    .delete()
    .eq("id", validSourceId)
    .select("id, storage_path")
    .maybeSingle();

  if (deleteError) {
    throw mapPostgrestError(
      deleteError,
      "Unable to delete this source right now. Please try again."
    );
  }

  if (!deletedRow) {
    throw new SourceServiceError("Source not found.", "NOT_FOUND");
  }

  // URL sources have no stored file, so we are done.
  if (!deletedRow.storage_path) {
    return {
      deletedFromDb: true,
      deletedFromStorage: true,
    };
  }

  // Remove the private file from Supabase Storage.
  const { error: storageError } = await supabase.storage
    .from(SOURCES_BUCKET)
    .remove([deletedRow.storage_path]);

  if (storageError) {
    return {
      deletedFromDb: true,
      deletedFromStorage: false,
      warning:
        "The source was removed from your notebook, but its stored file could not be deleted automatically.",
    };
  }

  return {
    deletedFromDb: true,
    deletedFromStorage: true,
  };
}

/**
 * Calls the authenticated `process-source` Supabase Edge Function to queue
 * background extraction, LangChain chunking, Gemini embedding, and storage.
 * Only sends `{ sourceId }` — the backend verifies ownership via RLS.
 */
export async function triggerSourceProcessing(sourceId: string): Promise<void> {
  const validSourceId = assertUuid(sourceId, "source ID");

  const { error } = await supabase.functions.invoke("process-source", {
    body: { sourceId: validSourceId },
  });

  if (error) {
    const message = await extractEdgeFunctionError(
      error,
      "Source was saved, but background processing could not be started right now."
    );
    throw new SourceServiceError(message, "REQUEST_FAILED", { cause: error });
  }
}
