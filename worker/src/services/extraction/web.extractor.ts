import { getWorkerEnv } from "../../config/env.js";
import { IngestionError, type WebSegment } from "../../types/ingestion.types.js";
import { validateExternalUrl } from "../../utils/url-security.js";
import { normalizePlainText } from "./text.extractor.js";

interface TavilyExtractResult {
  url?: string;
  raw_content?: string;
  title?: string;
}

interface TavilyExtractResponse {
  results?: TavilyExtractResult[];
  failed_results?: Array<{ url?: string; error?: string }>;
}

/**
 * Extracts readable webpage content using the Tavily Extract API.
 * Runs SSRF checks on the input URL and any returned final URL before saving.
 * Webpage text is treated strictly as untrusted data.
 */
export async function extractWebpage(
  rawUrl: string,
  fallbackTitle: string
): Promise<WebSegment> {
  // 1. SSRF validation: scheme, credentials, localhost, and DNS private-IP blocking.
  const validatedUrl = await validateExternalUrl(rawUrl);

  const env = getWorkerEnv();
  if (!env.TAVILY_API_KEY) {
    throw new IngestionError(
      "Webpage extraction is not configured on the worker (missing TAVILY_API_KEY)."
    );
  }

  // 2. Call Tavily Extract API with an explicit timeout.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  let response: Response;
  try {
    response = await fetch("https://api.tavily.com/extract", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.TAVILY_API_KEY}`,
      },
      body: JSON.stringify({
        urls: [validatedUrl.toString()],
        extract_depth: "basic",
      }),
      signal: controller.signal,
    });
  } catch (error) {
    throw new IngestionError(
      "Failed to reach the webpage extraction service.",
      { retryable: true, cause: error }
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const retryable = response.status === 429 || response.status >= 500;
    throw new IngestionError(
      "Could not extract readable content from this webpage.",
      {
        retryable,
        internalMessage: `Tavily extract failed with status ${response.status}`,
      }
    );
  }

  const payload = (await response.json()) as TavilyExtractResponse;
  const firstResult = payload.results?.[0];

  if (!firstResult?.raw_content) {
    throw new IngestionError(
      "No readable text could be extracted from this webpage."
    );
  }

  // 3. Re-validate the returned URL in case Tavily followed a redirect.
  let safeFinalUrl = validatedUrl.toString();
  if (firstResult.url && firstResult.url !== safeFinalUrl) {
    const checkedFinal = await validateExternalUrl(firstResult.url);
    safeFinalUrl = checkedFinal.toString();
  }

  const normalized = normalizePlainText(firstResult.raw_content);
  if (!normalized) {
    throw new IngestionError("The extracted webpage content was empty.");
  }

  return {
    kind: "web",
    text: normalized,
    sourceUrl: safeFinalUrl,
    title: firstResult.title?.trim() || fallbackTitle,
  };
}
