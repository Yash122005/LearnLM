# LearnLM Architecture

> **What this file is:** The main clickable technical map of **LearnLM**. Everything here reflects the **actual code in this repository** (not guesses or wishlist features). Planned features are clearly labeled **PLANNED**.
>
> **Tip for GitHub:** Many Mermaid viewers sandbox click events inside diagrams, so **every diagram has a clickable file table right below it** that works everywhere (GitHub, VS Code, Obsidian, etc.).

---

## Quick Navigation

- [Project Progress Tracker](./PROJECT_PROGRESS.md)
- [AI & Ingestion Pipeline](./AI_PIPELINE.md)
- [Database & Storage Schema](./DATABASE_SCHEMA.md)
- [Back to Main README](../README.md)

---

## 1. Project Overview

**LearnLM** is an AI-powered personal learning workspace inspired by NotebookLM. Users create **notebooks** (for courses, exams, or topics), upload **sources** (PDF, TXT, VTT transcripts, YouTube links, or webpage links), and let a background worker turn those sources into searchable vector chunks stored in PostgreSQL (`pgvector`).

### Current Capabilities

| Area | Status | Easy Explanation |
| --- | --- | --- |
| User Auth & Protected Routes | **IMPLEMENTED** | Email/password signup, login, email-confirmation screen, logout, and route guards via Supabase Auth. |
| Light / Dark Theme | **IMPLEMENTED** | Flash-free toggle using CSS tokens in `src/index.css` (Deep Obsidian + Electric Yellow in dark mode, warm off-white + gold in light mode). |
| Notebooks CRUD | **IMPLEMENTED** | Create, view, edit, and delete personal notebooks with Zod validation and TanStack Query caching. |
| Sources & Private File Upload | **IMPLEMENTED** | Upload PDF/TXT/VTT (≤ 10 MB) to a private bucket, save YouTube/Web URLs, preview via 60s signed URLs, delete sources. |
| Document Processing Pipeline | **IN PROGRESS** | Code is complete for Edge Function trigger, Inngest workflow, extractors, LangChain chunking, Gemini embeddings, and `source_chunks` persistence. Live end-to-end execution is not yet verified. |
| Vector Search / RAG Retrieval | **PLANNED** | Similarity search RPC and context retrieval are not built yet. |
| AI Chat (Q&A with Citations) | **PLANNED** | Not implemented yet. |
| Quiz Generation | **PLANNED** | Not implemented yet. |
| Flashcard Generation | **PLANNED** | Not implemented yet. |

### High-Level Approach

LearnLM splits work into **three simple, clear parts** (no Express, no Next.js, no extra databases):

1. **Browser Frontend (`src/`):** React + Vite + TypeScript app using Supabase's **publishable key**. Every database and storage request is protected by PostgreSQL **Row Level Security (RLS)**.
2. **Supabase Platform (`supabase/`):** Handles Auth, PostgreSQL + `pgvector`, private Storage (`learnlm-sources`), and one Edge Function (`process-source`) that securely queues background jobs.
3. **Standalone Worker (`worker/`):** A plain Node.js `node:http` + TypeScript server running Inngest functions. It holds server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `TAVILY_API_KEY`) to extract text, split with LangChain, embed with Gemini, and write vector chunks.

---

## 2. Complete System Architecture

> Solid boxes exist in the repository today. Dashed boxes are **PLANNED** (not built yet).

