import { NonRetriableError } from "inngest";
import { z } from "zod";
import { chunkExtractedContent } from "../../services/chunking/chunker.js";
import { generateEmbeddings } from "../../services/embeddings/gemini-embeddings.js";
import { extractPdfPages } from "../../services/extraction/pdf.extractor.js";
import { extractTextFile } from "../../services/extraction/text.extractor.js";
import { extractVttFile } from "../../services/extraction/vtt.extractor.js";
import { extractWebpage } from "../../services/extraction/web.extractor.js";
import { extractYouTubeTranscript } from "../../services/extraction/youtube.extractor.js";
import {
  downloadPrivateSourceFile,
  getSourceById,
  markSourceProcessing,
  replaceSourceChunks,
  updateSourceStatus,
  verifyNotebookExists,
} from "../../services/storage/chunks.repository.js";
import {
  IngestionError,
  type ExtractedContent,
  type SourceRecord,
} from "../../types/ingestion.types.js";
import { inngest } from "../client.js";

const sourceIdSchema = z.string().uuid();

/**
 * Converts our typed IngestionError into either a NonRetriableError (for permanent
 * user/content issues like encrypted PDFs or missing captions) or a regular Error
 * so Inngest retries transient failures.
 */
function toInngestError(error: unknown): Error {
  if (error instanceof IngestionError) {
    if (!error.retryable) {
      return new NonRetriableError(error.userMessage, { cause: error });
    }
    // Always pass `userMessage` (never `internalMessage`) across Inngest serialization.
    const safeError = new Error(error.userMessage, { cause: error });
    safeError.name = "IngestionError";
    return safeError;
  }
  if (error instanceof Error) {
    return error;
  }
  return new Error("Source processing failed unexpectedly.");
}

interface SerializedInngestError {
  name?: unknown;
  error?: unknown;
  message?: unknown;
}

/**
 * Safely extracts our curated user-facing message inside Inngest `onFailure`.
 * Inngest serializes errors over HTTP into `inngest/function.failed`, so
 * `instanceof IngestionError` / `instanceof NonRetriableError` is false here.
 */
function getSafeFailureMessage(
  error: unknown,
  eventError: SerializedInngestError | undefined
): string {
  const fallback =
    "Processing failed after multiple attempts. Please try again.";

  if (error instanceof IngestionError) {
    return error.userMessage.slice(0, 300);
  }

  const errorKind =
    typeof eventError?.error === "string"
      ? eventError.error
      : typeof eventError?.name === "string"
        ? eventError.name
        : "";
  const errorName =
    typeof eventError?.name === "string" ? eventError.name : "";

  const isKnownSafeType =
    error instanceof NonRetriableError ||
    errorKind === "NonRetriableError" ||
    errorKind === "IngestionError" ||
    errorName === "NonRetriableError" ||
    errorName === "IngestionError";

  if (!isKnownSafeType) {
    return fallback;
  }

  const rawMessage =
    error instanceof Error && error.message.trim()
      ? error.message
      : typeof eventError?.message === "string"
        ? eventError.message
        : "";

  const cleaned = rawMessage
    .replace(/^(NonRetriableError|IngestionError):\s*/i, "")
    .trim();

  const looksSafeText =
    cleaned.length > 0 &&
    !cleaned.includes("\n") &&
    !cleaned.includes("{") &&
    !/api[_-]?key|service[_-]?role|bearer\s|authorization|token|password/i.test(
      cleaned
    );

  return looksSafeText ? cleaned.slice(0, 300) : fallback;
}

/**
 * Chooses the right extractor based on the authoritative DB `source_type`.
 */
