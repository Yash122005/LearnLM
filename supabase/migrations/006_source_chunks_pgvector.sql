-- 006_source_chunks_pgvector.sql
-- Enables pgvector and creates `public.source_chunks` for document chunks and
-- 768-dimension Gemini embeddings (`gemini-embedding-001` with outputDimensionality=768).
--
-- Note: Already applied in Supabase SQL Editor; tracked here for version control.
-- Only trusted backend workers (service-role key) may INSERT, UPDATE, or DELETE
-- rows in `public.source_chunks` — no client-side write policies are created.

-- 1. Enable pgvector inside Supabase's `extensions` schema.
CREATE EXTENSION IF NOT EXISTS vector
WITH SCHEMA extensions;

-- 2. Create `public.source_chunks` table.
CREATE TABLE public.source_chunks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    source_id uuid NOT NULL
        REFERENCES public.sources(id)
        ON DELETE CASCADE,

    notebook_id uuid NOT NULL
        REFERENCES public.notebooks(id)
        ON DELETE CASCADE,

    chunk_index integer NOT NULL,

    content text NOT NULL,

    embedding extensions.vector(768) NOT NULL,

    page_number integer,

    start_seconds numeric,

    end_seconds numeric,

    created_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (source_id, chunk_index)
);

-- 3. Indexes for fast filtering and cosine similarity search (HNSW).
CREATE INDEX source_chunks_source_id_idx
ON public.source_chunks(source_id);

CREATE INDEX source_chunks_notebook_id_idx
ON public.source_chunks(notebook_id);

CREATE INDEX source_chunks_embedding_idx
ON public.source_chunks
USING hnsw (embedding extensions.vector_cosine_ops);

-- 4. Enable Row Level Security.
ALTER TABLE public.source_chunks
ENABLE ROW LEVEL SECURITY;

-- 5. Allow authenticated users to read chunks only from notebooks they own.
--    INSERT / UPDATE / DELETE are intentionally denied for `authenticated`
--    so only trusted backend workers using the service role can write chunks.
CREATE POLICY "Users read their own source chunks"
ON public.source_chunks
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.notebooks n
        WHERE n.id = source_chunks.notebook_id
          AND n.user_id = (SELECT auth.uid())
    )
);