```mermaid
flowchart TB
    User([User Browser])

    subgraph Frontend["React + Vite Frontend (src/)"]
        Router["App.tsx (Routes)"]
        AuthCtx["AuthContext.tsx"]
        Guard["ProtectedRoute.tsx"]
        AuthPages["LoginPage / SignupPage"]
        NotebooksUI["DashboardPage / NotebookPage"]
        SourcesUI["SourcesSection / Forms"]
        NotebooksSvc["notebook.service.ts + useNotebooks.ts"]
        SourcesSvc["source.service.ts + useSources.ts"]
        SBClient["lib/supabase/client.ts (Publishable Key)"]
        QClient["lib/queryClient.ts (TanStack Query)"]
    end

    subgraph Supabase["Supabase Platform (supabase/)"]
        SBAuth["Supabase Auth"]
        PG["PostgreSQL (profiles, notebooks, sources)"]
        Storage["Private Storage (learnlm-sources)"]
        EdgeFn["Edge Function: process-source"]
        PGVec["pgvector (source_chunks, 768 dims)"]
    end

    subgraph Worker["Standalone Node.js Worker (worker/)"]
        HTTP["index.ts (node:http /api/inngest)"]
        InngestFn["process-source.ts (Inngest Workflow)"]
        Extractors["Extractors (PDF, TXT, VTT, YouTube, Web)"]
        Chunker["chunker.ts (LangChain Splitter)"]
        Embedder["gemini-embeddings.ts (768d)"]
        Repo["chunks.repository.ts (Service Role)"]
    end

    subgraph External["External APIs"]
        GeminiEmb["Gemini Embedding API (gemini-embedding-001)"]
        Tavily["Tavily Extract API"]
        YT["YouTube Transcripts"]
    end

    subgraph Planned["PLANNED (Not Built Yet)"]
        MatchRPC["Similarity Search RPC"]
        RAG["Prompt Builder + Gemini Chat LLM"]
        ChatUI["Notebook Chat UI"]
        QuizUI["Quiz Generator"]
        FlashUI["Flashcard Generator"]
    end

    User --> Router
    Router --> AuthPages
    Router --> Guard
    Guard --> AuthCtx
    Guard --> NotebooksUI
    NotebooksUI --> SourcesUI
    NotebooksUI --> NotebooksSvc
    SourcesUI --> SourcesSvc
    NotebooksSvc --> QClient
    SourcesSvc --> QClient
    AuthPages --> AuthCtx
    AuthCtx --> SBClient
    NotebooksSvc --> SBClient
    SourcesSvc --> SBClient

    SBClient --> SBAuth
    SBClient --> PG
    SBClient --> Storage
    SourcesSvc --> EdgeFn

    EdgeFn -->|dispatches learnlm/source.process| HTTP
    HTTP --> InngestFn
    InngestFn --> Extractors
    Extractors --> Storage
    Extractors --> Tavily
    Extractors --> YT
    InngestFn --> Chunker
    InngestFn --> Embedder
    Embedder --> GeminiEmb
    InngestFn --> Repo
    Repo --> PG
    Repo --> PGVec

    PGVec -.-> MatchRPC
    MatchRPC -.-> RAG
    RAG -.-> ChatUI
    RAG -.-> QuizUI
    RAG -.-> FlashUI

    click Router "../src/App.tsx" "Open App.tsx"
    click AuthCtx "../src/features/auth/AuthContext.tsx" "Open AuthContext.tsx"
    click Guard "../src/features/auth/components/ProtectedRoute.tsx" "Open ProtectedRoute.tsx"
    click AuthPages "../src/features/auth/pages/LoginPage.tsx" "Open LoginPage.tsx"
    click NotebooksUI "../src/features/notebooks/pages/DashboardPage.tsx" "Open DashboardPage.tsx"
    click SourcesUI "../src/features/sources/components/SourcesSection.tsx" "Open SourcesSection.tsx"
    click NotebooksSvc "../src/features/notebooks/services/notebook.service.ts" "Open notebook.service.ts"
    click SourcesSvc "../src/features/sources/services/source.service.ts" "Open source.service.ts"
    click SBClient "../src/lib/supabase/client.ts" "Open Supabase client"
    click QClient "../src/lib/queryClient.ts" "Open QueryClient"
    click EdgeFn "../supabase/functions/process-source/index.ts" "Open Edge Function"
    click PG "../supabase/migrations/001_initial_schema.sql" "Open initial schema"
    click Storage "../supabase/migrations/004_storage_rls_policies.sql" "Open Storage RLS"
    click PGVec "../supabase/migrations/006_source_chunks_pgvector.sql" "Open pgvector schema"
    click HTTP "../worker/src/index.ts" "Open worker entrypoint"
    click InngestFn "../worker/src/inngest/functions/process-source.ts" "Open Inngest workflow"
    click Extractors "../worker/src/services/extraction" "Open extractors folder"
    click Chunker "../worker/src/services/chunking/chunker.ts" "Open LangChain chunker"
    click Embedder "../worker/src/services/embeddings/gemini-embeddings.ts" "Open Gemini embeddings"
    click Repo "../worker/src/services/storage/chunks.repository.ts" "Open chunks repository"
```

