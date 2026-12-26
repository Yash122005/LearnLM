-- 001_initial_schema.sql
-- Initial schema for LearnLM: profiles, notebooks, and sources.
-- Note: Already applied in Supabase SQL Editor; tracked here for version control.

-- Enable UUID generation
create extension if not exists pgcrypto;

-- 1. USER PROFILES
create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    full_name text,
    avatar_url text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 2. NOTEBOOKS
create table public.notebooks (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(trim(title)) between 1 and 120),
    description text check (char_length(description) <= 500),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 3. SOURCES
create table public.sources (
    id uuid primary key default gen_random_uuid(),
    notebook_id uuid not null references public.notebooks(id) on delete cascade,
    title text not null,
    source_type text not null check (
        source_type in ('pdf', 'text', 'vtt', 'youtube', 'web')
    ),
    original_url text,
    storage_path text,
    status text not null default 'queued' check (
        status in ('queued', 'processing', 'ready', 'failed')
    ),
    error_message text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- INDEXES
create index notebooks_user_id_idx
on public.notebooks(user_id);

create index sources_notebook_id_idx
on public.sources(notebook_id);

create index sources_status_idx
on public.sources(status);
