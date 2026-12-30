// Live Web Search service using the Tavily Search API (`POST /search`).
//
// Deliberately kept separate from `worker/src/services/extraction/web.extractor.ts`,
// which uses the Tavily Extract API for permanent Inngest-based source ingestion.
// Results returned here are temporary, in-memory only, and never written to the DB
// or embedded into pgvector.

export interface WebSearchResult {
  title: string;
  url: string;
  content: string;
  publishedDate: string | null;
  score: number;
}

interface TavilyRawResult {
  title?: unknown;
  url?: unknown;
  content?: unknown;
  published_date?: unknown;
  score?: unknown;
}

interface TavilySearchResponse {
  results?: unknown;
}

export class WebSearchError extends Error {
  readonly status: number;

  constructor(message: string, status = 502, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "WebSearchError";
    this.status = status;
  }
}

const TAVILY_SEARCH_URL = "https://api.tavily.com/search";
const DEFAULT_MAX_RESULTS = 5;
const MAX_ALLOWED_RESULTS = 5;
const MAX_SNIPPET_LENGTH = 1000;
const REQUEST_TIMEOUT_MS = 12_000;

function toSafeHttpUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeSnippet(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= MAX_SNIPPET_LENGTH) return collapsed;
  return `${collapsed.slice(0, MAX_SNIPPET_LENGTH).trimEnd()}...`;
}

/**
 * Searches the live web via Tavily Search API and returns bounded, validated results.
 */
export async function searchWebWithTavily(params: {
  query: string;
  apiKey: string;
  maxResults?: number;
}): Promise<WebSearchResult[]> {
  const query = params.query.trim();
  if (!query) {
    throw new WebSearchError("Please enter a search query.", 400);
  }

  if (!params.apiKey.trim()) {
    throw new WebSearchError("Web search service is not configured yet.", 503);
  }

  const maxResults = Math.min(
    Math.max(Math.trunc(params.maxResults ?? DEFAULT_MAX_RESULTS), 1),
    MAX_ALLOWED_RESULTS
  );

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(TAVILY_SEARCH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        query,
        search_depth: "basic",
        max_results: maxResults,
        include_answer: false,
        include_raw_content: false,
      }),
      signal: controller.signal,
    });
  } catch (error) {
    const isTimeout =
      error instanceof DOMException && error.name === "AbortError";
    throw new WebSearchError(
      isTimeout
        ? "Web search timed out. Please try again."
        : "Unable to reach the web search service right now.",
      isTimeout ? 504 : 502,
      { cause: error }
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new WebSearchError(
      "Web search failed right now. Please try again.",
      response.status === 429 ? 429 : 502
    );
  }

  let payload: TavilySearchResponse;
  try {
    payload = (await response.json()) as TavilySearchResponse;
  } catch (error) {
    throw new WebSearchError("Web search returned an invalid response.", 502, {
      cause: error,
    });
  }

  if (!Array.isArray(payload.results)) {
    throw new WebSearchError("Web search returned an unexpected format.", 502);
  }

  const cleaned: WebSearchResult[] = [];
  const seenUrls = new Set<string>();

  for (const item of payload.results) {
    if (typeof item !== "object" || item === null) continue;
    const raw = item as TavilyRawResult;

    const rawUrl = typeof raw.url === "string" ? raw.url.trim() : "";
    const safeUrl = toSafeHttpUrl(rawUrl);
    if (!safeUrl || seenUrls.has(safeUrl)) continue;

    const rawContent = typeof raw.content === "string" ? raw.content : "";
    const content = normalizeSnippet(rawContent);
    if (!content) continue;

    const title =
      typeof raw.title === "string" && raw.title.trim().length > 0
        ? raw.title.trim()
        : new URL(safeUrl).hostname;

    const publishedDate =
      typeof raw.published_date === "string" && raw.published_date.trim()
        ? raw.published_date.trim()
        : null;

    const score =
      typeof raw.score === "number" && Number.isFinite(raw.score)
        ? raw.score
        : 0;

    seenUrls.add(safeUrl);
    cleaned.push({
      title,
      url: safeUrl,
      content,
      publishedDate,
      score,
    });

    if (cleaned.length >= maxResults) break;
  }

  return cleaned;
}
