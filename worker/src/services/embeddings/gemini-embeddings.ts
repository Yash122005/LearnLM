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

/**
 * Checks whether a Gemini API error is likely transient (rate limit / 5xx).
 */
function isTransientError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return (
    message.includes("429") ||
    message.includes("rate limit") ||
    message.includes("quota") ||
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

      const canRetry = attempt < MAX_RETRIES && isTransientError(error);
      if (!canRetry) {
        throw new IngestionError(
          "Failed to generate embeddings for this source right now.",
          {
            retryable: isTransientError(error),
            cause: error,
          }
        );
      }

      const backoffMs = BASE_RETRY_DELAY_MS * 2 ** (attempt - 1);
      await sleep(backoffMs);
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
