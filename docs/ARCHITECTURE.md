# LearnLM Architecture

> **What this file is:** The complete, clickable technical map of **LearnLM**. Every diagram, file path, table, Edge Function, and status label matches the **actual code in this repository**.
>
> **Tip for GitHub:** Many Mermaid viewers sandbox click events inside diagrams, so **every diagram has a clickable file table right below it** that works everywhere (GitHub, VS Code, Obsidian, etc.).

---

## Quick Navigation

- [Project Progress Tracker](./PROJECT_PROGRESS.md)
- [AI, RAG & Ingestion Pipeline](./AI_PIPELINE.md)
- [Database & Storage Schema](./DATABASE_SCHEMA.md)
- [Back to Main README](../README.md)

---

## 1. Project Overview

**LearnLM** is an AI-powered personal learning workspace inspired by NotebookLM. Logged-out visitors see an animated marketing landing page at `/`. Authenticated users create **notebooks**, upload **sources** (PDF, TXT, VTT transcripts, YouTube links, or webpage links), let a background **Inngest + Node.js worker** extract/chunk/embed them into PostgreSQL (`pgvector`), ask **grounded questions** across their notebook and the live web (**Tavily**), and generate **AI quizzes** (graded server-side) and **3D flip flashcard decks**.

### Current Capabilities

| Area | Status | Summary |
| --- | --- | --- |
| Public Landing Page (`/`) | **IMPLEMENTED** | Aceternity-inspired layout built with `framer-motion`: scroll-morphing pill navbar, inline-icon hero mockup, arched marquee, 2×2 bento, auto-advancing 3-step showcase, interactive 4-layer architecture stack, security spotlight, and 9 grouped FAQs. |
| User Auth & Protected Routes | **IMPLEMENTED** | Email/password signup, login, email-confirmation screen, logout (`queryClient.clear()`), and `ProtectedRoute` guards via Supabase Auth. |
| Light / Dark Theme & Branding | **IMPLEMENTED** | Flash-free toggle via CSS tokens in `src/index.css` (Obsidian `#09090B` + Electric Yellow `#FACC15` dark; `#F8F8F7` + gold `#EAB308` light) and shared `LearnLMLogo`. |
| Notebooks CRUD | **IMPLEMENTED** | Create, view, edit, and delete personal notebooks with Zod v4 validation and TanStack Query caching. |
| Sources & Private Storage | **IMPLEMENTED** | Upload PDF/TXT/VTT (≤ 10 MB) to private `learnlm-sources` bucket, save YouTube/Web URLs, preview via 60s signed URLs, delete sources, and poll processing status every 3s. |
| Document Processing Pipeline | **IMPLEMENTED** | `process-source` Edge Function → Inngest Cloud → standalone Render worker (`node:http`, no Express) → extractors, LangChain chunker, Gemini 768-dim embeddings with 429 `retryDelay` handling, and `source_chunks` persistence. |
| Vector Search & RAG Chat (3 Modes) | **IMPLEMENTED** | `chat` Edge Function supporting **Notebook** (`[1]`), **Web Search** (`[W1]` via Tavily Search, temporary/no DB writes), and **Combined** (both in parallel). |
| AI Quiz Generation & Grading | **IMPLEMENTED** | `generate-quiz`, `get-quiz`, and `submit-quiz` Edge Functions. Direct client access to `quiz_questions` is revoked; scores and explanations are revealed strictly server-side on submission. |
| AI Flashcards | **IMPLEMENTED** | `generate-flashcards` Edge Function + `FlashcardViewer` (3D flip, shuffle/reset, arrow-key nav, session-only *Known / Needs review*). |
| Study Guide Tool | **PLANNED** | Marked *Coming soon* in `StudyToolsPanel.tsx`. |

### High-Level Deployment Topology

