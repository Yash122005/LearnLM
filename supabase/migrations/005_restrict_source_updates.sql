-- 005_restrict_source_updates.sql
-- Corrective migration to protect backend-controlled columns on `public.sources`.
--
-- Why this matters:
--   In 002_rls_policies.sql, the "Users can update own sources" policy lets an
--   authenticated user update ANY column on their own source rows — including
--   `status` (e.g., faking 'ready'), `error_message`, `storage_path`, or `source_type`.
--   Also, the INSERT policy did not verify initial `status`, `error_message`,
--   or that `storage_path` matches the user's own folder structure.
--
-- IMPORTANT: Run this manually in the Supabase SQL Editor when you are ready.
-- It was NOT executed automatically against your remote database.

-- 1. Remove unrestricted client-side UPDATE access on `public.sources`.
--    Processing status and error messages should only be updated by backend
--    workers / Edge Functions using privileged credentials in later milestones.
drop policy if exists "Users can update own sources" on public.sources;

-- 2. Tighten INSERT policy so new rows from clients must start as 'queued',
--    cannot spoof `error_message`, and cannot reference another user's storage path.
drop policy if exists "Users can create sources in own notebooks" on public.sources;

create policy "Users can create sources in own notebooks"
on public.sources
for insert
to authenticated
with check (
    -- Must belong to a notebook owned by the authenticated user.
    exists (
        select 1
        from public.notebooks n
        where n.id = sources.notebook_id
          and n.user_id = (select auth.uid())
    )
    -- Backend-controlled fields must start in their safe initial state.
    and status = 'queued'
    and error_message is null
    -- File sources must store files inside user-id/notebook-id/source-id/original.<ext>
    -- URL sources must not supply a storage_path.
    and (
        (
            source_type in ('youtube', 'web')
            and storage_path is null
            and original_url is not null
        )
        or (
            source_type in ('pdf', 'text', 'vtt')
            and original_url is null
            and storage_path is not null
            and storage_path like (
                (select auth.uid())::text
                || '/'
                || notebook_id::text
                || '/'
                || id::text
                || '/original.%'
            )
        )
    )
);
