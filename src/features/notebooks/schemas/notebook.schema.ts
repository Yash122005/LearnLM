import { z } from "zod";

export const NOTEBOOK_TITLE_MIN = 1;
export const NOTEBOOK_TITLE_MAX = 120;
export const NOTEBOOK_DESCRIPTION_MAX = 500;

/**
 * Validation schema for creating and editing a notebook.
 * Uses Zod v4 APIs and matches the database constraints in `public.notebooks`:
 * - title: trimmed length between 1 and 120 characters
 * - description: optional, trimmed length up to 500 characters
 */
export const notebookSchema = z.object({
  title: z
    .string()
    .trim()
    .min(NOTEBOOK_TITLE_MIN, "Title is required.")
    .max(
      NOTEBOOK_TITLE_MAX,
      `Title must be ${NOTEBOOK_TITLE_MAX} characters or fewer.`
    ),
  description: z
    .string()
    .trim()
    .max(
      NOTEBOOK_DESCRIPTION_MAX,
      `Description must be ${NOTEBOOK_DESCRIPTION_MAX} characters or fewer.`
    )
    .optional()
    .or(z.literal("")),
});

/**
 * Validates route param IDs before querying Postgres so malformed URLs
 * show a clean "not found" error instead of triggering a DB cast error.
 */
export const notebookIdSchema = z.uuid("Invalid notebook ID.");

export type NotebookFormValues = z.infer<typeof notebookSchema>;
