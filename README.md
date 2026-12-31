# LearnLM

An AI-powered personal learning workspace inspired by NotebookLM. Upload documents, transcripts, YouTube links, and webpages, ask grounded questions with clickable citations, search the live web via Tavily, and generate AI quizzes and flashcard decks — all protected by Supabase Auth and PostgreSQL Row Level Security (RLS).

> **Status:** Core features (Auth, Notebooks, Sources & Private Storage, Inngest Ingestion Worker, RAG + Tavily Web Search Chat, AI Quizzes, and AI Flashcards) are implemented in code. See [Project Progress](./docs/PROJECT_PROGRESS.md) for exact verification status and remaining live checks.

---

## Key Features

- **Animated Public Landing Page (`/`):** Scroll-morphing glass pill navbar, inline-icon hero mockup with SVG score animation, arched marquee, 2×2 bento features, auto-advancing 3-step showcase, interactive 4-layer architecture stack, security spotlight, and 9 grouped FAQs (`framer-motion`).
- **Authentication & Protected Routes:** Email/password signup and login with Zod validation, email confirmation handling, session verification, and query-cache clearing on logout.
- **Notebook Management:** Full CRUD dashboard with loading skeletons, empty states, error-with-retry, and a 3-panel NotebookLM-inspired workspace (`Sources | Chat / Quiz / Flashcards | Study Tools`) plus responsive mobile tabs.
- **Source Management & Private Storage:** Upload PDF, TXT, and VTT files (up to 10 MB) to private Supabase Storage (`learnlm-sources`) with 60-second signed preview URLs, or add YouTube and webpage links.
- **Background Document Ingestion (Inngest + Node.js Worker):** Extracts PDFs page-by-page (`unpdf`), TXT, VTT, YouTube transcripts, and webpages (Tavily Extract with SSRF protection), chunks with LangChain `RecursiveCharacterTextSplitter` preserving page/timestamp metadata, embeds with Gemini (`gemini-embedding-001`, 768 dims), and stores vectors in `pgvector`.
- **Grounded Chat (3 Modes):**
  - **Notebook:** Semantic `pgvector` search with clickable page, timestamp, and URL citations (`[1]`, `[2]`).
  - **Web Search:** Live Tavily Search API with clickable web source cards (`[W1]`, `[W2]`) — never triggers ingestion, embeddings, or DB writes.
  - **Combined:** Runs notebook RAG and live Tavily Search in parallel, clearly separating `[1]` notebook sources from `[W1]` web sources.
- **AI Quizzes:** Generate MCQ or True/False quizzes (`5 | 10 | 15`, `easy | medium | hard`, optional topic). Answer keys (`correct_answer`, `explanation`) are locked away from browser reads and graded strictly server-side by `submit-quiz`.
- **AI Flashcards:** Generate study decks with a smooth 3D flip card viewer, shuffle/reset, arrow-key navigation, and session-only *Known / Needs review* tracking.
- **Light & Dark Theme:** Deep Obsidian (`#09090B`) + Electric Yellow (`#FACC15`) dark theme and warm off-white (`#F8F8F7`) + gold (`#EAB308`) light theme.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript 6, Tailwind CSS v4, `framer-motion`, React Router v7, TanStack Query v5, React Hook Form v7, Zod v4, Lucide Icons |
| Backend / BaaS | Supabase Auth, PostgreSQL, `pgvector` (HNSW cosine index), Private Storage, Deno Edge Functions |
| Background Jobs | Inngest v3 + standalone Node.js/TypeScript worker (`node:http`, no Express) |
| AI & Extraction | Gemini API (`gemini-3.5-flash-lite` & `gemini-embedding-001`), LangChain `@langchain/textsplitters`, Tavily Extract & Search APIs, `unpdf`, `youtube-transcript` |
| Deployment | Vercel (`learn-lm.vercel.app`), Supabase (DB, Auth, Storage, Edge Functions), Render (`learnlm.onrender.com` worker), Inngest Cloud |

---

## Architecture Overview

```mermaid
flowchart LR
  User["Browser (React + Vite)"] -->|"JWT + RLS"| SupaDB["Supabase Postgres + pgvector + Storage"]
  User -->|"JWT"| EFProcess["Edge Fn: process-source"]
  User -->|"JWT"| EFChat["Edge Fn: chat"]
  User -->|"JWT"| EFStudy["Edge Fns: generate-quiz / get-quiz / submit-quiz / generate-flashcards"]

  EFProcess -->|"learnlm/source.process"| Inngest["Inngest"]
  Inngest --> Worker["Node.js Worker (/api/inngest)"]
  Worker -->|"service_role"| SupaDB
  Worker -->|"Extract"| TavilyExtract["Tavily Extract API"]
  Worker -->|"Embed (768-dim)"| Gemini["Gemini API"]

  EFChat -->|"match_source_chunks (RLS)"| SupaDB
  EFChat -->|"Search (temp, no DB)"| TavilySearch["Tavily Search API"]
  EFChat -->|"Generate answer"| Gemini

  EFStudy -->|"RLS check + service_role write"| SupaDB
  EFStudy -->|"Structured JSON"| Gemini
```

