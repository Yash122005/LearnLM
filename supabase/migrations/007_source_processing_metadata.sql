-- 007_source_processing_metadata.sql
-- Adds optional backend-controlled metadata columns for idempotent replacement
-- and safer concurrent processing of `public.sources`.
--
-- IMPORTANT: Run this manually in the Supabase SQL Editor before running the
-- Day 4 worker if you want atomic chunk replacement via RPC and extra metadata.
-- It was NOT executed automatically against your remote database.

-- 1. Optional processing metadata columns on `public.source_chunks`
--    for webpage/source traceability without breaking existing queries.
ALTER TABLE public.source_chunks
    ADD COLUMN IF NOT EXISTS source_url text,
    ADD COLUMN IF NOT EXISTS title text;

-- 2. Explicit defense-in-depth: revoke client write privileges on source_chunks
--    so even future policy mistakes cannot allow direct browser writes.
REVOKE INSERT, UPDATE, DELETE ON public.source_chunks FROM anon, authenticated;

-- 3. Atomic RPC for replacing all chunks of a source in a single transaction.
--    Prevents old chunks from mixing with new chunks during Inngest retries.
--    Restricted strictly to `service_role` (never callable from browsers).
CREATE OR REPLACE FUNCTION public.replace_source_chunks(
    p_source_id uuid,
    p_notebook_id uuid,
    p_chunks jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    inserted_count integer := 0;
BEGIN
    -- Remove any previous chunks from earlier runs/retries inside the same transaction.
    DELETE FROM public.source_chunks
    WHERE source_id = p_source_id;

    -- Insert all new chunks with validated 768-dim vectors.
    INSERT INTO public.source_chunks (
        source_id,
        notebook_id,
        chunk_index,
        content,
        embedding,
        page_number,
        start_seconds,
        end_seconds,
        source_url,
        title
    )
    SELECT
        p_source_id,
        p_notebook_id,
        (item->>'chunk_index')::integer,
        item->>'content',
        (item->>'embedding')::extensions.vector(768),
        NULLIF(item->>'page_number', '')::integer,
        NULLIF(item->>'start_seconds', '')::numeric,
        NULLIF(item->>'end_seconds', '')::numeric,
        NULLIF(item->>'source_url', ''),
        NULLIF(item->>'title', '')
    FROM jsonb_array_elements(p_chunks) AS item;

    GET DIAGNOSTICS inserted_count = ROW_COUNT;
    RETURN inserted_count;
END;
$$;

-- Lock down the RPC so only the trusted backend `service_role` can execute it.
REVOKE ALL ON FUNCTION public.replace_source_chunks(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_source_chunks(uuid, uuid, jsonb) TO service_role;
