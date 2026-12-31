# LearnLM Project Progress Tracker

> **Purpose:** Honest living tracker of what is implemented in code, verified locally, deployed live, and still pending QA.

## Status Key

| Label | Meaning |
| --- | --- |
| `COMPLETE` | Implemented in code and verified locally or live. Notes call out any remaining QA. |
| `IN PROGRESS` | Code is implemented/deployed, with specific remote verification or polish items still open. |
| `PLANNED` | Not built yet. |

---

## Overall Summary

| Phase | Name | Status |
| --- | --- | --- |
| Day 1 | Foundation, Auth, Core Schema, RLS & Signup Trigger | `COMPLETE` |
| Day 2 | Notebook Management & Dashboard CRUD | `COMPLETE` *(live on Vercel; two-user RLS QA pending)* |
| Day 3 | Source Management & Private Supabase Storage | `COMPLETE` *(confirm migration `005` applied remotely)* |
| UI Polish | Light/Dark Theme, Branding & 3-Panel Workspace | `COMPLETE` |
| Day 4 | Ingestion Worker, LangChain Chunking & Embeddings | `COMPLETE` *(connected live on Render + Inngest Cloud; re-test 41-page PDF after 429 `retryDelay` fix)* |
| Day 5 | RAG Chatbot, Citations & Tavily Web Search Modes | `IN PROGRESS` *(Notebook live verified; confirm latest `chat` + `TAVILY_API_KEY` deployed)* |
| Day 6 | AI Quiz & Flashcard Generation | `COMPLETE` *(live Saved Quizzes visible on Vercel; two-user & answer-key QA pending)* |
| Day 7 | Audit, Docs, Deployment & Production Prep | `IN PROGRESS` *(Vercel, Render, Inngest Cloud, and Edge Functions live; final E2E + two-user QA pending)* |
| Landing Page | Public `/` Showcase (`framer-motion`, Obsidian/Gold) | `COMPLETE` *(built & linted; visual QA on live dark/light/mobile pending)* |

---

## Live Deployment Snapshot

- **Frontend (Vercel):** `https://learn-lm.vercel.app` (SPA rewrites via [`vercel.json`](../vercel.json))
- **Ingestion Worker (Render):** `https://learnlm.onrender.com` (`/health` confirmed `{"status":"ok","service":"learnlm-worker"}`)
- **Inngest Cloud (Production):** Synced at `/api/inngest` (`2` registered handlers: `process-source` + automatic `(failure)` handler)
- **Supabase:** Auth, Postgres + `pgvector`, private Storage (`learnlm-sources`), and 6 Edge Functions (`process-source`, `chat`, `generate-quiz`, `get-quiz`, `submit-quiz`, `generate-flashcards`)

---

## Open Verification Items

- [ ] Confirm migrations `005_restrict_source_updates.sql` and `007_source_processing_metadata.sql` are applied in Supabase SQL Editor (`008` and `009` are already working live).
- [ ] Confirm `TAVILY_API_KEY` is set in Supabase Edge Function secrets and the latest `chat` function (with `web` / `combined` modes) is deployed.
- [ ] Retry the 41-page PDF on Render to confirm the Gemini Free Tier `429 retryDelay` handling finishes cleanly (`status = 'ready'`).
- [ ] Verify the new `/` landing page visually in dark mode, light mode, and mobile widths.
- [ ] Run two-user cross-account RLS isolation tests across notebooks, sources, Storage, `source_chunks`, `quiz_sets`, `quiz_questions`, `flashcard_sets`, and `flashcards`.

## Local Checks Verified

- Frontend `npm run build` (`tsc -b && vite build`) & `npm run lint` (`eslint .`) — passing (`0` errors, `0` warnings).
- Worker `npm run typecheck`, `npm run build`, and `node --test dist/tests/pipeline.test.js` — `11/11` tests passing.
- Production bundle secret scan (`dist/assets/*.js`) — `0` hits for `TAVILY_API_KEY`, `GEMINI_API_KEY`, `SERVICE_ROLE_KEY`.
- `.gitignore` verified via `git check-ignore -v .env worker/.env` — both ignored.

## Planned / Future Enhancements

- [ ] Wire `SourcesPanel` checkboxes to filter chat, quiz, and flashcard retrieval (currently labeled `visual only`).
- [ ] Implement **Study Guide** in `StudyToolsPanel`.
- [ ] Persist chat history and flashcard *Known / Needs review* status in Postgres.
- [ ] Add optional "Save as source" button for Tavily web search results.
- [ ] Route-level code splitting to reduce the main Vite bundle (~`990 kB` after adding `framer-motion`).
- [ ] Move very large PDF embedding batches (`200+` chunks) into separate Inngest `step.sleep` steps if staying on Gemini Free Tier.
