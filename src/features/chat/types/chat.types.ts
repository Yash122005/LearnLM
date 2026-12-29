import type { SourceType } from "../../sources/types/source.types";

/**
 * Validated citation returned by the `chat` Supabase Edge Function.
 * Mirrors `supabase/functions/_shared/rag/types.ts`.
 */
export interface ChatCitation {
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

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: ChatCitation[];
}

export interface AskQuestionResponse {
  answer: string;
  citations: ChatCitation[];
}
