import { GoogleGenAI } from "@google/genai";
import { getWorkerEnv } from "../../config/env.js";
import { IngestionError } from "../../types/ingestion.types.js";

// Official Gemini embedding model (must match supabase/functions/_shared/rag/semantic-search.ts).
export const GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";
export const EXPECTED_EMBEDDING_DIMENSIONS = 768;

// Keep batch sizes and concurrency bounded to stay well within API rate limits.
const BATCH_SIZE = 50;
const MAX_RETRIES = 3;
const BASE_RETRY_DELAY_MS = 1000;
const DEFAULT_RATE_LIMIT_DELAY_MS = 60_000;
const RATE_LIMIT_BUFFER_MS = 2_000;
const MAX_INLINE_RATE_LIMIT_WAIT_MS = 75_000;

let genAiClient: GoogleGenAI | null = null;

function getGenAiClient(): GoogleGenAI {
  if (genAiClient) {
    return genAiClient;
  }

  const env = getWorkerEnv();
  genAiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return genAiClient;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * L2-normalizes a vector when truncated from 3072 -> 768 dimensions, as
 * recommended for `gemini-embedding-001` cosine similarity accuracy.
 */
function normalizeVector(vector: number[]): number[] {
  let sumSquares = 0;
  for (const value of vector) {
    sumSquares += value * value;
  }
  const norm = Math.sqrt(sumSquares);
  if (norm === 0) {
    return vector;
  }
  return vector.map((value) => value / norm);
}

function isRateLimitError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return (
    message.includes("429") ||
    message.includes("resource_exhausted") ||
    message.includes("rate limit") ||
    message.includes("quota")
  );
}

/**
 * Extracts Gemini's suggested retry delay (e.g. `"retryDelay":"53s"` or
 * `"Please retry in 53.7s."`) so we wait out the per-minute free-tier window.
 */
function parseRetryDelayMs(error: unknown): number | null {
  if (!(error instanceof Error)) return null;

  const jsonMatch = error.message.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (jsonMatch) {
    return Math.ceil(Number(jsonMatch[1]) * 1000);
  }

  const textMatch = error.message.match(/retry in\s+(\d+(?:\.\d+)?)s/i);
  if (textMatch) {
    return Math.ceil(Number(textMatch[1]) * 1000);
  }

  return null;
}

/**
 * Checks whether a Gemini API error is likely transient (rate limit / 5xx).
 */
function isTransientError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return (
    isRateLimitError(error) ||
    message.includes("503") ||
    message.includes("500") ||
    message.includes("unavailable") ||
    message.includes("timeout") ||
    message.includes("econnreset")
  );
}

/**
 * Embeds a single bounded batch with exponential backoff on transient failures.
 */
async function embedBatch(batch: string[]): Promise<number[][]> {
  const ai = getGenAiClient();

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const response = await ai.models.embedContent({
        model: GEMINI_EMBEDDING_MODEL,
        contents: batch,
        config: {
          outputDimensionality: EXPECTED_EMBEDDING_DIMENSIONS,
          taskType: "RETRIEVAL_DOCUMENT",
        },
      });

      const embeddings = response.embeddings ?? [];
      if (embeddings.length !== batch.length) {
        throw new IngestionError(
          "Embedding service returned an unexpected number of vectors.",
          {
            retryable: true,
            internalMessage: `Expected ${batch.length} embeddings, got ${embeddings.length}`,
          }
        );
      }

      return embeddings.map((item) => {
        const values = item.values;
        if (
          !Array.isArray(values) ||
          values.length !== EXPECTED_EMBEDDING_DIMENSIONS ||
          values.some((v) => typeof v !== "number" || !Number.isFinite(v))
        ) {
          throw new IngestionError(
            "Embedding vector failed dimension or value validation.",
            {
              retryable: false,
              internalMessage: `Expected ${EXPECTED_EMBEDDING_DIMENSIONS} finite floats, got length ${values?.length}`,
            }
          );
        }
        return normalizeVector(values);
      });
    } catch (error) {
      if (error instanceof IngestionError && !error.retryable) {
        throw error;
      }

      const rateLimited = isRateLimitError(error);
      const canRetry = attempt < MAX_RETRIES && isTransientError(error);
      if (!canRetry) {
        throw new IngestionError(
          rateLimited
            ? "Embedding quota exceeded (Gemini Free Tier: 100 requests/min). Please retry in a minute."
            : "Failed to generate embeddings for this source right now.",
          {
            retryable: !rateLimited && isTransientError(error),
            cause: error,
          }
        );
      }

      if (rateLimited) {
        const parsedDelay = parseRetryDelayMs(error) ?? DEFAULT_RATE_LIMIT_DELAY_MS;
        if (parsedDelay > MAX_INLINE_RATE_LIMIT_WAIT_MS) {
          throw new IngestionError(
            "Embedding quota is temporarily exhausted. Please try again later.",
            { retryable: false, cause: error }
          );
        }
        await sleep(parsedDelay + RATE_LIMIT_BUFFER_MS);
      } else {
        const backoffMs = BASE_RETRY_DELAY_MS * 2 ** (attempt - 1);
        await sleep(backoffMs);
      }
    }
  }

  throw new IngestionError("Failed to generate embeddings after retries.", {
    retryable: true,
  });
}

/**
 * Generates validated, L2-normalized 768-dimension Gemini embeddings
 * for an array of document chunk texts in sequential bounded batches.
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) {
    return [];
  }

  const allVectors: number[][] = [];

  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    const batch = texts.slice(start, start + BATCH_SIZE);
    const batchVectors = await embedBatch(batch);
    allVectors.push(...batchVectors);
  }

  return allVectors;
}
