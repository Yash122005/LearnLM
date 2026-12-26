import { z } from "zod";
import type { FileSourceType, UrlSourceType } from "../types/source.types";

// Private Supabase Storage bucket name for uploaded learning files.
export const SOURCES_BUCKET = "learnlm-sources";

// Initial upload size limit: 10 MB (in bytes).
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_FILE_SIZE_LABEL = "10 MB";

// Title length rules.
export const SOURCE_TITLE_MIN = 1;
export const SOURCE_TITLE_MAX = 120;

// Allowed file extensions, expected browser MIME types, and DB source types.
// Note: These are client-side checks only. Real file-content validation
// will run on the backend during Day 4.
interface AllowedFileRule {
  sourceType: FileSourceType;
  allowedMimeTypes: string[];
}

export const ALLOWED_FILE_RULES: Record<string, AllowedFileRule> = {
  pdf: {
    sourceType: "pdf",
    allowedMimeTypes: ["application/pdf"],
  },
  txt: {
    sourceType: "text",
    allowedMimeTypes: ["text/plain"],
  },
  vtt: {
    sourceType: "vtt",
    // Some browsers report .vtt files as text/plain or empty string.
    allowedMimeTypes: ["text/vtt", "text/plain", ""],
  },
};

export const ACCEPTED_FILE_INPUT =
  ".pdf,.txt,.vtt,application/pdf,text/plain,text/vtt";

// Allowed YouTube hostnames (checked in lowercase).
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
]);

/**
 * Validates that a string is a properly formatted http or https URL.
 */
function parseHttpUrl(value: string): URL | null {
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Checks whether a URL belongs to a supported YouTube domain
 * and includes a path (not just the homepage).
 */
export function isValidYouTubeUrl(value: string): boolean {
  const parsed = parseHttpUrl(value);
  if (!parsed) return false;

  const host = parsed.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) return false;

  // Reject bare homepage URLs like https://youtube.com/
  return parsed.pathname.length > 1 || parsed.searchParams.has("v");
}

// Reusable title schema.
export const sourceTitleSchema = z
  .string()
  .trim()
  .min(SOURCE_TITLE_MIN, "Title is required.")
  .max(
    SOURCE_TITLE_MAX,
    `Title must be ${SOURCE_TITLE_MAX} characters or fewer.`
  );

// Validates a generic webpage URL (http or https only).
export const webUrlSchema = z
  .string()
  .trim()
  .min(1, "Please enter a URL.")
  .refine((val) => parseHttpUrl(val) !== null, {
    message: "Please enter a valid http or https URL.",
  });

// Validates a YouTube video or link URL.
export const youtubeUrlSchema = z
  .string()
  .trim()
  .min(1, "Please enter a YouTube URL.")
  .refine(isValidYouTubeUrl, {
    message:
      "Please enter a valid YouTube link (e.g., https://www.youtube.com/watch?v=... or https://youtu.be/...).",
  });

/**
 * Returns the form validation schema for adding a YouTube or webpage source.
 */
export function createUrlSourceSchema(sourceType: UrlSourceType) {
  return z.object({
    title: sourceTitleSchema,
    url: sourceType === "youtube" ? youtubeUrlSchema : webUrlSchema,
  });
}

export type UrlSourceFormValues = {
  title: string;
  url: string;
};

/**
 * Checks a selected file's extension, MIME type, and size.
 * Returns the matching DB `source_type` and normalized extension on success,
 * or a clear error message if invalid.
 */
export function validateSourceFile(file: File):
  | { ok: true; sourceType: FileSourceType; extension: string }
  | { ok: false; message: string } {
  if (file.size === 0) {
    return { ok: false, message: "The selected file is empty." };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      message: `File is too large. Maximum allowed size is ${MAX_FILE_SIZE_LABEL}.`,
    };
  }

  // Extract the lowercase file extension (e.g., "notes.PDF" -> "pdf").
  const lastDot = file.name.lastIndexOf(".");
  if (lastDot === -1 || lastDot === file.name.length - 1) {
    return {
      ok: false,
      message: "Unsupported file. Please choose a PDF, TXT, or VTT file.",
    };
  }

  const extension = file.name.slice(lastDot + 1).toLowerCase();
  const rule = ALLOWED_FILE_RULES[extension];

  if (!rule) {
    return {
      ok: false,
      message: "Unsupported file type. Only PDF, TXT, and VTT files are allowed.",
    };
  }

  const mimeType = file.type.toLowerCase();
  if (!rule.allowedMimeTypes.includes(mimeType)) {
    return {
      ok: false,
      message: `The file type does not match .${extension}. Please upload a valid ${extension.toUpperCase()} file.`,
    };
  }

  return {
    ok: true,
    sourceType: rule.sourceType,
    extension,
  };
}
