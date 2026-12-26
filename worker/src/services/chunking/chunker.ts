import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type {
  ExtractedContent,
  NormalizedChunk,
  TranscriptSegment,
} from "../../types/ingestion.types.js";

// Initial experimental values measured in CHARACTERS (not tokens).
export const DEFAULT_CHUNK_SIZE = 1000;
export const DEFAULT_CHUNK_OVERLAP = 150;

// Prioritizes natural breaks: paragraphs -> lines -> spaces -> characters.
const DEFAULT_SEPARATORS = ["\n\n", "\n", " ", ""];

export interface ChunkerOptions {
  chunkSize?: number;
  chunkOverlap?: number;
}

interface SegmentSpan {
  startChar: number;
  endChar: number;
  startSeconds: number;
  endSeconds: number;
}

/**
 * Builds the configured LangChain `RecursiveCharacterTextSplitter`.
 */
function createSplitter(options?: ChunkerOptions): RecursiveCharacterTextSplitter {
  return new RecursiveCharacterTextSplitter({
    chunkSize: options?.chunkSize ?? DEFAULT_CHUNK_SIZE,
    chunkOverlap: options?.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP,
    separators: DEFAULT_SEPARATORS,
  });
}

/**
 * Splits a timestamped transcript (VTT or YouTube) with LangChain while
 * calculating the TRUE `[startSeconds, endSeconds]` range for every chunk,
 * even when a chunk spans multiple transcript segments.
 */
async function chunkTranscript(
  //type
  segments: TranscriptSegment[],
  splitter: RecursiveCharacterTextSplitter,
  chunkOverlap: number,
  meta: { sourceUrl?: string; title?: string }
): Promise<NormalizedChunk[]> {
  // 1. Join segment text with spaces while recording each segment's char span.
  const spans: SegmentSpan[] = [];
  let fullText = "";

  for (const segment of segments) {
    const cleaned = segment.text.trim();
    if (!cleaned) continue;

    if (fullText.length > 0) {
      fullText += " ";
    }
    const startChar = fullText.length;
    fullText += cleaned;
    const endChar = fullText.length;

    spans.push({
      startChar,
      endChar,
      startSeconds: segment.startSeconds,
      endSeconds: segment.endSeconds,
    });
  }

  if (!fullText.trim() || spans.length === 0) {
    return [];
  }

  // 2. Wrap the transcript as a LangChain Document and split deterministically.
  const doc = new Document({
    pageContent: fullText,
    metadata: {
      ...(meta.sourceUrl ? { sourceUrl: meta.sourceUrl } : {}),
      ...(meta.title ? { title: meta.title } : {}),
    },
  });

  const splitDocs = await splitter.splitDocuments([doc]);

  // 3. Map each resulting chunk back to its overlapping segment timestamp range.
  const chunks: NormalizedChunk[] = [];
  let searchCursor = 0;

  for (const splitDoc of splitDocs) {
    const content = splitDoc.pageContent.trim();
    if (!content) continue;

    // Look near the previous chunk end (accounting for overlap) for deterministic matching.
    const lookupFrom = Math.max(0, searchCursor - chunkOverlap - 20);
    let chunkStart = fullText.indexOf(content, lookupFrom);
    if (chunkStart === -1) {
      chunkStart = fullText.indexOf(content);
    }

    let startSeconds: number | undefined;
    let endSeconds: number | undefined;

    if (chunkStart !== -1) {
      const chunkEnd = chunkStart + content.length;
      searchCursor = chunkEnd;

      const overlapping = spans.filter(
        (span) => span.endChar > chunkStart && span.startChar < chunkEnd
      );

      if (overlapping.length > 0) {
        startSeconds = overlapping[0].startSeconds;
        endSeconds = overlapping[overlapping.length - 1].endSeconds;
      }
    }

    chunks.push({
      chunkIndex: chunks.length,
      content,
      ...(startSeconds !== undefined ? { startSeconds } : {}),
      ...(endSeconds !== undefined ? { endSeconds } : {}),
      ...(meta.sourceUrl ? { sourceUrl: meta.sourceUrl } : {}),
      ...(meta.title ? { title: meta.title } : {}),
    });
  }

  return chunks;
}

/**
 * Splits any extracted LearnLM source using LangChain's
 * `RecursiveCharacterTextSplitter` while preserving all relevant metadata:
 * - PDF: `pageNumber` and `title`
 * - VTT / YouTube: accurate `startSeconds`..`endSeconds` range (+ `sourceUrl`, `title`)
 * - Web: `sourceUrl` and `title`
 * - TXT: `title`
 *
 * Guarantees non-empty chunks, stable ordering, unique sequential `chunkIndex`,
 * and deterministic output for identical input and options.
 */
export async function chunkExtractedContent(
  extracted: ExtractedContent,
  options?: ChunkerOptions
): Promise<NormalizedChunk[]> {
  const chunkOverlap = options?.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP;
  const splitter = createSplitter(options);

  if (extracted.kind === "transcript") {
    return chunkTranscript(extracted.segments, splitter, chunkOverlap, {
      sourceUrl: extracted.sourceUrl,
      title: extracted.title,
    });
  }

  // Convert PDF pages, TXT, or webpage content into LangChain Documents.
  let documents: Document[];

  if (extracted.kind === "pdf") {
    documents = extracted.pages.map(
      (page) =>
        new Document({
          pageContent: page.text,
          metadata: {
            pageNumber: page.pageNumber,
            title: extracted.title,
          },
        })
    );
  } else if (extracted.kind === "web") {
    documents = [
      new Document({
        pageContent: extracted.segment.text,
        metadata: {
          sourceUrl: extracted.segment.sourceUrl,
          title: extracted.segment.title,
        },
      }),
    ];
  } else {
    documents = [
      new Document({
        pageContent: extracted.segment.text,
        metadata: {
          title: extracted.segment.title,
        },
      }),
    ];
  }

  const splitDocs = await splitter.splitDocuments(documents);
  const chunks: NormalizedChunk[] = [];

  for (const doc of splitDocs) {
    const content = doc.pageContent.trim();
    if (!content) continue;

    const meta = doc.metadata as {
      pageNumber?: number;
      sourceUrl?: string;
      title?: string;
    };

    chunks.push({
      chunkIndex: chunks.length,
      content,
      ...(typeof meta.pageNumber === "number"
        ? { pageNumber: meta.pageNumber }
        : {}),
      ...(typeof meta.sourceUrl === "string"
        ? { sourceUrl: meta.sourceUrl }
        : {}),
      ...(typeof meta.title === "string" ? { title: meta.title } : {}),
    });
  }

  return chunks;
}