1. **Vercel Frontend (`src/`):** React 19 + Vite 8 + TypeScript 6 SPA (`vercel.json` handles React Router rewrites). Uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Never calls the worker directly.
2. **Supabase Platform (`supabase/`):** Auth, PostgreSQL + `pgvector`, private Storage (`learnlm-sources`), and 6 Deno Edge Functions (`process-source`, `chat`, `generate-quiz`, `get-quiz`, `submit-quiz`, `generate-flashcards`).
3. **Inngest Cloud:** Receives `learnlm/source.process` events from `process-source` (`INNGEST_EVENT_KEY`) and dispatches them to the worker (`INNGEST_SIGNING_KEY`). Registers 2 functions: `process-source` and its automatic `onFailure` `(failure)` handler.
4. **Render Standalone Worker (`worker/`):** Plain `node:http` + TypeScript server exposing `GET /health` and `/api/inngest`. Holds server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `TAVILY_API_KEY`, `INNGEST_SIGNING_KEY`).

---

## 2. Complete System Architecture

> All solid boxes below exist in the repository today. Only **Study Guide** is dashed (**PLANNED**).

```mermaid
flowchart TB
    User([User Browser])

    subgraph Frontend["Vercel — React + Vite Frontend (src/)"]
        Router["App.tsx (Routes)"]
        Landing["LandingPage.tsx (/)"]
        AuthCtx["AuthContext.tsx + ProtectedRoute.tsx"]
        AuthPages["LoginPage / SignupPage"]
        Dash["DashboardPage.tsx"]
        Workspace["NotebookPage.tsx (3-Panel Workspace)"]
        SourcesUI["SourcesPanel + SourceListItem"]
        ChatUI["ChatPanel + CitationBadge + WebCitationCard"]
        StudyUI["StudyToolsPanel + QuizRunner + FlashcardViewer"]
        SBClient["lib/supabase/client.ts (Publishable Key)"]
        QClient["lib/queryClient.ts (TanStack Query)"]
    end

    subgraph Supabase["Supabase Platform (supabase/)"]
        SBAuth["Supabase Auth"]
        PG["PostgreSQL (profiles, notebooks, sources, quizzes, flashcards)"]
        Storage["Private Storage (learnlm-sources)"]
        PGVec["pgvector (source_chunks, 768 dims + match_source_chunks)"]
        EFProc["Edge Fn: process-source"]
        EFChat["Edge Fn: chat"]
        EFQuiz["Edge Fns: generate-quiz / get-quiz / submit-quiz"]
        EFFlash["Edge Fn: generate-flashcards"]
    end

    subgraph Async["Inngest Cloud + Render Worker (worker/)"]
        InngestCloud["Inngest Cloud (learnlm/source.process)"]
        HTTP["index.ts (node:http /api/inngest & /health)"]
        InngestFn["process-source.ts (concurrency 1, retries 2)"]
        Extractors["Extractors (PDF, TXT, VTT, YouTube, Web)"]
        Chunker["chunker.ts (LangChain RecursiveCharacterTextSplitter)"]
        Embedder["gemini-embeddings.ts (768d + 429 retryDelay)"]
        Repo["chunks.repository.ts (service_role)"]
    end

    subgraph External["External APIs"]
        Gemini["Gemini API (gemini-3.5-flash-lite & gemini-embedding-001)"]
        TavilyExt["Tavily Extract API"]
        TavilySrc["Tavily Search API"]
        YT["YouTube Transcripts"]
    end

    StudyGuide["Study Guide (PLANNED)"]

    User --> Router
    Router --> Landing
    Router --> AuthPages
    Router --> AuthCtx
    AuthCtx --> Dash
    AuthCtx --> Workspace
    Workspace --> SourcesUI
    Workspace --> ChatUI
    Workspace --> StudyUI
    Dash --> QClient
    SourcesUI --> QClient
    StudyUI --> QClient
    AuthCtx --> SBClient
    Dash --> SBClient
    SourcesUI --> SBClient
    StudyUI --> SBClient

    SBClient --> SBAuth
    SBClient --> PG
    SBClient --> Storage
    SourcesUI --> EFProc
    ChatUI --> EFChat
    StudyUI --> EFQuiz
    StudyUI --> EFFlash
    StudyUI -.-> StudyGuide

    EFProc -->|"INNGEST_EVENT_KEY"| InngestCloud
    InngestCloud -->|"INNGEST_SIGNING_KEY"| HTTP
    HTTP --> InngestFn
    InngestFn --> Extractors
    Extractors --> Storage
    Extractors --> TavilyExt
    Extractors --> YT
    InngestFn --> Chunker
    InngestFn --> Embedder
    Embedder --> Gemini
    InngestFn --> Repo
    Repo --> PG
    Repo --> PGVec

    EFChat -->|"SECURITY INVOKER + RLS"| PGVec
    EFChat -->|"Temporary (no DB writes)"| TavilySrc
    EFChat --> Gemini
    EFQuiz -->|"RLS check + service_role"| PG
    EFQuiz --> PGVec
    EFQuiz --> Gemini
    EFFlash -->|"RLS check + service_role"| PG
    EFFlash --> PGVec
    EFFlash --> Gemini

    click Router "../src/App.tsx" "Open App.tsx"
    click Landing "../src/features/landing/pages/LandingPage.tsx" "Open LandingPage.tsx"
    click AuthCtx "../src/features/auth/AuthContext.tsx" "Open AuthContext.tsx"
    click AuthPages "../src/features/auth/pages/LoginPage.tsx" "Open LoginPage.tsx"
    click Dash "../src/features/notebooks/pages/DashboardPage.tsx" "Open DashboardPage.tsx"
    click Workspace "../src/features/notebooks/pages/NotebookPage.tsx" "Open NotebookPage.tsx"
    click SourcesUI "../src/features/sources/components/SourcesPanel.tsx" "Open SourcesPanel.tsx"
    click ChatUI "../src/features/chat/components/ChatPanel.tsx" "Open ChatPanel.tsx"
    click StudyUI "../src/features/notebooks/components/StudyToolsPanel.tsx" "Open StudyToolsPanel.tsx"
    click SBClient "../src/lib/supabase/client.ts" "Open Supabase client"
    click QClient "../src/lib/queryClient.ts" "Open QueryClient"
    click EFProc "../supabase/functions/process-source/index.ts" "Open process-source"
    click EFChat "../supabase/functions/chat/index.ts" "Open chat"
    click EFQuiz "../supabase/functions/generate-quiz/index.ts" "Open generate-quiz"
    click EFFlash "../supabase/functions/generate-flashcards/index.ts" "Open generate-flashcards"
    click PG "../supabase/migrations/001_initial_schema.sql" "Open schema"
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
| App Entry & Styling | [src/main.tsx](../src/main.tsx) | [src/lib/queryClient.ts](../src/lib/queryClient.ts), [src/index.css](../src/index.css), [index.html](../index.html) |
| Routing & Guards | [src/App.tsx](../src/App.tsx) | [ProtectedRoute.tsx](../src/features/auth/components/ProtectedRoute.tsx), [vercel.json](../vercel.json) |
| Shared Layout, UI & Utils | [AppLayout.tsx](../src/components/layout/AppLayout.tsx) | [LearnLMLogo.tsx](../src/components/ui/LearnLMLogo.tsx), [Modal.tsx](../src/components/ui/Modal.tsx), [ThemeToggle.tsx](../src/components/ui/ThemeToggle.tsx), [useTheme.ts](../src/hooks/useTheme.ts), [edgeFunctionError.ts](../src/utils/edgeFunctionError.ts), [formatDate.ts](../src/utils/formatDate.ts), [safeUrl.ts](../src/utils/safeUrl.ts) |
| Landing Feature | [LandingPage.tsx](../src/features/landing/pages/LandingPage.tsx) | [landing.data.ts](../src/features/landing/data/landing.data.ts), [LandingNavbar.tsx](../src/features/landing/components/LandingNavbar.tsx), [HeroSection.tsx](../src/features/landing/components/HeroSection.tsx), [AnswersMarquee.tsx](../src/features/landing/components/AnswersMarquee.tsx), [FeaturesBento.tsx](../src/features/landing/components/FeaturesBento.tsx), [HowItWorksSection.tsx](../src/features/landing/components/HowItWorksSection.tsx), [ArchitectureSection.tsx](../src/features/landing/components/ArchitectureSection.tsx), [FaqSection.tsx](../src/features/landing/components/FaqSection.tsx), [LandingFooter.tsx](../src/features/landing/components/LandingFooter.tsx) |
| Auth Feature | [AuthContext.tsx](../src/features/auth/AuthContext.tsx) | [auth.service.ts](../src/features/auth/services/auth.service.ts), [auth.schema.ts](../src/features/auth/schemas/auth.schema.ts), [LoginPage.tsx](../src/features/auth/pages/LoginPage.tsx), [SignupPage.tsx](../src/features/auth/pages/SignupPage.tsx) |
| Notebooks & Workspace | [DashboardPage.tsx](../src/features/notebooks/pages/DashboardPage.tsx) | [NotebookPage.tsx](../src/features/notebooks/pages/NotebookPage.tsx), [NotebookHeader.tsx](../src/features/notebooks/components/NotebookHeader.tsx), [StudyToolsPanel.tsx](../src/features/notebooks/components/StudyToolsPanel.tsx), [NotebookCard.tsx](../src/features/notebooks/components/NotebookCard.tsx), [NotebookForm.tsx](../src/features/notebooks/components/NotebookForm.tsx), [useNotebooks.ts](../src/features/notebooks/hooks/useNotebooks.ts), [notebook.service.ts](../src/features/notebooks/services/notebook.service.ts), [notebook.schema.ts](../src/features/notebooks/schemas/notebook.schema.ts), [notebook.types.ts](../src/features/notebooks/types/notebook.types.ts) |
| Sources Feature | [SourcesPanel.tsx](../src/features/sources/components/SourcesPanel.tsx) | [SourceListItem.tsx](../src/features/sources/components/SourceListItem.tsx), [FileUploadForm.tsx](../src/features/sources/components/FileUploadForm.tsx), [AddUrlSourceForm.tsx](../src/features/sources/components/AddUrlSourceForm.tsx), [useSources.ts](../src/features/sources/hooks/useSources.ts), [source.service.ts](../src/features/sources/services/source.service.ts), [source.schema.ts](../src/features/sources/schemas/source.schema.ts), [source.types.ts](../src/features/sources/types/source.types.ts) |
| Chat Feature (3 Modes) | [ChatPanel.tsx](../src/features/chat/components/ChatPanel.tsx) | [CitationBadge.tsx](../src/features/chat/components/CitationBadge.tsx), [WebCitationCard.tsx](../src/features/chat/components/WebCitationCard.tsx), [chat.service.ts](../src/features/chat/services/chat.service.ts), [chat.types.ts](../src/features/chat/types/chat.types.ts) |
| Quizzes Feature | [QuizRunner.tsx](../src/features/quizzes/components/QuizRunner.tsx) | [QuizSettingsForm.tsx](../src/features/quizzes/components/QuizSettingsForm.tsx), [useQuizzes.ts](../src/features/quizzes/hooks/useQuizzes.ts), [quiz.service.ts](../src/features/quizzes/services/quiz.service.ts), [quiz.schema.ts](../src/features/quizzes/schemas/quiz.schema.ts), [quiz.types.ts](../src/features/quizzes/types/quiz.types.ts) |
| Flashcards Feature | [FlashcardViewer.tsx](../src/features/flashcards/components/FlashcardViewer.tsx) | [FlashcardSettingsForm.tsx](../src/features/flashcards/components/FlashcardSettingsForm.tsx), [useFlashcards.ts](../src/features/flashcards/hooks/useFlashcards.ts), [flashcard.service.ts](../src/features/flashcards/services/flashcard.service.ts), [flashcard.schema.ts](../src/features/flashcards/schemas/flashcard.schema.ts), [flashcard.types.ts](../src/features/flashcards/types/flashcard.types.ts) |
| Edge Functions | [supabase/functions/](../supabase/functions) | [chat](../supabase/functions/chat/index.ts) · [process-source](../supabase/functions/process-source/index.ts) · [generate-quiz](../supabase/functions/generate-quiz/index.ts) · [get-quiz](../supabase/functions/get-quiz/index.ts) · [submit-quiz](../supabase/functions/submit-quiz/index.ts) · [generate-flashcards](../supabase/functions/generate-flashcards/index.ts) |
| Shared Edge Helpers | [supabase/functions/_shared/](../supabase/functions/_shared) | [auth.ts](../supabase/functions/_shared/auth.ts) · [cors.ts](../supabase/functions/_shared/cors.ts) · [types.ts](../supabase/functions/_shared/rag/types.ts) · [semantic-search.ts](../supabase/functions/_shared/rag/semantic-search.ts) · [web-search.ts](../supabase/functions/_shared/rag/web-search.ts) · [context-builder.ts](../supabase/functions/_shared/rag/context-builder.ts) · [answer-generator.ts](../supabase/functions/_shared/rag/answer-generator.ts) · [study-chunks.ts](../supabase/functions/_shared/rag/study-chunks.ts) |
| Worker | [worker/src/index.ts](../worker/src/index.ts) | [env.ts](../worker/src/config/env.ts) · [client.ts](../worker/src/inngest/client.ts) · [process-source.ts](../worker/src/inngest/functions/process-source.ts) · [url-security.ts](../worker/src/utils/url-security.ts) · [chunker.ts](../worker/src/services/chunking/chunker.ts) · [gemini-embeddings.ts](../worker/src/services/embeddings/gemini-embeddings.ts) · [chunks.repository.ts](../worker/src/services/storage/chunks.repository.ts) · [supabase-admin.ts](../worker/src/lib/supabase-admin.ts) · [pipeline.test.ts](../worker/src/tests/pipeline.test.ts) |
| SQL Migrations | [supabase/migrations/](../supabase/migrations) | [001](../supabase/migrations/001_initial_schema.sql) · [002](../supabase/migrations/002_rls_policies.sql) · [003](../supabase/migrations/003_signup_profile_trigger.sql) · [004](../supabase/migrations/004_storage_rls_policies.sql) · [005](../supabase/migrations/005_restrict_source_updates.sql) · [006](../supabase/migrations/006_source_chunks_pgvector.sql) · [007](../supabase/migrations/007_source_processing_metadata.sql) · [008](../supabase/migrations/008_match_source_chunks.sql) · [009](../supabase/migrations/009_quizzes_and_flashcards.sql) |

---

## 3. Routing Map (`src/App.tsx`)

| Path | Component | Access |
| --- | --- | --- |
| `/` | `LandingPage` | Public (redirects authenticated users to `/dashboard`) |
| `/login` | `LoginPage` | Public (redirects authenticated users to `/dashboard`) |
| `/signup` | `SignupPage` | Public (redirects authenticated users to `/dashboard`) |
| `/dashboard` | `DashboardPage` | Protected via `ProtectedRoute` |
| `/notebooks/:notebookId` | `NotebookPage` | Protected via `ProtectedRoute` |
| `*` | Redirect | `/dashboard` when signed in, `/` when signed out |

---

## 4. Key Data Flows

### 4.1 Authentication & Cache Isolation (`IMPLEMENTED`)
1. `AuthContext.tsx` verifies the session with `supabase.auth.getUser()` on load and listens to `onAuthStateChange`.
2. Sign-out calls `supabase.auth.signOut()` and runs `queryClient.clear()` so cached notebooks, sources, quizzes, and flashcards are wiped before the next user signs in.

### 4.2 Notebook 3-Panel Workspace (`IMPLEMENTED`)
- `NotebookPage.tsx` hosts a fixed-height desktop workspace: collapsible **Sources** (`276px`), flexible **Center** (`ChatPanel` mounted persistently so local messages survive switching to `QuizRunner` or `FlashcardViewer`), and collapsible **Study Tools** (`268px`, starts collapsed on laptops `<1280px`). Below `1024px`, it switches to 3 tabs (`Sources` / `Chat` or `Quiz` or `Cards` / `Study`).
- Note: checkboxes inside `SourcesPanel.tsx` are currently labeled `(visual only)` — retrieval queries all `ready` sources in the notebook.

### 4.3 Source Upload → Inngest → Worker (`IMPLEMENTED` & Live-Connected)
- File upload writes directly to private bucket `learnlm-sources` at `user-id/notebook-id/source-id/original.<ext>` and inserts `public.sources` (`status = 'queued'`), rolling back the Storage object if DB insert fails.
- `triggerSourceProcessing(sourceId)` invokes `process-source`, which verifies ownership via RLS and sends `learnlm/source.process` to Inngest Cloud (`https://inn.gs`).
- Inngest Cloud calls `POST https://<worker-url>/api/inngest`, verified by `INNGEST_SIGNING_KEY`.
- `useSources()` polls every 3s while any source is `queued` or `processing`.