async function extractSourceContent(
  source: SourceRecord
): Promise<ExtractedContent> {
  if (source.source_type === "pdf") {
    if (!source.storage_path) {
      throw new IngestionError("PDF source is missing its storage path.");
    }
    const bytes = await downloadPrivateSourceFile(source.storage_path);
    const pages = await extractPdfPages(bytes);
    return { kind: "pdf", pages, title: source.title };
  }

  if (source.source_type === "text") {
    if (!source.storage_path) {
      throw new IngestionError("Text source is missing its storage path.");
    }
    const bytes = await downloadPrivateSourceFile(source.storage_path);
    const segment = extractTextFile(bytes, source.title);
    return { kind: "text", segment };
  }

  if (source.source_type === "vtt") {
    if (!source.storage_path) {
      throw new IngestionError("VTT source is missing its storage path.");
    }
    const bytes = await downloadPrivateSourceFile(source.storage_path);
    const segments = extractVttFile(bytes);
    return { kind: "transcript", segments, title: source.title };
  }

  if (source.source_type === "youtube") {
    if (!source.original_url) {
      throw new IngestionError("YouTube source is missing its URL.");
    }
    const segments = await extractYouTubeTranscript(source.original_url);
    return {
      kind: "transcript",
      segments,
      sourceUrl: source.original_url,
      title: source.title,
    };
  }

  if (source.source_type === "web") {
    if (!source.original_url) {
      throw new IngestionError("Webpage source is missing its URL.");
    }
    const segment = await extractWebpage(source.original_url, source.title);
    return { kind: "web", segment };
  }

  throw new IngestionError("Unsupported source type.");
}

/**
 * Durable Inngest workflow triggered by `learnlm/source.process`.
 *
 * Concurrency is limited to 1 per `sourceId` so duplicate events never race.
 * Retries are bounded to 2, and `onFailure` records a safe error message on
 * `public.sources` after retries are exhausted.
 */
export const processSource = inngest.createFunction(
  {
    id: "process-source",
    name: "Process Source (Extract, Chunk, Embed, Persist)",
    retries: 2,
    concurrency: [
      {
        key: "event.data.sourceId",
        limit: 1,
      },
    ],
    onFailure: async ({ event, error }) => {
      const sourceId = event.data.event?.data?.sourceId;
      if (!sourceIdSchema.safeParse(sourceId).success) {
        return;
      }

      // Only persist safe, user-facing messages (never stack traces or secrets).
      const safeMessage = getSafeFailureMessage(
        error,
        event.data.error as SerializedInngestError | undefined
      );

      try {
        await updateSourceStatus(sourceId, "failed", safeMessage);
      } catch (statusError) {
        console.error(
          `[process-source] Failed to mark source ${sourceId} as failed:`,
          statusError
        );
      }
    },
  },
  { event: "learnlm/source.process" },
  async ({ event, step }) => {
    // 1. Validate event payload shape.
    const parsedId = sourceIdSchema.safeParse(event.data.sourceId);
    if (!parsedId.success) {
      throw new NonRetriableError("Invalid source ID provided to worker.");
    }
    const sourceId = parsedId.data;

    // 2. Fetch authoritative source metadata and mark it as processing.
    const source = await step.run("load-and-claim-source", async () => {
      try {
        const record = await getSourceById(sourceId);
        await verifyNotebookExists(record.notebook_id);
        await markSourceProcessing(record.id);
        return record;
      } catch (error) {
        throw toInngestError(error);
      }
    });

    // 3. Extract text, split with LangChain (preserving metadata), embed with
    //    Gemini (768 dims), and idempotently persist chunks in Supabase.
    //    Kept in one durable step so large raw file bytes and float vectors do
    //    not bloat Inngest's step-state payload limit.
    const chunkCount = await step.run(
      "extract-chunk-embed-persist",
      async () => {
        try {
          const extracted = await extractSourceContent(source);
          const chunks = await chunkExtractedContent(extracted);

          if (chunks.length === 0) {
            throw new IngestionError(
              "No text chunks could be created from this source."
            );
          }

          const vectors = await generateEmbeddings(
            chunks.map((chunk) => chunk.content)
          );

          const embeddedChunks = chunks.map((chunk, index) => ({
            ...chunk,
            embedding: vectors[index],
          }));

          return await replaceSourceChunks(
            source.id,
            source.notebook_id,
            embeddedChunks
          );
        } catch (error) {
          throw toInngestError(error);
        }
      }
    );

    // 4. Mark source ready ONLY after every chunk and embedding is persisted.
    await step.run("mark-source-ready", async () => {
      try {
        await updateSourceStatus(source.id, "ready", null);
      } catch (error) {
        throw toInngestError(error);
      }
    });

    return {
      sourceId: source.id,
      notebookId: source.notebook_id,
      chunkCount,
      status: "ready" as const,
    };
  }
);
