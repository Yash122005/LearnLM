import { IngestionError, type TextSegment } from "../../types/ingestion.types.js";
import { validateFileBytes } from "./file-validation.js";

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
 * Normalizes plain text by standardizing line endings, stripping unnecessary
 * control characters, and collapsing excessive blank lines.
 */
export function normalizePlainText(raw: string): string {
  return stripControlChars(raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"))
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Validates and extracts text from an uploaded UTF-8 `.txt` file.
 */
export function extractTextFile(bytes: Uint8Array, title: string): TextSegment {
  validateFileBytes(bytes, "text");

  const decoder = new TextDecoder("utf-8", { fatal: true });
  const normalized = normalizePlainText(decoder.decode(bytes));

  if (normalized.length === 0) {
    throw new IngestionError("The text file contains no readable content.");
  }

  return {
    kind: "text",
    text: normalized,
    title,
  };
}
