/**
 * Represents a row in the `public.notebooks` table.
 * Matches the columns defined in `supabase/migrations/001_initial_schema.sql`.
 */
export interface Notebook {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Payload accepted when creating a new notebook.
 * Note: `user_id` is intentionally excluded — ownership is derived from the
 * authenticated Supabase session and enforced by PostgreSQL RLS policies.
 */
export interface CreateNotebookPayload {
  title: string;
  description?: string | null;
}

/**
 * Payload accepted when updating an existing notebook's editable fields.
 */
export interface UpdateNotebookPayload {
  title: string;
  description?: string | null;
}
