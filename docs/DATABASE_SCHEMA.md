# LearnLM Database & Storage Schema

> **Security note:** This file contains **zero credentials, API keys, or `.env` values**. Every table, column, constraint, index, RPC, and policy matches [supabase/migrations/](../supabase/migrations).

Back to: [ARCHITECTURE.md](./ARCHITECTURE.md) · [AI_PIPELINE.md](./AI_PIPELINE.md) · [PROJECT_PROGRESS.md](./PROJECT_PROGRESS.md)

---

## 1. Migration Status

| Migration File | Status | What It Does |
| --- | --- | --- |
| [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql) | Applied | Enables `pgcrypto`; creates `profiles`, `notebooks`, `sources`, and base indexes. |
| [002_rls_policies.sql](../supabase/migrations/002_rls_policies.sql) | Applied | Enables RLS and creates owner-scoped policies on `profiles`, `notebooks`, `sources`. |
| [003_signup_profile_trigger.sql](../supabase/migrations/003_signup_profile_trigger.sql) | Applied | Creates `public.handle_new_user()` trigger to auto-create a profile row on signup. |
| [004_storage_rls_policies.sql](../supabase/migrations/004_storage_rls_policies.sql) | Applied | Creates `INSERT`, `SELECT`, `DELETE` RLS policies for private bucket `learnlm-sources`. |
| [005_restrict_source_updates.sql](../supabase/migrations/005_restrict_source_updates.sql) | **Confirm remote apply** | Drops unrestricted client `UPDATE` on `sources` and tightens `INSERT` checks (`status = 'queued'`, valid path/URL). |
| [006_source_chunks_pgvector.sql](../supabase/migrations/006_source_chunks_pgvector.sql) | Applied | Enables `vector` (`extensions` schema), creates `source_chunks`, HNSW cosine index, RLS, and read policy. |
| [007_source_processing_metadata.sql](../supabase/migrations/007_source_processing_metadata.sql) | **Confirm remote apply** | Adds `source_url` / `title` to `source_chunks`, revokes client writes, adds `service_role`-only `replace_source_chunks()` RPC. |
| [008_match_source_chunks.sql](../supabase/migrations/008_match_source_chunks.sql) | Applied *(live verified via `chat`)* | Creates `SECURITY INVOKER` vector search RPC `match_source_chunks` (clamped `1..20`, `ready` sources only, omits `embedding`). |
| [009_quizzes_and_flashcards.sql](../supabase/migrations/009_quizzes_and_flashcards.sql) | Applied *(live verified via Saved Quizzes)* | Creates `quiz_sets`, `quiz_questions`, `flashcard_sets`, `flashcards`, indexes, `REVOKE` rules, and RLS policies. |

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1-to-1 (trigger)"
    AUTH_USERS ||--o{ NOTEBOOKS : "owns"
    AUTH_USERS ||--o{ QUIZ_SETS : "owns"
    AUTH_USERS ||--o{ FLASHCARD_SETS : "owns"
    NOTEBOOKS ||--o{ SOURCES : "contains"
    NOTEBOOKS ||--o{ SOURCE_CHUNKS : "scopes"
    NOTEBOOKS ||--o{ QUIZ_SETS : "contains"
    NOTEBOOKS ||--o{ FLASHCARD_SETS : "contains"
    SOURCES ||--o{ SOURCE_CHUNKS : "split into"
    QUIZ_SETS ||--o{ QUIZ_QUESTIONS : "has (answer key hidden)"
    FLASHCARD_SETS ||--o{ FLASHCARDS : "has"

    PROFILES {
        uuid id PK, FK
        text full_name
        text avatar_url
        timestamptz created_at
        timestamptz updated_at
    }

    NOTEBOOKS {
        uuid id PK
        uuid user_id FK
        text title "1..120 trimmed"
        text description "<= 500"
        timestamptz created_at
        timestamptz updated_at
    }

    SOURCES {
        uuid id PK
        uuid notebook_id FK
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
        uuid source_id FK
        uuid notebook_id FK
        integer chunk_index "UNIQUE(source_id, chunk_index)"
        text content
        vector_768 embedding "extensions.vector(768)"
        integer page_number
        numeric start_seconds
        numeric end_seconds
        text source_url "Migration 007"
        text title "Migration 007"
        timestamptz created_at
    }

    QUIZ_SETS {
        uuid id PK
        uuid notebook_id FK
        uuid user_id FK
        text title "1..160 trimmed"
        text difficulty "easy|medium|hard"
        text question_type "mcq|true_false"
        timestamptz created_at
    }

    QUIZ_QUESTIONS {
        uuid id PK
        uuid quiz_id FK
        text question
        jsonb options
        text correct_answer "BACKEND ONLY"
        text explanation "BACKEND ONLY"
        text difficulty "easy|medium|hard"
        integer question_order "UNIQUE(quiz_id, question_order)"
    }

    FLASHCARD_SETS {
        uuid id PK
        uuid notebook_id FK
        uuid user_id FK
        text title "1..160 trimmed"
        timestamptz created_at
    }

    FLASHCARDS {
        uuid id PK
        uuid set_id FK
        text front
        text back
        text difficulty "easy|medium|hard"
        integer card_order "UNIQUE(set_id, card_order)"
    }
```

---

## 3. Tables Summary

All foreign keys use `ON DELETE CASCADE` so deleting a user, notebook, source, quiz set, or flashcard set cleans up child records automatically.

### Core Tables (`001`–`003`)
- **`public.profiles`:** `id` (PK/FK `auth.users`), `full_name`, `avatar_url`, `created_at`, `updated_at`. Populated by `public.handle_new_user()` trigger on signup.
- **`public.notebooks`:** `id` (PK), `user_id` (FK `auth.users`), `title` (`1..120` trimmed), `description` (`<= 500`), `created_at`, `updated_at`.
- **`public.sources`:** `id` (PK), `notebook_id` (FK `notebooks`), `title`, `source_type` (`pdf|text|vtt|youtube|web`), `original_url`, `storage_path`, `status` (`queued|processing|ready|failed`, default `'queued'`), `error_message`, `created_at`, `updated_at`.

### Vector Table (`006`–`007`)
- **`public.source_chunks`:** `id` (PK), `source_id` (FK `sources`), `notebook_id` (FK `notebooks`), `chunk_index` (`UNIQUE (source_id, chunk_index)`), `content`, `embedding` (`extensions.vector(768)`), `page_number`, `start_seconds`, `end_seconds`, plus `source_url` & `title` (migration `007`), `created_at`.

### Quiz & Flashcard Tables (`009`)
- **`public.quiz_sets`:** `id` (PK), `notebook_id` (FK `notebooks`), `user_id` (FK `auth.users`), `title` (`1..160` trimmed), `difficulty` (`easy|medium|hard`), `question_type` (`mcq|true_false`), `created_at`.
- **`public.quiz_questions`:** `id` (PK), `quiz_id` (FK `quiz_sets`), `question`, `options` (`jsonb`), `correct_answer`, `explanation`, `difficulty` (`easy|medium|hard`), `question_order` (`>= 0`, `UNIQUE (quiz_id, question_order)`).
- **`public.flashcard_sets`:** `id` (PK), `notebook_id` (FK `notebooks`), `user_id` (FK `auth.users`), `title` (`1..160` trimmed), `created_at`.
- **`public.flashcards`:** `id` (PK), `set_id` (FK `flashcard_sets`), `front`, `back`, `difficulty` (`easy|medium|hard`), `card_order` (`>= 0`, `UNIQUE (set_id, card_order)`).

---

## 4. Extensions, Indexes & RPC Functions

- **Extensions:** `pgcrypto` (`001`), `vector` in `extensions` schema (`006`).
- **Indexes:**
  - `notebooks_user_id_idx` (`001`)
  - `sources_notebook_id_idx`, `sources_status_idx` (`001`)
  - `source_chunks_source_id_idx`, `source_chunks_notebook_id_idx`, **`source_chunks_embedding_idx`** (HNSW `extensions.vector_cosine_ops`) (`006`)
  - `quiz_sets_notebook_id_idx`, `quiz_sets_user_id_idx`, `quiz_questions_quiz_id_idx` (`009`)
  - `flashcard_sets_notebook_id_idx`, `flashcard_sets_user_id_idx`, `flashcards_set_id_idx` (`009`)
- **Database Functions:**
  - `public.handle_new_user()` (`SECURITY DEFINER`, `set search_path = ''`) — signup trigger (`003`).
  - `public.replace_source_chunks(p_source_id, p_notebook_id, p_chunks)` (`SECURITY DEFINER`, **granted only to `service_role`**) — atomic chunk replacement (`007`).
  - `public.match_source_chunks(p_query_embedding, p_notebook_id, p_match_count)` (`SECURITY INVOKER`, granted to `authenticated` and `service_role`) — cosine similarity search joining `public.sources` where `status = 'ready'`, clamping limit `1..20`, omitting `embedding` (`008`).

---

## 5. Row Level Security (RLS) & Privileges

RLS is enabled on **all 8 tables**. Every policy uses `(select auth.uid())`.

| Table | `SELECT` | `INSERT` | `UPDATE` | `DELETE` | Migration |
| --- | --- | --- | --- | --- | --- |
| `profiles` | Own (`id = auth.uid()`) | Trigger only | Own (`id = auth.uid()`) | — | [002](../supabase/migrations/002_rls_policies.sql), [003](../supabase/migrations/003_signup_profile_trigger.sql) |
| `notebooks` | Own | Own | Own | Own | [002](../supabase/migrations/002_rls_policies.sql) |
| `sources` | Owns notebook | Owns notebook *(tightened in `005`)* | **Dropped in `005`** | Owns notebook | [002](../supabase/migrations/002_rls_policies.sql), [005](../supabase/migrations/005_restrict_source_updates.sql) |
| `source_chunks` | Owns notebook | Revoked (`007`) | Revoked (`007`) | Revoked (`007`) | [006](../supabase/migrations/006_source_chunks_pgvector.sql), [007](../supabase/migrations/007_source_processing_metadata.sql) |
| `quiz_sets` | Own + owns notebook | Revoked | Revoked | Own + owns notebook | [009](../supabase/migrations/009_quizzes_and_flashcards.sql) |
| `quiz_questions` | **REVOKED (0 policies)** | **REVOKED** | **REVOKED** | **REVOKED** | [009](../supabase/migrations/009_quizzes_and_flashcards.sql) |
| `flashcard_sets` | Own + owns notebook | Revoked | Revoked | Own + owns notebook | [009](../supabase/migrations/009_quizzes_and_flashcards.sql) |
| `flashcards` | Owns set + notebook | Revoked | Revoked | Revoked | [009](../supabase/migrations/009_quizzes_and_flashcards.sql) |

---

## 6. Private Storage (`learnlm-sources`)

Tracked in [004_storage_rls_policies.sql](../supabase/migrations/004_storage_rls_policies.sql):
- **Private bucket** (never public URLs; previewed with 60-second signed URLs).
- **Max size:** 10 MB; **MIME types:** `application/pdf`, `text/plain`, `text/vtt`.
- **Path format:** `user-id/notebook-id/source-id/original.<ext>`.
- **Policies (`INSERT`, `SELECT`, `DELETE`):** verify `bucket_id = 'learnlm-sources'`, folder `[1]` = `auth.uid()`, and folder `[2]` is a notebook owned by `auth.uid()`.
