# LearnLM

An AI-powered personal learning workspace inspired by NotebookLM. Built with **React + Vite + TypeScript**, **Tailwind CSS v4**, **Supabase** (Auth, PostgreSQL, `pgvector`, Storage, Edge Functions), **Inngest**, **LangChain text splitters**, **Gemini**, and **Tavily**.

> **Project status:** Auth, notebooks CRUD, source uploads, light/dark theme, and the Day 4 ingestion worker code are implemented. Vector similarity search, RAG chat, quizzes, and flashcards are **planned** next. See [Project Progress](./docs/PROJECT_PROGRESS.md) for the exact status of every feature.

---

## Documentation (Clickable Map)

| Document | What You'll Find Inside |
| --- | --- |
| [Architecture](./docs/ARCHITECTURE.md) | Complete system diagram, clickable file links, module breakdowns, data flows, tech stack, and security boundaries. |
| [Project Progress](./docs/PROJECT_PROGRESS.md) | Honest living tracker (`COMPLETE`, `IN PROGRESS`, `PLANNED`) and task checklist by day. |
| [AI & Ingestion Pipeline](./docs/AI_PIPELINE.md) | How files and links become 768-dim vectors, plus the planned RAG question-answering flow. |
| [Database & Storage Schema](./docs/DATABASE_SCHEMA.md) | ER diagram, tables, indexes, RLS policies, Storage rules, and links to every SQL migration. |

---

## Project Layout

```text
learnlm/
├── docs/                  # Clickable architecture & progress documentation
├── public/                # Static favicon
├── src/                   # React + Vite + TypeScript frontend
│   ├── components/        # Shared layout (AppLayout) & UI primitives
│   ├── features/          # Feature modules: auth, notebooks, sources
│   ├── hooks/             # useTheme (light/dark mode)
│   └── lib/               # Shared QueryClient & frontend Supabase client
├── supabase/
│   ├── functions/         # Edge Function: process-source
│   └── migrations/        # SQL migrations 001–007
└── worker/                # Standalone Node.js + Inngest ingestion worker
```

---

## Local Setup (Quick Start)

1. **Frontend:**
   ```bash
   cp .env.example .env
   # Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY
   npm install
   npm run dev
   ```
2. **Worker (`worker/`):**
   ```bash
   cd worker
   cp .env.example .env
   # Add SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY, and TAVILY_API_KEY
   npm install
   npm run dev
   ```
3. **Inngest Dev Server:**
   ```bash
   npx inngest-cli@latest dev -u http://localhost:3001/api/inngest
   ```
4. **Pending SQL Migrations (apply manually in Supabase SQL Editor):**
   - [supabase/migrations/005_restrict_source_updates.sql](./supabase/migrations/005_restrict_source_updates.sql)
   - [supabase/migrations/007_source_processing_metadata.sql](./supabase/migrations/007_source_processing_metadata.sql)

*(Never put `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `TAVILY_API_KEY` inside the frontend `.env`.)*

---

## Documentation Maintenance Guide

Keep the docs accurate as LearnLM grows:

| When You... | Update These Files |
| --- | --- |
| Add a new module (e.g., `features/chat/`) | Add it to the system diagram, component table, and module list in [ARCHITECTURE.md](./docs/ARCHITECTURE.md), then update [PROJECT_PROGRESS.md](./docs/PROJECT_PROGRESS.md). |
| Modify an existing module's files or flow | Update its file links and Mermaid diagram in [ARCHITECTURE.md](./docs/ARCHITECTURE.md). |
| Add a new SQL migration | Add a row to the migration table, ER diagram, columns, and RLS table in [DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md) (and summary ER in [ARCHITECTURE.md](./docs/ARCHITECTURE.md)). |
| Change an AI pipeline stage (chunking, embeddings, RAG) | Update the pipeline table, steps, and sequence diagram in [AI_PIPELINE.md](./docs/AI_PIPELINE.md). |
| Complete and verify a feature | Flip the task checkbox `[x]` and status label in [PROJECT_PROGRESS.md](./docs/PROJECT_PROGRESS.md) **only after actually testing it**. |

**Golden rule:** Always separate what is **implemented today** from what is **planned**. Never document a planned feature as working.