### Clickable Component Links (Guaranteed GitHub Navigation)

| Component | Entry File | Additional Files |
| --- | --- | --- |
| App Entry & Providers | [src/main.tsx](../src/main.tsx) | [src/lib/queryClient.ts](../src/lib/queryClient.ts), [src/index.css](../src/index.css) |
| Routing | [src/App.tsx](../src/App.tsx) | [ProtectedRoute.tsx](../src/features/auth/components/ProtectedRoute.tsx) |
| Layout & UI Primitives | [AppLayout.tsx](../src/components/layout/AppLayout.tsx) | [LearnLMLogo.tsx](../src/components/ui/LearnLMLogo.tsx), [Modal.tsx](../src/components/ui/Modal.tsx), [ThemeToggle.tsx](../src/components/ui/ThemeToggle.tsx) |
| Auth Feature | [AuthContext.tsx](../src/features/auth/AuthContext.tsx) | [auth.service.ts](../src/features/auth/services/auth.service.ts), [auth.schema.ts](../src/features/auth/schemas/auth.schema.ts), [LoginPage.tsx](../src/features/auth/pages/LoginPage.tsx), [SignupPage.tsx](../src/features/auth/pages/SignupPage.tsx) |
| Notebooks Feature | [DashboardPage.tsx](../src/features/notebooks/pages/DashboardPage.tsx) | [NotebookPage.tsx](../src/features/notebooks/pages/NotebookPage.tsx), [NotebookCard.tsx](../src/features/notebooks/components/NotebookCard.tsx), [NotebookForm.tsx](../src/features/notebooks/components/NotebookForm.tsx), [useNotebooks.ts](../src/features/notebooks/hooks/useNotebooks.ts), [notebook.service.ts](../src/features/notebooks/services/notebook.service.ts), [notebook.schema.ts](../src/features/notebooks/schemas/notebook.schema.ts), [notebook.types.ts](../src/features/notebooks/types/notebook.types.ts) |
| Sources Feature | [SourcesSection.tsx](../src/features/sources/components/SourcesSection.tsx) | [FileUploadForm.tsx](../src/features/sources/components/FileUploadForm.tsx), [AddUrlSourceForm.tsx](../src/features/sources/components/AddUrlSourceForm.tsx), [SourceListItem.tsx](../src/features/sources/components/SourceListItem.tsx), [useSources.ts](../src/features/sources/hooks/useSources.ts), [source.service.ts](../src/features/sources/services/source.service.ts), [source.schema.ts](../src/features/sources/schemas/source.schema.ts), [source.types.ts](../src/features/sources/types/source.types.ts) |
| Supabase Client (Frontend) | [src/lib/supabase/client.ts](../src/lib/supabase/client.ts) | [src/vite-env.d.ts](../src/vite-env.d.ts) |
| Edge Function | [supabase/functions/process-source/index.ts](../supabase/functions/process-source/index.ts) | — |
| Worker Entry & Inngest | [worker/src/index.ts](../worker/src/index.ts) | [client.ts](../worker/src/inngest/client.ts), [process-source.ts](../worker/src/inngest/functions/process-source.ts), [env.ts](../worker/src/config/env.ts) |
| Extractors & Security | [worker/src/services/extraction/](../worker/src/services/extraction) | [url-security.ts](../worker/src/utils/url-security.ts), [file-validation.ts](../worker/src/services/extraction/file-validation.ts) |
| Chunker, Embeddings, DB | [chunker.ts](../worker/src/services/chunking/chunker.ts) | [gemini-embeddings.ts](../worker/src/services/embeddings/gemini-embeddings.ts), [chunks.repository.ts](../worker/src/services/storage/chunks.repository.ts), [supabase-admin.ts](../worker/src/lib/supabase-admin.ts) |
| Database Migrations | [supabase/migrations/](../supabase/migrations) | [001](../supabase/migrations/001_initial_schema.sql) · [002](../supabase/migrations/002_rls_policies.sql) · [003](../supabase/migrations/003_signup_profile_trigger.sql) · [004](../supabase/migrations/004_storage_rls_policies.sql) · [005](../supabase/migrations/005_restrict_source_updates.sql) · [006](../supabase/migrations/006_source_chunks_pgvector.sql) · [007](../supabase/migrations/007_source_processing_metadata.sql) |

