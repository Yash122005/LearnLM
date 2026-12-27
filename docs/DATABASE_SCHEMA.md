# LearnLM Database & Storage Schema

> **Security note:** This file contains **zero credentials, API keys, or `.env` values**. All definitions come directly from the SQL files in [supabase/migrations/](../supabase/migrations).

Back to: [ARCHITECTURE.md](./ARCHITECTURE.md) · [AI_PIPELINE.md](./AI_PIPELINE.md) · [PROJECT_PROGRESS.md](./PROJECT_PROGRESS.md)

---

## 1. Migration Status

| Migration File | Status | What It Does |
| --- | --- | --- |
| [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql) | Applied (tracked) | Enables `pgcrypto`; creates `profiles`, `notebooks`, `sources`, and base indexes. |
| [002_rls_policies.sql](../supabase/migrations/002_rls_policies.sql) | Applied (tracked) | Enables RLS and creates owner-scoped policies on `profiles`, `notebooks`, `sources`. |
| [003_signup_profile_trigger.sql](../supabase/migrations/003_signup_profile_trigger.sql) | Applied (tracked) | Creates `public.handle_new_user()` trigger to auto-create a profile after signup. |
| [004_storage_rls_policies.sql](../supabase/migrations/004_storage_rls_policies.sql) | Applied (tracked) | Creates `INSERT`, `SELECT`, `DELETE` RLS policies for private bucket `learnlm-sources`. |
| [005_restrict_source_updates.sql](../supabase/migrations/005_restrict_source_updates.sql) | **Pending manual apply** | Removes unrestricted client `UPDATE` on `sources` and tightens `INSERT` checks. |
| [006_source_chunks_pgvector.sql](../supabase/migrations/006_source_chunks_pgvector.sql) | Applied (tracked) | Enables `vector` (`extensions` schema), creates `source_chunks`, HNSW index, RLS, and read policy. |
| [007_source_processing_metadata.sql](../supabase/migrations/007_source_processing_metadata.sql) | **Pending manual apply** | Adds `source_url` / `title` to `source_chunks`, revokes client writes, adds `replace_source_chunks()` RPC. |

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "id references id (ON DELETE CASCADE)"
    AUTH_USERS ||--o{ NOTEBOOKS : "user_id references id (ON DELETE CASCADE)"
    NOTEBOOKS ||--o{ SOURCES : "notebook_id references id (ON DELETE CASCADE)"
    NOTEBOOKS ||--o{ SOURCE_CHUNKS : "notebook_id references id (ON DELETE CASCADE)"
    SOURCES ||--o{ SOURCE_CHUNKS : "source_id references id (ON DELETE CASCADE)"

    AUTH_USERS {
        uuid id PK "Managed by Supabase Auth"
    }

    PROFILES {
        uuid id PK, FK "auth.users(id)"
        text full_name
        text avatar_url
        timestamptz created_at
        timestamptz updated_at
    }

    NOTEBOOKS {
        uuid id PK
        uuid user_id FK "auth.users(id)"
        text title "1..120 chars trimmed"
        text description "<= 500 chars"
        timestamptz created_at
        timestamptz updated_at
    }

    SOURCES {
        uuid id PK
        uuid notebook_id FK "public.notebooks(id)"
        text title
        text source_type "pdf|text|vtt|youtube|web"
        text original_url
        text storage_path
        text status "queued|processing|ready|failed"
        text error_message
        timestamptz created_at
        timestamptz updated_at
    }

    SOURCE_CHUNKS {
        uuid id PK
        uuid source_id FK "public.sources(id)"
        uuid notebook_id FK "public.notebooks(id)"
        integer chunk_index "UNIQUE(source_id, chunk_index)"
        text content
        vector_768 embedding "extensions.vector(768)"
        integer page_number "PDF only"
        numeric start_seconds "VTT / YouTube"
        numeric end_seconds "VTT / YouTube"
        text source_url "Migration 007"
        text title "Migration 007"
        timestamptz created_at
    }
```

---

## 3. Tables & Important Columns

### `public.profiles` — [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql)
Stores public profile info for each Supabase Auth user. Automatically populated on signup by [003_signup_profile_trigger.sql](../supabase/migrations/003_signup_profile_trigger.sql).

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | References `auth.users(id) ON DELETE CASCADE` |
| `full_name` | `text` | Populated from `raw_user_meta_data ->> 'full_name'` |
| `avatar_url` | `text` | Optional avatar URL |
| `created_at` / `updated_at` | `timestamptz` | Default `now()` (no auto-update trigger yet) |

### `public.notebooks` — [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql)
Each notebook groups learning sources for one user.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | `gen_random_uuid()` |
| `user_id` | `uuid` NOT NULL | FK → `auth.users(id) ON DELETE CASCADE` |
| `title` | `text` NOT NULL | Check: `char_length(trim(title)) between 1 and 120` |
| `description` | `text` | Check: `char_length(description) <= 500` |
| `created_at` / `updated_at` | `timestamptz` | Default `now()`; `updated_at` currently set by app on update |

### `public.sources` — [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql)
Represents an uploaded file or saved URL inside a notebook.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | `gen_random_uuid()` (for uploads, frontend generates UUID to match Storage path) |
| `notebook_id` | `uuid` NOT NULL | FK → `public.notebooks(id) ON DELETE CASCADE` |
| `title` | `text` NOT NULL | Display title |
| `source_type` | `text` NOT NULL | Check: `'pdf'`, `'text'`, `'vtt'`, `'youtube'`, `'web'` |
| `original_url` | `text` | Set for YouTube / webpage sources |
| `storage_path` | `text` | `user-id/notebook-id/source-id/original.<ext>` for file sources |
| `status` | `text` NOT NULL | Default `'queued'`; check: `'queued'`, `'processing'`, `'ready'`, `'failed'` |
| `error_message` | `text` | Safe worker-written failure message |
| `created_at` / `updated_at` | `timestamptz` | Default `now()` |

### `public.source_chunks` — [006_source_chunks_pgvector.sql](../supabase/migrations/006_source_chunks_pgvector.sql) + [007](../supabase/migrations/007_source_processing_metadata.sql)
Stores chunked text + 768-dim Gemini embeddings for semantic retrieval.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | `gen_random_uuid()` |
| `source_id` | `uuid` NOT NULL | FK → `public.sources(id) ON DELETE CASCADE` |
| `notebook_id` | `uuid` NOT NULL | FK → `public.notebooks(id) ON DELETE CASCADE` |
| `chunk_index` | `integer` NOT NULL | `UNIQUE (source_id, chunk_index)` prevents duplicates |
| `content` | `text` NOT NULL | Chunk text |
| `embedding` | `extensions.vector(768)` NOT NULL | Matches `gemini-embedding-001` (`outputDimensionality: 768`) |
| `page_number` | `integer` | Preserved for PDF chunks |
| `start_seconds` / `end_seconds` | `numeric` | True cue range for VTT & YouTube chunks |
| `source_url` / `title` | `text` | Added by pending migration `007` |
| `created_at` | `timestamptz` | Default `now()` |

---

## 4. Extensions, Triggers, Functions & Indexes

- **Extensions:**
  - `pgcrypto` — [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql)
  - `vector` (in `extensions` schema) — [006_source_chunks_pgvector.sql](../supabase/migrations/006_source_chunks_pgvector.sql)
- **Indexes:**
  - `notebooks_user_id_idx` on `public.notebooks(user_id)` — [001](../supabase/migrations/001_initial_schema.sql)
  - `sources_notebook_id_idx` on `public.sources(notebook_id)` — [001](../supabase/migrations/001_initial_schema.sql)
  - `sources_status_idx` on `public.sources(status)` — [001](../supabase/migrations/001_initial_schema.sql)
  - `source_chunks_source_id_idx` on `public.source_chunks(source_id)` — [006](../supabase/migrations/006_source_chunks_pgvector.sql)
  - `source_chunks_notebook_id_idx` on `public.source_chunks(notebook_id)` — [006](../supabase/migrations/006_source_chunks_pgvector.sql)
  - `source_chunks_embedding_idx` — **HNSW** cosine index (`extensions.vector_cosine_ops`) — [006](../supabase/migrations/006_source_chunks_pgvector.sql)
- **Triggers & Functions:**
  - `public.handle_new_user()` (`SECURITY DEFINER`, `set search_path = ''`) + trigger `on_auth_user_created` (`after insert on auth.users`) — [003_signup_profile_trigger.sql](../supabase/migrations/003_signup_profile_trigger.sql)
  - `public.replace_source_chunks(p_source_id, p_notebook_id, p_chunks)` (`SECURITY DEFINER`, granted **only** to `service_role`) — [007_source_processing_metadata.sql](../supabase/migrations/007_source_processing_metadata.sql) *(pending manual apply)*

---

## 5. Row Level Security (RLS) Policies

RLS is enabled on `profiles`, `notebooks`, `sources`, and `source_chunks`. Every policy uses `(select auth.uid())` so PostgreSQL evaluates the user ID once per query instead of per row.

| Table | Policy Name | Operation | Rule | Migration |
| --- | --- | --- | --- | --- |
| `profiles` | `Users can view own profile` | `SELECT` | `id = (select auth.uid())` | [002](../supabase/migrations/002_rls_policies.sql) |
| `profiles` | `Users can update own profile` | `UPDATE` | `id = (select auth.uid())` | [002](../supabase/migrations/002_rls_policies.sql) |
| `notebooks` | `Users can view own notebooks` | `SELECT` | `user_id = (select auth.uid())` | [002](../supabase/migrations/002_rls_policies.sql) |
| `notebooks` | `Users can create own notebooks` | `INSERT` | `user_id = (select auth.uid())` | [002](../supabase/migrations/002_rls_policies.sql) |
| `notebooks` | `Users can update own notebooks` | `UPDATE` | `user_id = (select auth.uid())` | [002](../supabase/migrations/002_rls_policies.sql) |
| `notebooks` | `Users can delete own notebooks` | `DELETE` | `user_id = (select auth.uid())` | [002](../supabase/migrations/002_rls_policies.sql) |
| `sources` | `Users can view own sources` | `SELECT` | Owns parent notebook | [002](../supabase/migrations/002_rls_policies.sql) |
| `sources` | `Users can create sources in own notebooks` | `INSERT` | Owns notebook *(tightened in pending `005`: must start `'queued'`, `error_message IS NULL`, valid path/URL)* | [002](../supabase/migrations/002_rls_policies.sql) / [005](../supabase/migrations/005_restrict_source_updates.sql) |
| `sources` | `Users can update own sources` | `UPDATE` | **Security fix in pending `005`: dropped** so clients cannot forge `status` or `error_message` | [005](../supabase/migrations/005_restrict_source_updates.sql) |
| `sources` | `Users can delete own sources` | `DELETE` | Owns parent notebook | [002](../supabase/migrations/002_rls_policies.sql) |
| `source_chunks` | `Users read their own source chunks` | `SELECT` | Owns parent notebook *(no client write policies; writes revoked in pending `007`)* | [006](../supabase/migrations/006_source_chunks_pgvector.sql) / [007](../supabase/migrations/007_source_processing_metadata.sql) |

---

## 6. Private Storage Configuration (`learnlm-sources`)

Defined and tracked in [004_storage_rls_policies.sql](../supabase/migrations/004_storage_rls_policies.sql):

- **Bucket:** `learnlm-sources` (**Private** — never use public URLs; use 60-second signed URLs)
- **Max size:** 10 MB (verify in Supabase Dashboard bucket settings)
- **Allowed MIME types:** `application/pdf`, `text/plain`, `text/vtt`
- **Object path format:** `user-id/notebook-id/source-id/original.extension`
- **Storage RLS Policies on `storage.objects`:**
  - `Users upload files to own notebooks` (`INSERT`) — bucket matches, folder `[1]` = `auth.uid()`, folder `[2]` is a notebook owned by `auth.uid()`
  - `Users read files from own notebooks` (`SELECT`) — same check
  - `Users delete files from own notebooks` (`DELETE`) — same check
