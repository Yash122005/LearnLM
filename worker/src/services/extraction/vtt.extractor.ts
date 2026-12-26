import { IngestionError, type TranscriptSegment } from "../../types/ingestion.types.js";
import { validateFileBytes } from "./file-validation.js";

/**
 * Converts a WebVTT timestamp ("00:01:23.450" or "01:23.450") into seconds.
 */
function parseVttTimestamp(value: string): number | null {
  const parts = value.trim().split(":");
  if (parts.length !== 2 && parts.length !== 3) {
    return null;
  }

  const secondsPart = Number(parts[parts.length - 1]);
  const minutesPart = Number(parts[parts.length - 2]);
  const hoursPart = parts.length === 3 ? Number(parts[0]) : 0;

  if (
    Number.isNaN(secondsPart) ||
    Number.isNaN(minutesPart) ||
    Number.isNaN(hoursPart)
  ) {
    return null;
  }

  return Number((hoursPart * 3600 + minutesPart * 60 + secondsPart).toFixed(3));
}

function stripControlChars(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code === 9 || code === 10 || (code >= 32 && code !== 127)) {
      out += input[i];
    }
  }
  return out;
}

/**
 * Strips inline VTT formatting tags like <v Speaker>, <i>, <00:00:01.000>.
 */
function cleanCueText(raw: string): string {
  return stripControlChars(raw.replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses a WebVTT transcript string into structured segments while
 * keeping each cue's start and end timestamps intact.
 */
export function parseVttContent(rawVtt: string): TranscriptSegment[] {
  const normalized = rawVtt.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const blocks = normalized.split(/\n{2,}/);
  const segments: TranscriptSegment[] = [];

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length === 0) continue;

    // Skip WEBVTT header and non-cue metadata blocks.
    const firstLine = lines[0];
    if (
      firstLine.startsWith("WEBVTT") ||
      firstLine.startsWith("NOTE") ||
      firstLine.startsWith("STYLE") ||
      firstLine.startsWith("REGION")
    ) {
      continue;
    }

    // Cue timing line can be line 0 or line 1 (when a cue identifier precedes it).
    const timingIndex = lines.findIndex((line) => line.includes("-->"));
    if (timingIndex === -1) continue;

    const timingLine = lines[timingIndex];
    const [rawStart, rawRest] = timingLine.split("-->");
    if (!rawStart || !rawRest) continue;

    // Ignore optional cue positioning settings after the end timestamp.
    const rawEnd = rawRest.trim().split(/\s+/)[0];
    const startSeconds = parseVttTimestamp(rawStart);
    const endSeconds = parseVttTimestamp(rawEnd);

    if (startSeconds === null || endSeconds === null || endSeconds < startSeconds) {
      continue;
    }

    const cueText = cleanCueText(lines.slice(timingIndex + 1).join(" "));
    if (cueText.length === 0) continue;

    segments.push({
      kind: "transcript",
      text: cueText,
      startSeconds,
      endSeconds,
    });
  }

  return segments;
}

/**
 * Validates and extracts timestamped transcript cues from an uploaded `.vtt` file.
 */
export function extractVttFile(bytes: Uint8Array): TranscriptSegment[] {
  validateFileBytes(bytes, "vtt");

  const decoder = new TextDecoder("utf-8", { fatal: true });
  const segments = parseVttContent(decoder.decode(bytes));

  if (segments.length === 0) {
    throw new IngestionError(
      "No readable transcript cues were found in this VTT file."
    );
  }

  return segments;
}
