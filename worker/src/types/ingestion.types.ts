export type SourceType = "pdf" | "text" | "vtt" | "youtube" | "web";
export type SourceStatus = "queued" | "processing" | "ready" | "failed";

/**
 * Authoritative source row fetched by the worker from `public.sources`.
 */
export interface SourceRecord {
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
 * One extracted PDF page with its 1-based page number.
 */
export interface PdfPageSegment {
  kind: "pdf";
  pageNumber: number;
  text: string;
}

/**
 * One plain-text document extracted from a TXT file.
 */
export interface TextSegment {
  kind: "text";
  text: string;
  title: string;
}

/**
 * One transcript cue/segment from a VTT file or YouTube video.
 */
export interface TranscriptSegment {
  kind: "transcript";
  text: string;
  startSeconds: number;
  endSeconds: number;
}

/**
 * Extracted webpage content returned by Tavily Extract API.
 */
export interface WebSegment {
  kind: "web";
  text: string;
  sourceUrl: string;
  title: string;
}

export type ExtractedContent =
  | { kind: "pdf"; pages: PdfPageSegment[]; title: string }
  | { kind: "text"; segment: TextSegment }
  | { kind: "transcript"; segments: TranscriptSegment[]; sourceUrl?: string; title: string }
  | { kind: "web"; segment: WebSegment };

/**
 * Normalized chunk returned by our LangChain chunker.
 * Preserves page numbers, timestamp ranges, URL, and title metadata.
 */
export interface NormalizedChunk {
  chunkIndex: number;
  content: string;
  pageNumber?: number;
  startSeconds?: number;
  endSeconds?: number;
  sourceUrl?: string;
  title?: string;
}

/**
 * Normalized chunk paired with its validated 768-dimension embedding vector.
 */
export interface EmbeddedChunk extends NormalizedChunk {
  embedding: number[];
}

/**
 * Safe error class whose `userMessage` can be saved to `sources.error_message`
 * without leaking stack traces, secrets, or internal provider payloads.
 */
export class IngestionError extends Error {
  readonly userMessage: string;
  readonly retryable: boolean;

  constructor(
    userMessage: string,
    options?: { retryable?: boolean; cause?: unknown; internalMessage?: string }
  ) {
    super(options?.internalMessage ?? userMessage, { cause: options?.cause });
    this.name = "IngestionError";
    this.userMessage = userMessage;
    this.retryable = options?.retryable ?? false;
  }
}