---

## 3. Module-by-Module Architecture

### 3.1 Frontend Shell & Theme
- **Responsibility:** Boots React, mounts `QueryClientProvider` and `AuthProvider`, renders the sidebar/mobile header, modals, logo, and light/dark theme toggle.
- **Important files:** [src/main.tsx](../src/main.tsx), [src/index.css](../src/index.css), [index.html](../index.html), [AppLayout.tsx](../src/components/layout/AppLayout.tsx), [useTheme.ts](../src/hooks/useTheme.ts), [ThemeToggle.tsx](../src/components/ui/ThemeToggle.tsx), [LearnLMLogo.tsx](../src/components/ui/LearnLMLogo.tsx), [Modal.tsx](../src/components/ui/Modal.tsx)
- **Key functions:** `useTheme()` (`theme`, `isDark`, `toggleTheme`, `setTheme`), `AppLayout`, `Modal`
- **Input / Output:** Reads `localStorage` (`learnlm-theme`) and OS color scheme before first paint; outputs `.dark` class on `<html>`.
- **Dependencies:** React 19, Tailwind CSS v4, `lucide-react`, `react-router-dom`.
- **Status:** **IMPLEMENTED** (build & lint pass).

### 3.2 Authentication
- **Responsibility:** Manages user signup, email confirmation state, login, session verification, logout, and safe error messages. Clears TanStack Query cache on sign-out so the next user never sees stale cached notebooks.
- **Important files:** [AuthContext.tsx](../src/features/auth/AuthContext.tsx), [auth.service.ts](../src/features/auth/services/auth.service.ts), [auth.schema.ts](../src/features/auth/schemas/auth.schema.ts), [LoginPage.tsx](../src/features/auth/pages/LoginPage.tsx), [SignupPage.tsx](../src/features/auth/pages/SignupPage.tsx)
- **Key functions:** `AuthProvider`, `useAuth()`, `signUp()`, `signIn()`, `signOut()`, `getCurrentUser()`, `getCurrentSession()`, `getAuthErrorMessage()`
- **Input / Output:** Email, password, full name (validated by Zod) → Supabase `User` / `Session` or safe error message.
- **Dependencies:** `@supabase/supabase-js`, `react-hook-form`, `zod`, `queryClient`.
- **Status:** **IMPLEMENTED** (live E2E test against hosted Supabase still needs manual verification).

### 3.3 Routing
- **Responsibility:** Maps URLs to pages and blocks unauthenticated users from private routes.
- **Important files:** [src/App.tsx](../src/App.tsx), [ProtectedRoute.tsx](../src/features/auth/components/ProtectedRoute.tsx)
- **Routes:**
  - `/login` → `LoginPage` (redirects to `/dashboard` when signed in)
  - `/signup` → `SignupPage` (redirects to `/dashboard` when signed in)
  - `/dashboard` → `DashboardPage` (**protected**)
  - `/notebooks/:notebookId` → `NotebookPage` (**protected**)
  - `*` → redirects to `/dashboard`
- **Status:** **IMPLEMENTED**.

