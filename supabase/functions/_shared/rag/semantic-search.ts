// Semantic search helper for LearnLM RAG queries.
// Takes `supabase` and `apiKey` as parameters (no env reads inside),
// so it stays easy to test and never uses the service-role key.

import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { GoogleGenAI } from "npm:@google/genai@^1.0.0";
import type { RetrievedChunk, SourceType } from "./types.ts";

// Must match `worker/src/services/embeddings/gemini-embeddings.ts`.
export const EMBEDDING_MODEL = "gemini-embedding-001";
export const EMBEDDING_DIMS = 768;

export const DEFAULT_MATCH_COUNT = 5;
export const MAX_MATCH_COUNT = 20;

interface MatchSourceChunkRow {
  chunk_id: string;
  source_id: string;
  notebook_id: string;
  chunk_index: number;
  content: string;
  similarity: number;
  source_title: string;
  source_type: SourceType;
  source_url: string | null;
  page_number: number | null;
  start_seconds: number | null;
  end_seconds: number | null;
}

/**
 * L2-normalizes a truncated 768-dim vector for accurate cosine similarity.
 */
function normalizeVector(vector: number[]): number[] {
  const norm = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
  return norm === 0 ? vector : vector.map((v) => v / norm);
}

/**
 * Generates a normalized 768-dim embedding for the user's question
 * using `taskType: "RETRIEVAL_QUERY"`.
 */
export async function generateQueryEmbedding(
  question: string,
  apiKey: string
): Promise<number[]> {
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.embedContent({
    model: EMBEDDING_MODEL,
    contents: [question.trim()],
    config: {
      outputDimensionality: EMBEDDING_DIMS,
      taskType: "RETRIEVAL_QUERY",
    },
  });

  const values = response.embeddings?.[0]?.values;
  if (
    !Array.isArray(values) ||
    values.length !== EMBEDDING_DIMS ||
    values.some((v) => typeof v !== "number" || !Number.isFinite(v))
  ) {
    throw new Error("Invalid embedding returned by Gemini.");
  }

  return normalizeVector(values);
}

/**
 * Finds the top matching chunks inside one notebook using the user-scoped
 * Supabase client (so PostgreSQL RLS automatically protects every row).
 */
export async function retrieveRelevantChunks(params: {
  question: string;
  notebookId: string;
  supabase: SupabaseClient;
  apiKey: string;
  matchCount?: number;
}): Promise<RetrievedChunk[]> {
  const safeLimit = Math.min(
    Math.max(Math.trunc(params.matchCount ?? DEFAULT_MATCH_COUNT), 1),
    MAX_MATCH_COUNT
  );

  // 1. Convert the user's question into a 768-dim vector.
  const queryEmbedding = await generateQueryEmbedding(
    params.question,
    params.apiKey
  );

  // 2. Call the `match_source_chunks` RPC (SECURITY INVOKER + RLS).
  const { data, error } = await params.supabase.rpc("match_source_chunks", {
    p_query_embedding: `[${queryEmbedding.join(",")}]`,
    p_notebook_id: params.notebookId,
    p_match_count: safeLimit,
  });

  if (error) {
    throw new Error("Failed to search notebook sources.", { cause: error });
  }

  // 3. Map snake_case DB columns to clean camelCase objects.
  const rows = (data ?? []) as MatchSourceChunkRow[];
  return rows.map((row) => ({
    chunkId: row.chunk_id,
    sourceId: row.source_id,
    notebookId: row.notebook_id,
    chunkIndex: row.chunk_index,
    content: row.content,
    similarity: Number(row.similarity),
    sourceTitle: row.source_title,
    sourceType: row.source_type,
    sourceUrl: row.source_url,
    pageNumber: row.page_number,
    startSeconds: row.start_seconds === null ? null : Number(row.start_seconds),
    endSeconds: row.end_seconds === null ? null : Number(row.end_seconds),
  }));
}
