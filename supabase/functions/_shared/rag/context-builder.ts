// Pure TypeScript helper — converts retrieved chunks into numbered context
// (`[1]`, `[2]`, ...) and keeps a backend-owned citation lookup array.

import type { CitationReference, RetrievedChunk } from "./types.ts";

export interface BuiltRagContext {
  contextText: string;
  citations: CitationReference[];
}

/**
 * Formats seconds as `MM:SS` or `HH:MM:SS` (e.g., `83` -> `"1:23"`).
 */
export function formatTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Builds the source label shown to Gemini for one chunk.
 * Only includes metadata that actually exists — never invents values.
 */
function buildSourceHeader(chunk: RetrievedChunk, number: number): string {
  const parts = [`Source: "${chunk.sourceTitle}"`, `Type: ${chunk.sourceType}`];

  if (chunk.sourceType === "pdf" && chunk.pageNumber !== null) {
    parts.push(`Page: ${chunk.pageNumber}`);
  }

  if (
    (chunk.sourceType === "vtt" || chunk.sourceType === "youtube") &&
    chunk.startSeconds !== null
  ) {
    const start = formatTimestamp(chunk.startSeconds);
    const range =
      chunk.endSeconds !== null && chunk.endSeconds > chunk.startSeconds
        ? `${start}–${formatTimestamp(chunk.endSeconds)}`
        : start;
    parts.push(`Timestamp: ${range}`);
  }

  if (chunk.sourceUrl) {
    parts.push(`URL: ${chunk.sourceUrl}`);
  }

  parts.push(`Chunk ID: ${chunk.chunkId}`);
  return `[${number}] ${parts.join(" | ")}`;
}

/**
 * Formats retrieved chunks into numbered reference blocks for Gemini
 * alongside the citation lookup list used to validate the final answer.
 */
export function buildRagContext(chunks: RetrievedChunk[]): BuiltRagContext {
  const citations: CitationReference[] = [];
  const blocks: string[] = [];

  chunks.forEach((chunk, index) => {
    const citationNumber = index + 1;

    citations.push({
      citationNumber,
      chunkId: chunk.chunkId,
      sourceId: chunk.sourceId,
      sourceTitle: chunk.sourceTitle,
      sourceType: chunk.sourceType,
      sourceUrl: chunk.sourceUrl,
      pageNumber: chunk.pageNumber,
      startSeconds: chunk.startSeconds,
      endSeconds: chunk.endSeconds,
      similarity: chunk.similarity,
    });

    blocks.push(
      `${buildSourceHeader(chunk, citationNumber)}\n${chunk.content.trim()}`
    );
  });

  return {
    contextText: blocks.join("\n\n---\n\n"),
    citations,
  };
}
