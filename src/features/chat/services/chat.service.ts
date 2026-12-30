import { supabase } from "../../../lib/supabase/client";
import { extractEdgeFunctionError } from "../../../utils/edgeFunctionError";
import type {
  AskQuestionResponse,
  ChatCitation,
  ChatMode,
} from "../types/chat.types";

const MAX_QUESTION_LENGTH = 2000;

/**
 * Formats seconds as `MM:SS` or `HH:MM:SS` (e.g., `83` -> `"1:23"`).
 */
function formatCitationTimestamp(totalSeconds: number): string {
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
 * Builds the readable label for a citation badge using ONLY real metadata:
 * - PDF: title + page number (when present)
 * - TXT: title
 * - VTT / YouTube: title + timestamp range (when present)
 * - Web: title (link rendered separately when URL is safe)
 */
export function formatCitationDetail(citation: ChatCitation): string {
  if (citation.sourceType === "pdf" && citation.pageNumber !== null) {
    return `p. ${citation.pageNumber}`;
  }

  if (
    (citation.sourceType === "vtt" || citation.sourceType === "youtube") &&
    citation.startSeconds !== null
  ) {
    const start = formatCitationTimestamp(citation.startSeconds);
    if (
      citation.endSeconds !== null &&
      citation.endSeconds > citation.startSeconds
    ) {
      return `${start}–${formatCitationTimestamp(citation.endSeconds)}`;
    }
    return start;
  }

  return "";
}

/**
 * Only allows http/https external links to prevent unsafe `javascript:` URLs.
 */
export function getSafeExternalUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

/**
 * Calls the authenticated `chat` Supabase Edge Function.
 * Never calls Gemini directly from the browser.
 */
export async function askNotebookQuestion(
  notebookId: string,
  question: string,
  mode: ChatMode = "notebook"
): Promise<AskQuestionResponse> {
  const trimmed = question.trim();

  if (!trimmed) {
    throw new Error("Please enter a question.");
  }

  if (trimmed.length > MAX_QUESTION_LENGTH) {
    throw new Error(
      `Question is too long. Please keep it under ${MAX_QUESTION_LENGTH} characters.`
    );
  }

  const { data, error } = await supabase.functions.invoke<AskQuestionResponse>(
    "chat",
    {
      body: {
        notebookId,
        question: trimmed,
        mode,
      },
    }
  );

  if (error) {
    const message = await extractEdgeFunctionError(
      error,
      "Unable to get an answer right now. Make sure the chat Edge Function is deployed and try again."
    );
    throw new Error(message);
  }

  if (!data || typeof data.answer !== "string") {
    throw new Error("Received an unexpected response from the chat service.");
  }

  // Never silently label an old notebook-only backend response as Web Search or Combined.
  if (mode !== "notebook" && data.mode !== mode) {
    throw new Error(
      "The deployed chat Edge Function does not support Web Search yet. Set TAVILY_API_KEY and redeploy `chat` to enable it."
    );
  }

  return {
    answer: data.answer,
    citations: Array.isArray(data.citations) ? data.citations : [],
    webCitations: Array.isArray(data.webCitations) ? data.webCitations : [],
    mode: data.mode ?? "notebook",
  };
}
