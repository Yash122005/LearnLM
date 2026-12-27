-- 008_match_source_chunks.sql
-- Stage 1 of Day 5 (RAG Chatbot): semantic vector search RPC using pgvector.

-- returns -> similar chunks of the given notebook_id
-- why -> for the chatbot to retreive relevant information to answer user queries
-- NOTE : This function should be run on the remote database to update the RPC in supabase studio

CREATE OR REPLACE FUNCTION public.match_source_chunks(
    p_query_embedding extensions.vector(768),
    p_notebook_id uuid,
    p_match_count integer DEFAULT 5
)
RETURNS TABLE (
    chunk_id uuid,
    source_id uuid,
    notebook_id uuid,
    chunk_index integer,
    content text,
    similarity double precision,
    source_title text,
    source_type text,
    source_url text,
    page_number integer,
    start_seconds numeric,
    end_seconds numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
    SELECT
        sc.id AS chunk_id,
        sc.source_id,
        sc.notebook_id,
        sc.chunk_index,
        sc.content,
        -- Cosine similarity: 1 - cosine_distance (closer to 1.0 = more relevant).
        (1 - (sc.embedding <=> p_query_embedding))::double precision AS similarity,
        -- Always pull authoritative citation info from `public.sources`.
        s.title AS source_title,
        s.source_type,
        s.original_url AS source_url,
        sc.page_number,
        sc.start_seconds,
        sc.end_seconds
    FROM public.source_chunks sc
    INNER JOIN public.sources s
        ON s.id = sc.source_id
    WHERE sc.notebook_id = p_notebook_id
      -- Only retrieve chunks from sources that finished processing cleanly.
      AND s.status = 'ready'
    -- Order ascending by cosine distance so PostgreSQL can use the HNSW index.
    ORDER BY sc.embedding <=> p_query_embedding ASC
    -- Clamp result count between 1 and 20 so callers cannot pull too many rows.
    LIMIT LEAST(GREATEST(COALESCE(p_match_count, 5), 1), 20);
$$;

-- Restrict execution to logged-in users (and trusted backend roles).
REVOKE ALL ON FUNCTION public.match_source_chunks(extensions.vector, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.match_source_chunks(extensions.vector, uuid, integer) TO authenticated, service_role;
