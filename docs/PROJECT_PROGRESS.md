# LearnLM Project Progress Tracker

> **Purpose:** A living, honest tracker of what is **actually built** vs **still in progress** vs **planned**. Update this file whenever a feature is finished or tested.

## Status Key

| Label | Meaning |
| --- | --- |
| `COMPLETE` | Implemented in code **and** verified (build/lint or tested). Notes explain what still needs live QA. |
| `IN PROGRESS` | Core code is written, but live end-to-end verification, deployment, or simplification is still pending. |
| `PLANNED` | Not started yet (no implementation in repo). |
| `BLOCKED` | Waiting on an external action, secret, or decision. |

---

## Overall Summary

| Phase | Name | Status |
| --- | --- | --- |
| Day 1 (Part 1) | Project Setup, Tailwind v4 & Folder Structure | `COMPLETE` |
| Day 1 (Part 2) | Auth, Core Schema, RLS & Signup Trigger | `COMPLETE` *(live Auth QA pending)* |
| Day 2 | Notebook Management & Dashboard CRUD | `COMPLETE` *(live RLS QA pending)* |
| Day 3 | Source Management & Private Supabase Storage | `IN PROGRESS` *(apply migration `005` + live QA)* |
| UI Polish | Light/Dark Mode & LearnLM Branding | `COMPLETE` |
| Day 4 | Ingestion Worker, LangChain Chunking & Embeddings | `IN PROGRESS` *(apply migration `007` + live E2E test + optional simplification)* |
| Day 5 | Vector Similarity Search & RAG Chat | `PLANNED` |
| Day 6 | Quiz & Flashcard Generation | `PLANNED` |
| Day 7 | Deployment, Testing & Production Hardening | `PLANNED` |

---

## Phase-by-Phase Breakdown

### Day 1 (Part 1) — Project Foundation
- **Objective:** Set up React + Vite + TypeScript + Tailwind CSS v4 with a clean feature-based folder structure.
- **Status:** `COMPLETE`
- **Relevant files:** [package.json](../package.json), [vite.config.ts](../vite.config.ts), [tsconfig.app.json](../tsconfig.app.json), [src/main.tsx](../src/main.tsx), [src/index.css](../src/index.css), [.env.example](../.env.example), [.gitignore](../.gitignore)
- **Tasks:**
  - [x] Vite + React 19 + TypeScript 6 configured with `strict: true`
  - [x] Tailwind CSS v4 integrated via `@tailwindcss/vite`
  - [x] `.env` excluded in `.gitignore`, `.env.example` created
  - [x] Cleaned up unused starter assets and empty placeholder folders (kept MVP structure only)
- **Dependencies:** None
- **Remaining work:** None

### Day 1 (Part 2) — Authentication & Core Database Schema
- **Objective:** Build Supabase Auth flow, protected routes, and `profiles` / `notebooks` / `sources` tables with RLS and signup trigger.
- **Status:** `COMPLETE` *(live browser + Supabase Auth verification pending)*
- **Relevant files:**
  - [001_initial_schema.sql](../supabase/migrations/001_initial_schema.sql)
  - [002_rls_policies.sql](../supabase/migrations/002_rls_policies.sql)
  - [003_signup_profile_trigger.sql](../supabase/migrations/003_signup_profile_trigger.sql)
  - [AuthContext.tsx](../src/features/auth/AuthContext.tsx)
  - [ProtectedRoute.tsx](../src/features/auth/components/ProtectedRoute.tsx)
  - [auth.service.ts](../src/features/auth/services/auth.service.ts)
  - [auth.schema.ts](../src/features/auth/schemas/auth.schema.ts)
  - [LoginPage.tsx](../src/features/auth/pages/LoginPage.tsx)
  - [SignupPage.tsx](../src/features/auth/pages/SignupPage.tsx)
- **Tasks:**
  - [x] `profiles`, `notebooks`, `sources` migrations tracked
  - [x] Owner-scoped RLS policies tracked
  - [x] `handle_new_user()` trigger tracked
  - [x] `AuthContext`, `useAuth`, and `ProtectedRoute` implemented
  - [x] Login & signup forms with Zod validation, password toggle, loading & safe error states
  - [x] Email confirmation screen when Supabase awaits verification
  - [x] Logout clears both session and TanStack Query cache
  - [x] Organized all auth files consistently under `src/features/auth/`
  - [ ] Manual E2E test of signup → email confirm → login → reload → logout against live Supabase
- **Dependencies:** Day 1 (Part 1)
- **Remaining work:** Run manual Auth E2E test; configure Redirect URLs in Supabase Dashboard.

