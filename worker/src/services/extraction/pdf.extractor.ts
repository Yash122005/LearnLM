import { extractText, getDocumentProxy } from "unpdf"; 
import { IngestionError, type PdfPageSegment } from "../../types/ingestion.types.js";
import { validateFileBytes } from "./file-validation.js";

/**
 * Removes unnecessary ASCII control characters while keeping tabs and newlines.
 */
function stripControlChars(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code === 9 || code === 10 || (code >= 32 && code !== 127)) { // 9->Horizontal Tab, 10->Line Feed, 127 ->Delete. Why are we removing these? To avoid these ASCII control characters from being part of the text which may cause issues with the language model or search. For more details refer to https://www.rfc-editor.org/rfc/rfc20
      out += input[i];
    }
  }
  return out;
}

/**
 * Cleans extracted page text while preserving paragraph breaks and readability.
 */
function normalizePageText(raw: string): string {
  return stripControlChars(raw.replace(/\r\n?/g, "\n"))
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extracts text from a PDF file page by page using `unpdf` (PDF.js under the hood).
 * Preserves 1-based page numbers so every downstream chunk remembers its page.
 */
export async function extractPdfPages(bytes: Uint8Array): Promise<PdfPageSegment[]> {
  validateFileBytes(bytes, "pdf");

  let pagesText: string[];

  try {
    // Copy into a fresh Uint8Array because PDF.js may detach the buffer.
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const result = await extractText(pdf, { mergePages: false });
    pagesText = Array.isArray(result.text) ? result.text : [result.text];
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("password") || message.includes("encrypted")) {
      throw new IngestionError(
        "This PDF is password-protected or encrypted. Please upload an unlocked PDF.",
        { cause: error }
      );
    }

    throw new IngestionError(
      "Could not read text from this PDF. It may be corrupted or unsupported.",
      { cause: error }
    );
  }

  const pages: PdfPageSegment[] = [];
  for (let index = 0; index < pagesText.length; index += 1) {
    const normalized = normalizePageText(pagesText[index] ?? "");
    if (normalized.length > 0) {
      pages.push({
        kind: "pdf",
        pageNumber: index + 1,
        text: normalized,
      });
    }
  }

  if (pages.length === 0) {
    throw new IngestionError(
      "No readable text was found in this PDF (it may contain only scanned images)."
    );
  }

  return pages;
}