### 3.4 Notebooks Module
- **Responsibility:** Full CRUD for user-owned notebooks. Never sends `user_id` from forms; reads the verified user from `supabase.auth.getUser()` and relies on PostgreSQL RLS.
- **Important files:** [DashboardPage.tsx](../src/features/notebooks/pages/DashboardPage.tsx), [NotebookPage.tsx](../src/features/notebooks/pages/NotebookPage.tsx), [NotebookCard.tsx](../src/features/notebooks/components/NotebookCard.tsx), [NotebookForm.tsx](../src/features/notebooks/components/NotebookForm.tsx), [useNotebooks.ts](../src/features/notebooks/hooks/useNotebooks.ts), [notebook.service.ts](../src/features/notebooks/services/notebook.service.ts), [notebook.schema.ts](../src/features/notebooks/schemas/notebook.schema.ts), [notebook.types.ts](../src/features/notebooks/types/notebook.types.ts)
- **Key functions:** `getNotebooks`, `getNotebookById`, `createNotebook`, `updateNotebook`, `deleteNotebook`, `useNotebooks`, `useNotebook`, `useCreateNotebook`, `useUpdateNotebook`, `useDeleteNotebook`
- **Validation:** `title` 1–120 trimmed chars, `description` ≤ 500 chars, UUID check on `:notebookId`.
- **Status:** **IMPLEMENTED** (live RLS test with two users pending).

### 3.5 Sources & Private Storage Module
- **Responsibility:** Uploads PDF, TXT, and VTT files (≤ 10 MB) to private Storage bucket `learnlm-sources` at path `user-id/notebook-id/source-id/original.<ext>`, saves YouTube/Web URLs in `original_url`, previews private files via **60-second signed URLs**, deletes DB row first then Storage object (reporting partial failures honestly), triggers `process-source`, and polls every 3s while any source is `queued`/`processing`.
- **Important files:** [SourcesSection.tsx](../src/features/sources/components/SourcesSection.tsx), [SourceListItem.tsx](../src/features/sources/components/SourceListItem.tsx), [FileUploadForm.tsx](../src/features/sources/components/FileUploadForm.tsx), [AddUrlSourceForm.tsx](../src/features/sources/components/AddUrlSourceForm.tsx), [useSources.ts](../src/features/sources/hooks/useSources.ts), [source.service.ts](../src/features/sources/services/source.service.ts), [source.schema.ts](../src/features/sources/schemas/source.schema.ts), [source.types.ts](../src/features/sources/types/source.types.ts)
- **Key functions:** `getSources`, `uploadSource`, `addUrlSource`, `getSourceSignedUrl`, `deleteSource`, `triggerSourceProcessing`, `useSources`, `useUploadSource`, `useAddUrlSource`, `useTriggerSourceProcessing`, `useDeleteSource`
- **Status:** **IMPLEMENTED** (live upload/signed-URL/two-user Storage RLS test pending; corrective migration `005` must be applied in Supabase SQL Editor).

### 3.6 Source Ingestion Worker (Edge Function + Inngest + Node.js)
- **Responsibility:** Receives authenticated processing requests containing only `{ sourceId }`, runs a durable background job, validates actual file bytes (not browser MIME types) and external URLs (SSRF checks), extracts text with page/timestamp metadata, splits with LangChain, embeds with Gemini, and persists vector chunks.
- **Important files:** [process-source Edge Function](../supabase/functions/process-source/index.ts), [worker/src/index.ts](../worker/src/index.ts), [worker/src/inngest/functions/process-source.ts](../worker/src/inngest/functions/process-source.ts), [url-security.ts](../worker/src/utils/url-security.ts), [file-validation.ts](../worker/src/services/extraction/file-validation.ts), [chunker.ts](../worker/src/services/chunking/chunker.ts), [gemini-embeddings.ts](../worker/src/services/embeddings/gemini-embeddings.ts), [chunks.repository.ts](../worker/src/services/storage/chunks.repository.ts)
- **Detailed explanation:** See [AI_PIPELINE.md](./AI_PIPELINE.md).
- **Status:** **IN PROGRESS** (builds cleanly and 11 unit tests pass locally; live end-to-end run with real Supabase, Gemini, Tavily, and deployed Edge Function not yet verified).

### 3.7 Planned Modules (Not Yet Built)
- **Retrieval & Similarity Search:** **PLANNED** — SQL match RPC over `public.source_chunks.embedding` (cosine distance).
- **Chat System (RAG):** **PLANNED** — Prompt building, Gemini answer generation, source citations, and chat UI.
- **Quiz Generation:** **PLANNED** — Not started.
- **Flashcard Generation:** **PLANNED** — Not started.

