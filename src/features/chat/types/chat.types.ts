import type { SourceType } from "../../sources/types/source.types";

export type ChatMode = "notebook" | "web" | "combined";

/**
 * Validated notebook citation returned by the `chat` Supabase Edge Function.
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

/**
 * Validated temporary web citation returned from Tavily Search API.
 */
export interface WebCitation {
  citationNumber: number;
  title: string;
  url: string;
  snippet: string;
  publishedDate: string | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: ChatMode;
  citations?: ChatCitation[];
  webCitations?: WebCitation[];
}

export interface AskQuestionResponse {
  answer: string;
  citations: ChatCitation[];
  webCitations?: WebCitation[];
  mode?: ChatMode;
}
