// Shared types for the LearnLM RAG query pipeline.

export type SourceType = "pdf" | "text" | "vtt" | "youtube" | "web";

/**
 * One matching chunk returned by the `match_source_chunks` RPC.
 * Raw 768-dim embedding vectors are never returned to the frontend.
 */
export interface RetrievedChunk {
  chunkId: string;
  sourceId: string;
  notebookId: string;
  chunkIndex: number;
  content: string;
  similarity: number;
  sourceTitle: string;
  sourceType: SourceType;
  sourceUrl: string | null;
  pageNumber: number | null;
  startSeconds: number | null;
  endSeconds: number | null;
}

/**
 * Backend-owned mapping between a citation number (`[1]`, `[2]`, ...)
 * and the real database chunk it came from.
 */
export interface CitationReference {
  citationNumber: number;
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  sourceType: SourceType;
  sourceUrl: string | null;
  pageNumber: number | null;
  startSeconds: number | null;
  endSeconds: number | null;
  similarity: number;
}