---

## 4. Data Flow Diagrams

### 4.1 User Authentication Flow (`IMPLEMENTED`)

```mermaid
sequenceDiagram
    actor User
    participant Page as LoginPage / SignupPage
    participant Svc as auth.service.ts
    participant SB as Supabase Auth
    participant Ctx as AuthContext.tsx
    participant QC as queryClient.ts

    User->>Page: Submit form (validated by Zod)
    Page->>Svc: signIn() or signUp()
    Svc->>SB: auth.signInWithPassword / signUp
    alt Signup with email confirmation ON
        SB-->>Svc: user (session = null)
        Svc-->>Page: requiresEmailConfirmation = true
        Page-->>User: "Check your email" screen
    else Signed in
        SB-->>Ctx: onAuthStateChange (session + user)
        Ctx-->>Page: Redirect to /dashboard (or state.from)
    end

    User->>Ctx: Click Log out
    Ctx->>Svc: signOut()
    Svc->>SB: auth.signOut()
    Ctx->>QC: queryClient.clear()
    Ctx-->>User: Redirect to /login
```

Files: [LoginPage.tsx](../src/features/auth/pages/LoginPage.tsx) · [SignupPage.tsx](../src/features/auth/pages/SignupPage.tsx) · [auth.schema.ts](../src/features/auth/schemas/auth.schema.ts) · [auth.service.ts](../src/features/auth/services/auth.service.ts) · [AuthContext.tsx](../src/features/auth/AuthContext.tsx) · [queryClient.ts](../src/lib/queryClient.ts)

### 4.2 Notebook Creation Flow (`IMPLEMENTED`)

```mermaid
flowchart LR
    U[User clicks New notebook] --> F["NotebookForm.tsx (Zod)"]
    F --> H["useCreateNotebook()"]
    H --> S["notebook.service.ts createNotebook()"]
    S --> A["supabase.auth.getUser()"]
    A --> DB[("PostgreSQL public.notebooks (RLS checks user_id)")]
    DB --> I["Invalidate notebookKeys.lists() + seed detail cache"]

    click F "../src/features/notebooks/components/NotebookForm.tsx"
    click H "../src/features/notebooks/hooks/useNotebooks.ts"
    click S "../src/features/notebooks/services/notebook.service.ts"
    click DB "../supabase/migrations/002_rls_policies.sql"
```

### 4.3 Source Uploading & Processing Trigger Flow (`IMPLEMENTED` / Trigger `IN PROGRESS`)

```mermaid
flowchart LR
    U[User selects PDF / TXT / VTT] --> V["FileUploadForm + validateSourceFile()"]
    V --> Up["uploadSource()"]
    Up --> St["Storage: learnlm-sources/uid/nid/sid/original.ext"]
    St --> DB[("INSERT public.sources (status='queued')")]
    DB -.->|if DB insert fails| Cleanup["Remove uploaded file from Storage"]
    DB --> Edge["triggerSourceProcessing() -> Edge Function"]
    Edge --> Inn["Inngest event: learnlm/source.process"]
    Inn --> Poll["useSources() polls every 3s until ready/failed"]

    click V "../src/features/sources/components/FileUploadForm.tsx"
    click Up "../src/features/sources/services/source.service.ts"
    click St "../supabase/migrations/004_storage_rls_policies.sql"
    click Edge "../supabase/functions/process-source/index.ts"
    click Inn "../worker/src/inngest/functions/process-source.ts"
    click Poll "../src/features/sources/hooks/useSources.ts"
```

### 4.4 Document Ingestion & Embedding Flow (`IN PROGRESS`)

See the full step-by-step sequence diagram and chunking explanation in [AI_PIPELINE.md](./AI_PIPELINE.md).

### 4.5 Planned AI Study Workflows (`PLANNED` — Not Yet Implemented)

