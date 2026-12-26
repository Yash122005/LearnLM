-- 002_rls_policies.sql
-- Enable Row Level Security (RLS) and define owner-scoped policies.
-- Note: Already applied in Supabase SQL Editor; tracked here for version control.

alter table public.profiles enable row level security;
alter table public.notebooks enable row level security;
alter table public.sources enable row level security;

-- PROFILES

create policy "Users can view own profile"
on public.profiles
for select
to authenticated
using (id = (select auth.uid()));

create policy "Users can update own profile"
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));


-- NOTEBOOKS

create policy "Users can view own notebooks"
on public.notebooks
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Users can create own notebooks"
on public.notebooks
for insert
to authenticated
with check (user_id = (select auth.uid()));

create policy "Users can update own notebooks"
on public.notebooks
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Users can delete own notebooks"
on public.notebooks
for delete
to authenticated
using (user_id = (select auth.uid()));


-- SOURCES

create policy "Users can view own sources"
on public.sources
for select
to authenticated
using (
    exists (
        select 1
        from public.notebooks n
        where n.id = sources.notebook_id
        and n.user_id = (select auth.uid())
    )
);

create policy "Users can create sources in own notebooks"
on public.sources
for insert
to authenticated
with check (
    exists (
        select 1
        from public.notebooks n
        where n.id = sources.notebook_id
        and n.user_id = (select auth.uid())
    )
);

create policy "Users can update own sources"
on public.sources
for update
to authenticated
using (
    exists (
        select 1
        from public.notebooks n
        where n.id = sources.notebook_id
        and n.user_id = (select auth.uid())
    )
)
with check (
    exists (
        select 1
        from public.notebooks n
        where n.id = sources.notebook_id
        and n.user_id = (select auth.uid())
    )
);

create policy "Users can delete own sources"
on public.sources
for delete
to authenticated
using (
    exists (
        select 1
        from public.notebooks n
        where n.id = sources.notebook_id
        and n.user_id = (select auth.uid())
    )
);
