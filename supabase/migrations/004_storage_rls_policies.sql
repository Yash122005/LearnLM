-- 004_storage_rls_policies.sql
-- Storage RLS policies for the private `learnlm-sources` bucket.
--
-- Expected bucket configuration in Supabase Storage:
--   - Bucket name: learnlm-sources
--   - Public: false (PRIVATE — use short-lived signed URLs, never public URLs)
--   - File size limit: 10 MB (10485760 bytes)
--   - Allowed MIME types: application/pdf, text/plain, text/vtt
--   - Object path format: user-id/notebook-id/source-id/original.extension
--
-- Note: Already applied in Supabase SQL Editor; tracked here for version control.

-- Authenticated users can upload files only into
-- their own folder and an owned notebook.
CREATE POLICY "Users upload files to own notebooks"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'learnlm-sources'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
        SELECT 1
        FROM public.notebooks n
        WHERE n.id::text = (storage.foldername(name))[2]
          AND n.user_id = (SELECT auth.uid())
    )
);

-- Users can read only files in their own notebooks.
CREATE POLICY "Users read files from own notebooks"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'learnlm-sources'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
        SELECT 1
        FROM public.notebooks n
        WHERE n.id::text = (storage.foldername(name))[2]
          AND n.user_id = (SELECT auth.uid())
    )
);

-- Users can delete only files in their own notebooks.
CREATE POLICY "Users delete files from own notebooks"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'learnlm-sources'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
        SELECT 1
        FROM public.notebooks n
        WHERE n.id::text = (storage.foldername(name))[2]
          AND n.user_id = (SELECT auth.uid())
    )
);