### Day 2 — Notebook Management & Dashboard CRUD
- **Objective:** Full notebook CRUD backed by Supabase + TanStack Query.
- **Status:** `COMPLETE` *(live two-user RLS verification pending)*
- **Relevant files:** [queryClient.ts](../src/lib/queryClient.ts), [DashboardPage.tsx](../src/features/notebooks/pages/DashboardPage.tsx), [NotebookPage.tsx](../src/features/notebooks/pages/NotebookPage.tsx), [NotebookCard.tsx](../src/features/notebooks/components/NotebookCard.tsx), [NotebookForm.tsx](../src/features/notebooks/components/NotebookForm.tsx), [useNotebooks.ts](../src/features/notebooks/hooks/useNotebooks.ts), [notebook.service.ts](../src/features/notebooks/services/notebook.service.ts), [notebook.schema.ts](../src/features/notebooks/schemas/notebook.schema.ts), [notebook.types.ts](../src/features/notebooks/types/notebook.types.ts)
- **Tasks:**
  - [x] Single shared `QueryClient` configured
  - [x] `getNotebooks`, `getNotebookById`, `createNotebook`, `updateNotebook`, `deleteNotebook`
  - [x] React Query hooks with cache invalidation and safe retry rules
  - [x] Dashboard with welcome header, create/edit/delete modals, skeleton loading, empty state, and error-with-retry
  - [x] Protected `/notebooks/:notebookId` route with invalid UUID / not-found handling
  - [ ] Manual CRUD + two-user cross-account RLS test against live Supabase
- **Dependencies:** Day 1 (Part 2)
- **Remaining work:** Verify CRUD and RLS isolation using two real test accounts.

### Day 3 — Source Management & Private Storage
- **Objective:** Upload PDF/TXT/VTT files to private Supabase Storage (`learnlm-sources`), add YouTube/webpage links, list statuses, preview via signed URLs, and delete cleanly.
- **Status:** `IN PROGRESS`
- **Relevant files:** [004_storage_rls_policies.sql](../supabase/migrations/004_storage_rls_policies.sql), [005_restrict_source_updates.sql](../supabase/migrations/005_restrict_source_updates.sql), [SourcesSection.tsx](../src/features/sources/components/SourcesSection.tsx), [SourceListItem.tsx](../src/features/sources/components/SourceListItem.tsx), [FileUploadForm.tsx](../src/features/sources/components/FileUploadForm.tsx), [AddUrlSourceForm.tsx](../src/features/sources/components/AddUrlSourceForm.tsx), [useSources.ts](../src/features/sources/hooks/useSources.ts), [source.service.ts](../src/features/sources/services/source.service.ts), [source.schema.ts](../src/features/sources/schemas/source.schema.ts), [source.types.ts](../src/features/sources/types/source.types.ts)
- **Tasks:**
  - [x] Storage RLS policies (`INSERT`, `SELECT`, `DELETE`) created in Supabase and tracked in `004`
  - [x] Corrective DB migration `005` written (blocks browser updates to `status`/`error_message`/`storage_path`)
  - [x] `uploadSource` with rollback cleanup if DB insert fails
  - [x] `addUrlSource` with http/https & YouTube domain validation
  - [x] `getSourceSignedUrl` (60-second signed URLs, zero public URLs)
  - [x] `deleteSource` deletes DB row first, then Storage file, and reports partial failures honestly
  - [x] Smart 3s polling in `useSources` while sources are `queued` or `processing`
  - [ ] Apply [005_restrict_source_updates.sql](../supabase/migrations/005_restrict_source_updates.sql) in Supabase SQL Editor
  - [ ] Test PDF/TXT/VTT upload, signed preview, deletion, and two-user Storage RLS isolation live
- **Dependencies:** Day 2
- **Remaining work:** Run migration `005` and perform live two-user testing.

### UI Polish — Theme System & Branding
- **Objective:** Consistent light/dark mode and LearnLM branding across the entire app.
- **Status:** `COMPLETE`
- **Relevant files:** [index.html](../index.html), [src/index.css](../src/index.css), [useTheme.ts](../src/hooks/useTheme.ts), [ThemeToggle.tsx](../src/components/ui/ThemeToggle.tsx), [LearnLMLogo.tsx](../src/components/ui/LearnLMLogo.tsx), [src/assets/learnlm-logo.png](../src/assets/learnlm-logo.png), [public/favicon.png](../public/favicon.png), [AppLayout.tsx](../src/components/layout/AppLayout.tsx)
- **Tasks:**
  - [x] Deep Obsidian (`#09090B`) + Electric Yellow (`#FACC15`) dark palette with `#09090B` text on yellow buttons
  - [x] Warm off-white (`#F8F8F7`) + rich gold (`#EAB308`) light palette
  - [x] Flash-free inline boot script + cross-tab sync
  - [x] Yellow text selection & focus outlines
  - [x] Cleaned transparent LearnLM logo applied on Login, Signup, Sidebar, Mobile Header, and Favicon
