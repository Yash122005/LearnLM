// Shared chunk retrieval helper for study material generation
// (reused by `generate-quiz` and `generate-flashcards`).
//
// - Topic provided: semantic pgvector search via existing `retrieveRelevantChunks`
// - No topic: bounded, evenly spaced sample across all `ready` sources
//   in the notebook so generated questions/cards cover more than 5 chunks.
//
// Always accepts a user-scoped Supabase client so RLS enforces ownership.

import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { MAX_MATCH_COUNT, retrieveRelevantChunks } from "./semantic-search.ts";
import type { RetrievedChunk, SourceType } from "./types.ts";

const MAX_SCAN_CHUNKS = 120;
const DEFAULT_BROAD_CHUNK_LIMIT = 24;

interface RawChunkSource {
  title: string;
  source_type: SourceType;
  original_url: string | null;
  status: string;
}

interface RawStudyChunkRow {
  id: string;
  source_id: string;
  notebook_id: string;
  chunk_index: number;
  content: string;
  page_number: number | null;
  start_seconds: number | null;
  end_seconds: number | null;
  sources: RawChunkSource | RawChunkSource[];
}

/**
 * Picks up to `limit` evenly spaced items while preserving document order.
 */
function sampleEvenly<T>(items: T[], limit: number): T[] {
  if (items.length <= limit) return items;
  if (limit <= 1) return items.slice(0, 1);

  const sampled: T[] = [];
  const step = (items.length - 1) / (limit - 1);

  for (let i = 0; i < limit; i++) {
    sampled.push(items[Math.round(i * step)]);
  }

  return sampled;
}

/**
 * Retrieves grounded source chunks for generating a quiz or flashcard deck.
 * Never selects the 768-dim `embedding` column over the network.
 */
export async function fetchStudyChunks(params: {
  notebookId: string;
  itemCount: number;
  topic?: string;
  supabase: SupabaseClient;
  apiKey: string;
}): Promise<RetrievedChunk[]> {
  // 1. Topic-specific request: reuse Day 5 semantic vector search.
  if (params.topic && params.topic.trim().length > 0) {
    const matchCount = Math.min(
      Math.max(params.itemCount + 5, 12),
      MAX_MATCH_COUNT
    );

    return await retrieveRelevantChunks({
      question: params.topic.trim(),
      notebookId: params.notebookId,
      supabase: params.supabase,
      apiKey: params.apiKey,
      matchCount,
    });
  }

  // 2. Notebook-wide request: scan a bounded set of chunks from `ready` sources
  //    ordered by source and chunk index, then sample evenly across them.
  const { data, error } = await params.supabase
    .from("source_chunks")
    .select(
      `
      id,
      source_id,
      notebook_id,
      chunk_index,
      content,
      page_number,
      start_seconds,
      end_seconds,
      sources!inner (
        title,
        source_type,
        original_url,
        status
      )
    `
    )
    .eq("notebook_id", params.notebookId)
    .eq("sources.status", "ready")
    .order("source_id", { ascending: true })
    .order("chunk_index", { ascending: true })
    .limit(MAX_SCAN_CHUNKS);

  if (error) {
    throw new Error("Failed to load notebook source chunks.", { cause: error });
  }

  const rows = (data ?? []) as unknown as RawStudyChunkRow[];
  const sampled = sampleEvenly(rows, DEFAULT_BROAD_CHUNK_LIMIT);

  return sampled.map((row) => {
    const source = Array.isArray(row.sources) ? row.sources[0] : row.sources;

    return {
      chunkId: row.id,
      sourceId: row.source_id,
      notebookId: row.notebook_id,
      chunkIndex: row.chunk_index,
      content: row.content,
      // Broad sampling does not compute cosine similarity.
      similarity: 0,
      sourceTitle: source.title,
      sourceType: source.source_type,
      sourceUrl: source.original_url,
      pageNumber: row.page_number,
      startSeconds:
        row.start_seconds === null ? null : Number(row.start_seconds),
      endSeconds: row.end_seconds === null ? null : Number(row.end_seconds),
    };
  });
}