### 4.4 Chat (Notebook / Web Search / Combined) (`IMPLEMENTED`)
See the full sequence diagram and citation validation details in [AI_PIPELINE.md](./AI_PIPELINE.md).

### 4.5 Quiz & Flashcard Lifecycle (`IMPLEMENTED`)
- **Quizzes:** `generate-quiz` validates request + Gemini JSON with separate Zod schemas for MCQ and True/False, saves `quiz_sets` + `quiz_questions` via `service_role` (rolling back empty parent sets on failure), and returns questions **without** `correct_answer` or `explanation`. Re-opening uses `get-quiz` (safe columns only). Grading runs strictly inside `submit-quiz`.
- **Flashcards:** `generate-flashcards` saves `flashcard_sets` + `flashcards`. Opening saved decks reads directly via Supabase RLS (flashcards are study cards, not hidden quiz keys).

---

## 5. Technology Stack

| Category | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript 6, Tailwind CSS v4, `framer-motion`, React Router v7, TanStack Query v5, React Hook Form v7, Zod v4, `lucide-react` |
| Backend / Edge | Supabase Edge Functions (Deno, Zod v3) + standalone Node.js (`node:http`, no Express) + TypeScript worker + Inngest v3 |
| Database / Vector | Supabase PostgreSQL with RLS + `pgvector` (`extensions.vector(768)`, HNSW cosine index) |
| Auth & Storage | Supabase Auth + private Storage bucket (`learnlm-sources`, 60s signed URLs) |
| AI Models | `@google/genai` — `gemini-embedding-001` (768 dims) and `gemini-3.5-flash-lite` (chat, quizzes, flashcards) |
| Extraction & Web | `unpdf`, custom VTT parser, `youtube-transcript`, `@langchain/textsplitters`, Tavily Extract API (worker) & Tavily Search API (`chat` Edge Function) |
| Deployment | Vercel (frontend SPA), Supabase (DB/Auth/Storage/Edge Functions), Render (worker), Inngest Cloud |

---

## 6. Security Boundaries

- **Frontend vs Backend keys:** Browser bundle contains only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (verified `0` secret hits in `dist/assets/*.js`).
- **Database authorization:** RLS enabled on every user table (`profiles`, `notebooks`, `sources`, `source_chunks`, `quiz_sets`, `quiz_questions`, `flashcard_sets`, `flashcards`) using `(select auth.uid())`.
- **Answer-key lock:** `quiz_questions` has `REVOKE ALL` from `anon`/`authenticated` and zero client policies.
- **Safe URL rendering:** [safeUrl.ts](../src/utils/safeUrl.ts) enforces `http:`/`https:` on source links, citation badges, and web citation cards.
- **SSRF protection:** [url-security.ts](../worker/src/utils/url-security.ts) blocks credentials, localhost/internal domains, and private/loopback/metadata DNS IPs.
- **Prompt-injection fencing:** `<source_context>`, `<web_context>`, and `<`/`>`-sanitized `<user_topic>` are explicitly fenced as untrusted data.
- **CORS note:** `_shared/cors.ts` currently sets `Access-Control-Allow-Origin: *` (standard for JWT bearer auth; optionally tighten to the live Vercel origin).