- **Dependencies:** Day 1 (Part 1)
- **Remaining work:** Optional visual polish when chat UI is added.

### Day 4 — Document Processing, LangChain Chunking & Embeddings
- **Objective:** Turn uploaded files and links into metadata-rich chunks with 768-dim Gemini embeddings stored in `public.source_chunks`.
- **Status:** `IN PROGRESS`
- **Relevant files:** [006_source_chunks_pgvector.sql](../supabase/migrations/006_source_chunks_pgvector.sql), [007_source_processing_metadata.sql](../supabase/migrations/007_source_processing_metadata.sql), [process-source Edge Function](../supabase/functions/process-source/index.ts), [worker/src/index.ts](../worker/src/index.ts), [process-source.ts](../worker/src/inngest/functions/process-source.ts), [chunker.ts](../worker/src/services/chunking/chunker.ts), [gemini-embeddings.ts](../worker/src/services/embeddings/gemini-embeddings.ts), [chunks.repository.ts](../worker/src/services/storage/chunks.repository.ts), [pipeline.test.ts](../worker/src/tests/pipeline.test.ts)
- **Tasks:**
  - [x] `pgvector` + `public.source_chunks` + HNSW cosine index + RLS tracked in `006`
  - [x] Migration `007` written (`source_url`, `title`, revoked client writes, atomic `replace_source_chunks` RPC)
  - [x] Standalone `node:http` worker with Inngest handler (`/api/inngest`) and `/health`
  - [x] Extractors for PDF (`unpdf`), TXT, VTT, YouTube (`youtube-transcript`), and Web (Tavily)
  - [x] Backend file-byte validation + SSRF URL checks
  - [x] LangChain `RecursiveCharacterTextSplitter` preserving PDF pages, transcript timestamp ranges, URL, and title
  - [x] Gemini `gemini-embedding-001` service (768 dims, L2 normalization)
  - [x] Edge Function `process-source` written
  - [x] Worker TypeScript build passing + 11/11 unit tests passing
  - [ ] Apply [007_source_processing_metadata.sql](../supabase/migrations/007_source_processing_metadata.sql) in Supabase SQL Editor
  - [ ] Configure `worker/.env` secrets and deploy `process-source` Edge Function
  - [ ] Run Inngest Dev Server + worker and verify real PDF, TXT, VTT, YouTube, and Web sources end-to-end
  - [ ] Verify two-user RLS isolation on `public.source_chunks`
  - [ ] *(Optional mentor cleanup)* Simplify `gemini-embeddings.ts` (remove custom retry loop since Inngest already retries), `chunks.repository.ts`, and extract shared `stripControlChars` helper
- **Dependencies:** Day 3
- **Remaining work:** Migration `007`, Edge Function deployment, live end-to-end tests with real API keys, and optional code simplification.

### Day 5 — Vector Similarity Search & RAG Chat
- **Objective:** Search `source_chunks` by cosine similarity and answer questions using Gemini with source citations.
- **Status:** `PLANNED`
- **Relevant files:** Not created yet.
- **Tasks:**
  - [ ] SQL RPC for owner-scoped cosine similarity search (`match_source_chunks`)
  - [ ] Query embedding using `taskType: "RETRIEVAL_QUERY"`
  - [ ] Context assembly & grounded prompt construction
  - [ ] Gemini answer generation endpoint (Edge Function or worker)
  - [ ] Chat UI with clickable page/timestamp citations
- **Dependencies:** Day 4
- **Remaining work:** Entire phase.

### Day 6 — Quiz & Flashcard Generation
- **Objective:** Generate interactive quizzes and flashcards from notebook chunks.
- **Status:** `PLANNED`
- **Relevant files:** Not created yet.
- **Tasks:**
  - [ ] Database tables + RLS for quizzes / flashcards
  - [ ] Structured JSON generation via Gemini
  - [ ] Study UI inside notebooks
- **Dependencies:** Day 5
- **Remaining work:** Entire phase.

### Day 7 — Deployment & Hardening
- **Objective:** Deploy frontend, worker, Edge Functions, and run full security review.
- **Status:** `PLANNED`
- **Relevant files:** Not created yet.
- **Tasks:**
  - [ ] Add `updated_at` Postgres trigger for `profiles`, `notebooks`, `sources`
  - [ ] Review `worker/` `npm audit` findings
  - [ ] Code-split frontend bundle (address Vite >500 kB chunk warning)
  - [ ] Configure deployment for Vite frontend, Node worker, Inngest Cloud, and Edge Functions
- **Dependencies:** Days 4–6
- **Remaining work:** Entire phase.

---

## How to Keep This Tracker Accurate

Only flip a task to `[x]` or a phase to `COMPLETE` when the code exists **and** the verification step described in the task actually ran.