### How Document Ingestion Works
1. The frontend uploads a file (`user-id/notebook-id/source-id/original.<ext>`) to private Storage or inserts a URL source row with `status = 'queued'`.
2. It calls the `process-source` Edge Function with `{ sourceId }`. The function verifies ownership via RLS and sends `learnlm/source.process` to Inngest.
3. The standalone worker downloads the file (or fetches the YouTube transcript / Tavily Extract content with SSRF checks), verifies file bytes, splits text with LangChain while keeping PDF page numbers and transcript timestamps, generates 768-dim L2-normalized Gemini embeddings, replaces chunks atomically via `replace_source_chunks` (falling back to batched replacement if `007` isn't applied), and updates `status` to `ready` (or a safe `failed` message).

### How RAG & Web Search Work
- **Notebook Mode:** Embeds the question (`RETRIEVAL_QUERY`), calls the `SECURITY INVOKER` RPC `match_source_chunks` (top 5, `status = 'ready'` only, RLS enforced), builds numbered `[1]` blocks via `context-builder.ts`, generates a grounded answer via `answer-generator.ts`, and validates every returned citation marker against real chunks.
- **Web Search Mode:** Calls Tavily Search (`web-search.ts`, max 5 results, 12s timeout, zero DB writes or Inngest events), formats `[W1]` blocks, and reuses the same `answer-generator.ts`.
- **Combined Mode:** Runs notebook retrieval and Tavily Search in parallel and returns separate `citations` (`[1]`) and `webCitations` (`[W1]`).

---

## Database Schema & Security

Migrations live in [`supabase/migrations/`](./supabase/migrations/) (`001`–`009`):
- `001`–`003`: `profiles`, `notebooks`, `sources`, RLS policies, and `handle_new_user()` signup trigger.
- `004`: Private `learnlm-sources` Storage bucket RLS policies (`INSERT`, `SELECT`, `DELETE` scoped to `auth.uid()` and owned `notebook_id`).
- `005`: Corrective migration removing client `UPDATE` on `sources` and tightening `INSERT` checks so browsers cannot spoof `status`, `error_message`, or `storage_path`.
- `006`–`007`: `pgvector` extension, `source_chunks` (`vector(768)`, HNSW cosine index, read-only RLS for owners), revoked client writes, and `service_role`-only `replace_source_chunks` RPC.
- `008`: `match_source_chunks` (`SECURITY INVOKER`, clamped `1..20`, `ready` sources only, omits `embedding`).
- `009`: `quiz_sets`, `quiz_questions`, `flashcard_sets`, `flashcards`. Direct client access to `quiz_questions` is **completely revoked** (`REVOKE ALL` + zero policies) so `correct_answer` and `explanation` never leak before `submit-quiz`.

Additional safeguards:
- `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `TAVILY_API_KEY` never enter frontend code or `VITE_*` variables.
- Prompt-injection fencing wraps retrieved notebook chunks, web snippets, and sanitized user topics as untrusted data.
- Safe `http:`/`https:` URL checks prevent `javascript:` links across citations, web cards, and source rows.
- `AuthContext` clears the TanStack Query cache on both `signOut()` and `SIGNED_OUT`.

---

## Project Layout

```text
learnlm/
├── docs/                  # Architecture, AI pipeline, DB schema & progress tracker
├── public/                # Static favicon
├── src/
│   ├── components/        # AppLayout, LearnLMLogo, Modal, ThemeToggle
│   ├── features/          # auth, notebooks, sources, chat, quizzes, flashcards
│   ├── hooks/             # useTheme
│   ├── lib/               # queryClient & Supabase browser client
│   └── utils/             # edgeFunctionError, formatDate, safeUrl
├── supabase/
│   ├── functions/         # chat, process-source, generate-quiz, get-quiz, submit-quiz, generate-flashcards, _shared/
│   └── migrations/        # SQL migrations 001–009
├── worker/                # Standalone Node.js + TypeScript + Inngest worker
├── .env.example
├── vercel.json            # SPA rewrite for React Router on Vercel
└── package.json
```

---

## Environment Variables

**Frontend (`.env` — copy from [`.env.example`](./.env.example)):**
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

**Worker (`worker/.env` — copy from [`worker/.env.example`](./worker/.env.example)):**
- `PORT` (defaults to `3001`; auto-injected by Railway/Render)
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`
- `TAVILY_API_KEY` (optional for non-web sources; required for webpage URL extraction)
- `INNGEST_EVENT_KEY` / `INNGEST_SIGNING_KEY` (required for Inngest Cloud production)

**Supabase Edge Function Secrets (`supabase secrets set`):**
- `GEMINI_API_KEY` (for `chat`, `generate-quiz`, `generate-flashcards`)
- `TAVILY_API_KEY` (for `chat` Web Search & Combined modes)
- `INNGEST_EVENT_KEY` (for `process-source` in production; for local dev set `INNGEST_BASE_URL`)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` are auto-provided by Supabase.

*(Never commit `.env` or `worker/.env`, and never put backend keys in Vercel.)*

---

## Local Setup & Running

1. **Frontend:**
   ```bash
   cp .env.example .env
   npm install
   npm run dev
   ```
2. **Worker:**
   ```bash
   cd worker
   cp .env.example .env
   npm install
   npm run dev
   ```
3. **Inngest Dev Server:**
   ```bash
   npx inngest-cli@latest dev -u http://localhost:3001/api/inngest
   ```
4. **Build, Lint & Worker Tests:**
   ```bash
   npm run build
   npm run lint
   cd worker && npm run typecheck && npm run build && node --test dist/tests/pipeline.test.js
   ```
5. **SQL Migrations:** Ensure `001`–`009` are applied in Supabase SQL Editor (especially `005`, `007`, and `009`).

---

## Production Deployment

1. **GitHub:** Verify `.gitignore` keeps `.env` and `worker/.env` untracked, then commit and push.
2. **Vercel (Frontend):**
   - Root directory: `.` (or `learnlm` if parent folder is repo root).
   - Build command: `npm run build` | Output directory: `dist`.
   - Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
   - [`vercel.json`](./vercel.json) handles SPA fallback routing automatically.
3. **Supabase Production Config:**
   - Ensure migrations `005`, `007`, and `009` are applied.
   - Under **Authentication → URL Configuration**, set **Site URL** to your Vercel URL and add `https://<your-app>.vercel.app/**` to **Redirect URLs**.
   - Verify Edge Function secrets (`GEMINI_API_KEY`, `TAVILY_API_KEY`, production `INNGEST_EVENT_KEY`) and ensure the latest `chat` function is deployed (unchanged functions do not need redeploying).
4. **Railway / Render (Worker):**
   - Root directory: `worker` (or `learnlm/worker`).
   - Build command: `npm install && npm run build` | Start command: `npm start`.
   - Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `TAVILY_API_KEY`, `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`.
   - Verify `GET /health` returns `{"status":"ok","service":"learnlm-worker"}`.
5. **Inngest Cloud:** Sync `https://<your-worker-url>/api/inngest` and copy the production Event Key and Signing Key to Supabase and Railway/Render.

---

## Demo Walkthrough

1. Sign up (or log in) and create a notebook on `/dashboard`.
2. Open the notebook, upload a PDF (or add a YouTube/web link), and watch the status move `Queued → Processing → Ready`.
3. Ask a question in **Notebook** mode and inspect the clickable citation badges.
4. Switch to **Web Search** and **Combined** modes to compare live web cards (`[W1]`) against notebook chunks (`[1]`).
5. Click **Generate Quiz** in **Study Tools**, complete the quiz, submit for server-side grading, and review explanations.
6. Click **Generate Flashcards**, flip through cards, shuffle, and reopen saved decks after refreshing.

---

## Known Limitations

- Source selection checkboxes in the Sources panel are currently **visual only** (labeled in the UI); chat, quizzes, and flashcards query all `ready` sources in the notebook.
- Chat history and flashcard *Known / Needs review* statuses live in local React session state (not persisted to Postgres).
- **Study Guide** in the Study Tools panel is marked *Coming soon*.
- Live Web Search results are temporary and cannot yet be saved as permanent notebook sources.
- `worker/package.json` does not define a `test` npm script yet (run `node --test dist/tests/pipeline.test.js` after `npm run build`).
- Single Vite JS bundle is ~`990 kB` after adding `framer-motion` (route-level code splitting is optional future polish).

---

## More Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [Project Progress](./docs/PROJECT_PROGRESS.md)
- [AI & Ingestion Pipeline](./docs/AI_PIPELINE.md)
- [Database & Storage Schema](./docs/DATABASE_SCHEMA.md)
