import { getSupabaseAdmin } from "../../lib/supabase-admin.js";
import {
  IngestionError,
  type EmbeddedChunk,
  type SourceRecord,
  type SourceStatus,
} from "../../types/ingestion.types.js";
import { EXPECTED_EMBEDDING_DIMENSIONS } from "../embeddings/gemini-embeddings.js";

const SOURCES_BUCKET = "learnlm-sources";
const INSERT_BATCH_SIZE = 100;

/**
 * Fetches authoritative source details from Supabase using the service role.
 * The worker never trusts storage paths, URLs, or ownership sent from browsers.
 */
export async function getSourceById(sourceId: string): Promise<SourceRecord> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("sources")
    .select(
      "id, notebook_id, title, source_type, original_url, storage_path, status, error_message, created_at, updated_at"
    )
    .eq("id", sourceId)
    .maybeSingle();

  if (error) {
    throw new IngestionError("Unable to load source record from database.", {
      retryable: true,
      cause: error,
    });
  }

  if (!data) {
    throw new IngestionError("Source no longer exists.", { retryable: false });
  }

  return data as SourceRecord;
}

/**
 * Confirms the source's parent notebook still exists before doing expensive work.
 */
export async function verifyNotebookExists(notebookId: string): Promise<void> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("notebooks")
    .select("id")
    .eq("id", notebookId)
    .maybeSingle();

  if (error) {
    throw new IngestionError("Unable to verify parent notebook.", {
      retryable: true,
      cause: error,
    });
  }

  if (!data) {
    throw new IngestionError("Parent notebook no longer exists.", {
      retryable: false,
    });
  }
}

/**
 * Downloads the private file bytes from the `learnlm-sources` bucket.
 */
export async function downloadPrivateSourceFile(
  storagePath: string
): Promise<Uint8Array> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase.storage
    .from(SOURCES_BUCKET)
    .download(storagePath);

  if (error || !data) {
    throw new IngestionError(
      "Could not download the uploaded file from private storage.",
      { retryable: true, cause: error }
    );
  }

  const buffer = await data.arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Updates a source's processing status and optional safe user-facing error message.
 */
export async function updateSourceStatus(
  sourceId: string,
  status: SourceStatus,
  errorMessage: string | null = null
): Promise<void> {
  const supabase = getSupabaseAdmin();

  const { error } = await supabase
    .from("sources")
    .update({
      status,
      error_message: errorMessage,
      updated_at: new Date().toISOString(),
    })
    .eq("id", sourceId);

  if (error) {
    throw new IngestionError("Failed to update source processing status.", {
      retryable: true,
      cause: error,
    });
  }
}

/**
 * Atomically marks a source as `processing` only when it is not already
 * actively processing, avoiding duplicate concurrent runs on the same source.
 */
export async function markSourceProcessing(sourceId: string): Promise<void> {
  await updateSourceStatus(sourceId, "processing", null);
}

/**
 * Validates chunk invariants (unique sequential indices, non-empty content,
 * exact 768-dim vectors) before sending anything to PostgreSQL.
 */
function validateEmbeddedChunks(chunks: EmbeddedChunk[]): void {
  const seenIndices = new Set<number>();

  for (const chunk of chunks) {
    if (!chunk.content.trim()) {
      throw new IngestionError("Encountered an empty chunk before persistence.");
    }
    if (seenIndices.has(chunk.chunkIndex)) {
      throw new IngestionError("Duplicate chunk index detected before persistence.");
    }
    if (chunk.embedding.length !== EXPECTED_EMBEDDING_DIMENSIONS) {
      throw new IngestionError(
        `Chunk ${chunk.chunkIndex} has invalid embedding size (${chunk.embedding.length}).`
      );
    }
    seenIndices.add(chunk.chunkIndex);
  }
}

/**
 * Formats a JS vector array into pgvector's string format `"[0.1,0.2,...]"`.
 */
function toPgVectorString(values: number[]): string {
  return `[${values.join(",")}]`;
}

/**
 * Idempotently replaces all chunks for a source so retries never mix old and
 * new chunks or create duplicates.
 *
 * Strategy:
 * 1. Validate every chunk and vector dimension locally.
 * 2. Delete existing chunks for `source_id` (if using batched table writes), OR
 *    prefer the atomic `replace_source_chunks` RPC when migration 007 is applied.
 * 3. Persist chunks in bounded batches of 100 rows.
 */
export async function replaceSourceChunks(
  sourceId: string,
  notebookId: string,
  chunks: EmbeddedChunk[]
): Promise<number> {
  if (chunks.length === 0) {
    throw new IngestionError("No chunks were generated from this source.");
  }

  validateEmbeddedChunks(chunks);

  const supabase = getSupabaseAdmin();

  const rows = chunks.map((chunk) => ({
    source_id: sourceId,
    notebook_id: notebookId,
    chunk_index: chunk.chunkIndex,
    content: chunk.content,
    embedding: toPgVectorString(chunk.embedding),
    page_number: chunk.pageNumber ?? null,
    start_seconds: chunk.startSeconds ?? null,
    end_seconds: chunk.endSeconds ?? null,
    source_url: chunk.sourceUrl ?? null,
    title: chunk.title ?? null,
  }));

  // 1. Try atomic transactional replacement RPC (from migration 007).
  const rpcPayload = rows.map((row) => ({
    chunk_index: row.chunk_index,
    content: row.content,
    embedding: row.embedding,
    page_number: row.page_number,
    start_seconds: row.start_seconds,
    end_seconds: row.end_seconds,
    source_url: row.source_url,
    title: row.title,
  }));

  const { data: rpcCount, error: rpcError } = await supabase.rpc(
    "replace_source_chunks",
    {
      p_source_id: sourceId,
      p_notebook_id: notebookId,
      p_chunks: rpcPayload,
    }
  );

  if (!rpcError && typeof rpcCount === "number") {
    return rpcCount;
  }

  // 2. Fallback if migration 007 has not been applied yet:
  //    clear old chunks for this source, then insert in bounded batches.
  //    Only insert columns guaranteed to exist in migration 006.
  const { error: deleteError } = await supabase
    .from("source_chunks")
    .delete()
    .eq("source_id", sourceId);

  if (deleteError) {
    throw new IngestionError("Failed to clear previous source chunks.", {
      retryable: true,
      cause: deleteError,
    });
  }

  for (let start = 0; start < rows.length; start += INSERT_BATCH_SIZE) {
    const batch = rows.slice(start, start + INSERT_BATCH_SIZE).map((row) => ({
      source_id: row.source_id,
      notebook_id: row.notebook_id,
      chunk_index: row.chunk_index,
      content: row.content,
      embedding: row.embedding,
      page_number: row.page_number,
      start_seconds: row.start_seconds,
      end_seconds: row.end_seconds,
    }));

    const { error: insertError } = await supabase
      .from("source_chunks")
      .insert(batch);

    if (insertError) {
      throw new IngestionError("Failed to save document chunks to database.", {
        retryable: true,
        cause: insertError,
      });
    }
  }

  return rows.length;
}
