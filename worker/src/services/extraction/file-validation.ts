import { IngestionError, type SourceType } from "../../types/ingestion.types.js";

// Keep backend file limit aligned with the Storage bucket (10 MB).
export const MAX_SOURCE_FILE_BYTES = 10 * 1024 * 1024;

/**
 * Validates downloaded file bytes on the backend instead of trusting
 * browser-supplied file extensions or MIME types.
 */
export function validateFileBytes(bytes: Uint8Array, sourceType: SourceType): void {
  if (bytes.byteLength === 0) {
    throw new IngestionError("The uploaded file is empty.");
  }

  if (bytes.byteLength > MAX_SOURCE_FILE_BYTES) {
    throw new IngestionError("The uploaded file exceeds the 10 MB limit.");
  }

  if (sourceType === "pdf") {
    // Valid PDF files begin with the ASCII signature "%PDF-" (allowing minor leading whitespace).
    const headerSlice = Buffer.from(bytes.subarray(0, 1024)).toString("latin1");
    if (!headerSlice.includes("%PDF-")) {
      throw new IngestionError(
        "The uploaded file does not appear to be a valid PDF document."
      );
    }
    return;
  }

  if (sourceType === "text" || sourceType === "vtt") {
    // Reject obvious binary files containing null bytes.
    const sampleLength = Math.min(bytes.byteLength, 8192);
    for (let i = 0; i < sampleLength; i += 1) {
      if (bytes[i] === 0) {
        throw new IngestionError(
          "The uploaded file appears to be binary rather than plain text."
        );
      }
    }

    // Verify the bytes decode cleanly as UTF-8.
    let decoded: string;
    try {
      const decoder = new TextDecoder("utf-8", { fatal: true });
      decoded = decoder.decode(bytes);
    } catch (error) {
      throw new IngestionError("The text file must be valid UTF-8.", {
        cause: error,
      });
    }

    if (sourceType === "vtt") {
      // Strip optional UTF-8 BOM and check for the mandatory WEBVTT header.
      const withoutBom = decoded.replace(/^\uFEFF/, "").trimStart();
      if (!withoutBom.startsWith("WEBVTT")) {
        throw new IngestionError(
          "The uploaded file does not appear to be a valid WebVTT (.vtt) transcript."
        );
      }
    }
  }
}
