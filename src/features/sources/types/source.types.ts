// Supported source types stored in `public.sources.source_type`.
export type SourceType = "pdf" | "text" | "vtt" | "youtube" | "web";

// Subset of source types that upload a file to Supabase Storage.
export type FileSourceType = "pdf" | "text" | "vtt";

// Subset of source types that save an external URL without uploading a file.
export type UrlSourceType = "youtube" | "web";

// Processing status values stored in `public.sources.status`.
export type SourceStatus = "queued" | "processing" | "ready" | "failed";

/**
 * Matches one row in the `public.sources` database table.
 */
export interface Source {
  id: string;
  notebook_id: string;
  title: string;
  source_type: SourceType;
  original_url: string | null;
  storage_path: string | null;
  status: SourceStatus;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Data needed to upload a PDF, TXT, or VTT file into a notebook.
 */
export interface UploadSourcePayload {
  notebookId: string;
  file: File;
  title: string;
}

/**
 * Data needed to add a YouTube or webpage URL into a notebook.
 */
export interface AddUrlSourcePayload {
  notebookId: string;
  sourceType: UrlSourceType;
  title: string;
  url: string;
}

/**
 * Outcome returned when deleting a source.
 * Reports partial failure honestly if the database row is removed
 * but the Storage file could not be deleted.
 */
export interface DeleteSourceResult {
  deletedFromDb: boolean;
  deletedFromStorage: boolean;
  warning?: string;
}
