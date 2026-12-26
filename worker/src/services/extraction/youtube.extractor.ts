import { YoutubeTranscript } from "youtube-transcript";
import { IngestionError, type TranscriptSegment } from "../../types/ingestion.types.js";
import { extractYouTubeVideoId } from "../../utils/url-security.js";

/**
 * Decodes common HTML entities returned by YouTube captions.
 */
function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Fetches an available YouTube transcript and preserves segment timestamps.
 * Fails gracefully with a clear message when captions are disabled or missing.
 */
export async function extractYouTubeTranscript(
  rawUrl: string
): Promise<TranscriptSegment[]> {
  const videoId = extractYouTubeVideoId(rawUrl);

  let rawItems: Array<{ text: string; offset: number; duration: number }>;
  try {
    rawItems = await YoutubeTranscript.fetchTranscript(videoId);
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : "";
    if (
      msg.includes("disabled") ||
      msg.includes("not available") ||
      msg.includes("no transcripts") ||
      msg.includes("impossible to retrieve")
    ) {
      throw new IngestionError(
        "Transcripts are disabled or unavailable for this YouTube video.",
        { retryable: false, cause: error }
      );
    }

    throw new IngestionError(
      "Unable to retrieve the transcript for this YouTube video right now.",
      { retryable: true, cause: error }
    );
  }

  const segments: TranscriptSegment[] = [];
  for (const item of rawItems) {
    const text = decodeHtmlEntities(item.text ?? "");
    if (!text) continue;

    // `youtube-transcript` returns offset and duration in milliseconds or seconds
    // depending on version; normalize defensively if values look like milliseconds.
    const startRaw = Number(item.offset ?? 0);
    const durationRaw = Math.max(0, Number(item.duration ?? 0));
    const isLikelyMs = startRaw > 10_000 || durationRaw > 1_000;
    const divisor = isLikelyMs ? 1000 : 1;

    const startSeconds = Number((startRaw / divisor).toFixed(3));
    const endSeconds = Number(((startRaw + durationRaw) / divisor).toFixed(3));

    segments.push({
      kind: "transcript",
      text,
      startSeconds,
      endSeconds: Math.max(startSeconds, endSeconds),
    });
  }

  if (segments.length === 0) {
    throw new IngestionError(
      "No transcript content was found for this YouTube video."
    );
  }

  return segments;
}
