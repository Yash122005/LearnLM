# LearnLM Project Progress Tracker

> **Purpose:** Honest living tracker of what is implemented in code, what is verified locally, and what still requires live/production QA.

## Status Key

| Label | Meaning |
| --- | --- |
| `COMPLETE` | Implemented in code and verified locally via build/lint/tests (live notes called out explicitly). |
| `IN PROGRESS` | Code is implemented, with remote migration/deploy/live QA items still open. |
| `PLANNED` | Not implemented yet. |

---

## Overall Summary

| Phase | Name | Status |
| --- | --- | --- |
| Day 1 | Foundation, Auth, Core Schema, RLS & Signup Trigger | `COMPLETE` *(confirm live Auth redirect URLs in prod)* |
| Day 2 | Notebook Management & Dashboard CRUD | `COMPLETE` *(two-user RLS QA pending)* |
| Day 3 | Source Management & Private Supabase Storage | `IN PROGRESS` *(confirm migration `005` applied remotely)* |
| UI Polish | Light/Dark Theme, Branding & 3-Panel Workspace | `COMPLETE` |
| Day 4 | Ingestion Worker, LangChain Chunking & Embeddings | `COMPLETE` *(live verified on PDF; confirm `007` & cloud worker deploy)* |
| Day 5 | RAG Chatbot, Citations & Tavily Web Search Modes | `IN PROGRESS` *(Notebook live verified; confirm latest `chat` + `TAVILY_API_KEY` deployed)* |
| Day 6 | AI Quiz & Flashcard Generation | `IN PROGRESS` *(code complete & built; confirm `009` + live E2E QA)* |
| Day 7 | Testing, Security Audit, Docs & Deployment Prep | `IN PROGRESS` *(local checks/docs/configs done; production deploy & live E2E QA pending)* |

---

## Key Open Items Before Declaring Production-Ready

- [ ] Confirm migrations `005_restrict_source_updates.sql`, `007_source_processing_metadata.sql`, and `009_quizzes_and_flashcards.sql` are applied in Supabase SQL Editor.
- [ ] Confirm `TAVILY_API_KEY` is set in Supabase Edge Function secrets and the latest `chat` function (with `web` / `combined` modes) is deployed.
- [ ] Push final commits to GitHub, deploy frontend on Vercel (`vercel.json` ready), update Supabase Auth Site URL & Redirect URLs, deploy `worker/` on Railway/Render (`worker/.env.example` ready), and sync `/api/inngest` with Inngest Cloud.
- [ ] Execute full live E2E test checklist (including two-user cross-account RLS isolation for notebooks, sources, Storage, `source_chunks`, `quiz_sets`, `quiz_questions`, `flashcard_sets`, and `flashcards`).

## Verification Snapshot (Local)

- Frontend `npm run build` (`tsc -b && vite build`) & `npm run lint` (`eslint .`) — passing (re-verified in Day 7).
- Worker `npm run typecheck`, `npm run build`, and `node --test dist/tests/pipeline.test.js` — `11/11` tests passing.
- Bundle secret scan (`dist/assets/*.js`) — `0` hits for `TAVILY_API_KEY`, `GEMINI_API_KEY`, `SERVICE_ROLE_KEY`.
- `.gitignore` verified via `git check-ignore -v .env worker/.env` — both ignored.
- Deno CLI / `supabase` CLI are not installed inside this sandbox, so Edge Function Deno typecheck and remote tests must be run from a configured developer terminal.

## Planned / Future Enhancements

- [ ] Wire `SourcesPanel` selection checkboxes to filter chat, quiz, and flashcard retrieval (currently labeled `visual only`).
- [ ] Implement **Study Guide** in `StudyToolsPanel`.
- [ ] Persist chat history and flashcard review progress in Postgres.
- [ ] Add optional "Save as source" action for Tavily web search results.
- [ ] Add route-level code splitting to address the Vite >500 kB chunk advisory.
- [ ] Update `docs/ARCHITECTURE.md`, `docs/AI_PIPELINE.md`, and `docs/DATABASE_SCHEMA.md` if full deep-dive doc parity is desired.