```mermaid
flowchart LR
    Q[User Question / Study Request] -.-> Ret["Vector Retrieval (PLANNED)"]
    Ret -.-> Prompt["Prompt Construction (PLANNED)"]
    Prompt -.-> LLM["Gemini LLM (PLANNED)"]
    LLM -.-> Chat["RAG Chat with Citations (PLANNED)"]
    LLM -.-> Quiz["Quiz Generation (PLANNED)"]
    LLM -.-> Flash["Flashcard Generation (PLANNED)"]
```

---

## 5. Database Architecture Summary

Full column, index, RLS, and Storage details live in [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md).

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1-to-1 (signup trigger)"
    AUTH_USERS ||--o{ NOTEBOOKS : "owns"
    NOTEBOOKS ||--o{ SOURCES : "contains"
    NOTEBOOKS ||--o{ SOURCE_CHUNKS : "scopes"
    SOURCES ||--o{ SOURCE_CHUNKS : "split into"

    PROFILES {
        uuid id PK
        text full_name
        text avatar_url
        timestamptz created_at
        timestamptz updated_at
    }
    NOTEBOOKS {
        uuid id PK
        uuid user_id FK
        text title
        text description
        timestamptz created_at
        timestamptz updated_at
    }
    SOURCES {
        uuid id PK
        uuid notebook_id FK
        text title
        text source_type
        text original_url
        text storage_path
        text status
        text error_message
        timestamptz created_at
        timestamptz updated_at
    }
    SOURCE_CHUNKS {
        uuid id PK
        uuid source_id FK
        uuid notebook_id FK
        integer chunk_index
        text content
        vector_768 embedding
        integer page_number
        numeric start_seconds
        numeric end_seconds
        text source_url
        text title
        timestamptz created_at
    }
```

> `source_url` and `title` on `SOURCE_CHUNKS` are added by [007_source_processing_metadata.sql](../supabase/migrations/007_source_processing_metadata.sql) (must be applied manually in Supabase SQL Editor).

---

## 6. Technology Stack

| Category | Technology Actually Used |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript 6, Tailwind CSS v4, React Router v7, TanStack Query v5, React Hook Form v7, Zod v4, `lucide-react` |
| Backend / BaaS | Supabase Edge Functions (Deno), standalone Node.js 22 (`node:http`, no Express) + TypeScript worker, Inngest v3 |
| Database | Supabase PostgreSQL with Row Level Security (RLS) |
| Authentication | Supabase Auth (email/password + email confirmation support) |
| Storage | Supabase Storage (private bucket `learnlm-sources`, signed URLs) |
| Vector Database | `pgvector` (`extensions.vector(768)` + HNSW cosine index) |
| AI / LLM | `@google/genai` SDK — **`gemini-embedding-001`** (768-dim embeddings). Answer-generation LLM is **PLANNED**. |
| File & Text Processing | `unpdf` (PDF page extraction), native UTF-8 decoding (TXT), custom cue parser (VTT), `@langchain/textsplitters` + `@langchain/core` (`RecursiveCharacterTextSplitter`) |
| External APIs | YouTube transcripts (`youtube-transcript`), Tavily Extract API (`https://api.tavily.com/extract`) |
| Deployment | Not configured yet (**PLANNED**) |

---

## 7. Security Boundaries (Good for Interviews)

- **Frontend vs Worker keys:** Browser uses only `VITE_SUPABASE_PUBLISHABLE_KEY`. `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `TAVILY_API_KEY`, and `INNGEST_SIGNING_KEY` live only in `worker/.env` / Edge Function secrets.
- **Authorization in the database:** Frontend never acts as the security boundary; RLS enforces ownership using `(select auth.uid())`.
- **No public URLs for private files:** Files in `learnlm-sources` are served only via 60-second signed URLs.
- **Backend content validation:** Worker checks `%PDF-` header, UTF-8 validity / binary null bytes, and `WEBVTT` header instead of trusting browser MIME types.
- **SSRF protection:** [url-security.ts](../worker/src/utils/url-security.ts) blocks non-`http(s)` schemes, embedded credentials, `localhost`, and private/metadata DNS IPs before calling Tavily.
