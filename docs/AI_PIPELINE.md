# LearnLM AI, RAG & Ingestion Pipeline

> **Easy summary:** This document covers **all three AI pipelines** actually implemented in LearnLM today:
> 1. **Ingestion Pipeline** (Inngest + Node.js worker → 768-dim vectors in `pgvector`)
> 2. **Grounded Chat Pipeline** (`Notebook`, `Web Search`, and `Combined` modes with citation checks)
> 3. **Study Material Generation Pipeline** (Quizzes with server-side grading & Flashcards)

Back to: [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) · [PROJECT_PROGRESS.md](./PROJECT_PROGRESS.md)

---

## 1. Pipeline Status at a Glance

| Stage | Status | File |
| --- | --- | --- |
| 1. Trigger via Edge Function | **IMPLEMENTED** | [supabase/functions/process-source/index.ts](../supabase/functions/process-source/index.ts) |
| 2. Inngest Cloud + Worker Orchestration | **IMPLEMENTED** *(live connected on Render)* | [worker/src/index.ts](../worker/src/index.ts), [process-source.ts](../worker/src/inngest/functions/process-source.ts) |
| 3. File Byte Validation & SSRF Checks | **IMPLEMENTED** *(unit tested)* | [file-validation.ts](../worker/src/services/extraction/file-validation.ts), [url-security.ts](../worker/src/utils/url-security.ts) |
| 4. Text Extraction (5 source types) | **IMPLEMENTED** | [worker/src/services/extraction/](../worker/src/services/extraction) |
| 5. LangChain Chunking + Metadata | **IMPLEMENTED** *(unit tested)* | [chunker.ts](../worker/src/services/chunking/chunker.ts) |
| 6. Gemini Embeddings (768d + 429 `retryDelay`) | **IMPLEMENTED** | [gemini-embeddings.ts](../worker/src/services/embeddings/gemini-embeddings.ts) |
| 7. Vector Storage (`pgvector`) | **IMPLEMENTED** | [chunks.repository.ts](../worker/src/services/storage/chunks.repository.ts) |
| 8. Similarity Search (`match_source_chunks`) | **IMPLEMENTED** *(live verified)* | [008_match_source_chunks.sql](../supabase/migrations/008_match_source_chunks.sql), [semantic-search.ts](../supabase/functions/_shared/rag/semantic-search.ts) |
| 9. Live Web Search (Tavily Search API) | **IMPLEMENTED** | [web-search.ts](../supabase/functions/_shared/rag/web-search.ts) |
| 10. Context Building & Answer Generation | **IMPLEMENTED** | [context-builder.ts](../supabase/functions/_shared/rag/context-builder.ts), [answer-generator.ts](../supabase/functions/_shared/rag/answer-generator.ts), [chat/index.ts](../supabase/functions/chat/index.ts) |
| 11. Study Chunk Sampling (`topic` vs broad) | **IMPLEMENTED** | [study-chunks.ts](../supabase/functions/_shared/rag/study-chunks.ts) |
| 12. Quiz & Flashcard Generation + Grading | **IMPLEMENTED** | [generate-quiz](../supabase/functions/generate-quiz/index.ts), [get-quiz](../supabase/functions/get-quiz/index.ts), [submit-quiz](../supabase/functions/submit-quiz/index.ts), [generate-flashcards](../supabase/functions/generate-flashcards/index.ts) |

---

## 2. Ingestion Pipeline (Permanent Sources)

1. **Source Saved (`queued`):** Frontend uploads a file to private `learnlm-sources` (`user-id/notebook-id/source-id/original.<ext>`) or saves a URL row in `public.sources`.
2. **Edge Function Trigger:** `process-source` verifies caller JWT, accepts **only** `{ sourceId }`, checks ownership via RLS, and dispatches `learnlm/source.process` to Inngest Cloud (`https://inn.gs/e/<INNGEST_EVENT_KEY>` when `INNGEST_BASE_URL` is unset).
3. **Inngest → Render Worker:** Inngest calls `POST /api/inngest` with `INNGEST_SIGNING_KEY`. Concurrency is capped at `1` per `sourceId`; retries are bounded to `2`. Inngest automatically registers `onFailure` as a second `(failure)` handler (`inngest/function.failed`).
4. **3 Durable Steps:**
   - `load-and-claim-source`: fetches authoritative source metadata via `service_role` and marks `status = 'processing'`.
   - `extract-chunk-embed-persist`: kept in one step so raw PDF bytes and 768-float vectors are not serialized into Inngest step payloads.
   - `mark-source-ready`: marks `status = 'ready'` only after every chunk and vector is stored.
5. **Extraction (5 formats):**
   - **PDF** ([pdf.extractor.ts](../worker/src/services/extraction/pdf.extractor.ts)): verifies `%PDF-` magic bytes, extracts page-by-page via `unpdf` preserving `pageNumber` (no OCR for image-only scans).
   - **TXT** ([text.extractor.ts](../worker/src/services/extraction/text.extractor.ts)): rejects null bytes, enforces UTF-8, normalizes line endings, strips control chars.
   - **VTT** ([vtt.extractor.ts](../worker/src/services/extraction/vtt.extractor.ts)): requires `WEBVTT` header, preserves `startSeconds`/`endSeconds`, removes inline tags.
   - **YouTube** ([youtube.extractor.ts](../worker/src/services/extraction/youtube.extractor.ts)): validates YouTube domain + 11-char ID, fetches timestamped captions via `youtube-transcript`.
   - **Webpage** ([web.extractor.ts](../worker/src/services/extraction/web.extractor.ts)): runs SSRF validation (`url-security.ts`), calls **Tavily Extract API** (`/extract`), re-validates final URL, preserves URL & title.
6. **LangChain Chunking** ([chunker.ts](../worker/src/services/chunking/chunker.ts)):
   - `RecursiveCharacterTextSplitter` with `chunkSize: 1000` characters, `chunkOverlap: 150`, separators `["\n\n", "\n", " ", ""]`.
   - Preserves PDF `pageNumber`, multi-segment transcript `[startSeconds, endSeconds]`, and webpage `sourceUrl`/`title`.
7. **Gemini Embeddings** ([gemini-embeddings.ts](../worker/src/services/embeddings/gemini-embeddings.ts)):
   - Model: **`gemini-embedding-001`**, `outputDimensionality: 768`, `taskType: "RETRIEVAL_DOCUMENT"`.
   - Sequential batches of `50`, validates finite 768-dim arrays, **L2-normalizes** truncated vectors for accurate cosine similarity.
   - **Free-tier `429` protection:** parses Gemini's exact `retryDelay` (e.g. `"53s"`) and sleeps `retryDelay + 2s` (fallback `60s`, hard cap `75s` so daily quotas fail fast instead of hanging HTTP). After 3 exhausted `429` attempts, throws `NonRetriableError`-mapped `IngestionError` with a clear quota message to prevent retry storms.
8. **Idempotent Persistence** ([chunks.repository.ts](../worker/src/services/storage/chunks.repository.ts)): tries atomic `replace_source_chunks()` RPC (migration `007`); falls back to delete + 100-row batched inserts if `007` isn't applied yet.

---

## 3. Chat Pipeline (3 Modes — Reusing One Answer Generator)

```mermaid
sequenceDiagram
    actor User
    participant UI as ChatPanel.tsx
    participant EF as Edge Function: chat
    participant Emb as Gemini Embeddings (RETRIEVAL_QUERY)
    participant DB as pgvector match_source_chunks (RLS)
    participant Tav as Tavily Search API (/search)
    participant LLM as Gemini (gemini-3.5-flash-lite)

    User->>UI: Ask question (mode: notebook | web | combined)
    UI->>EF: POST /functions/v1/chat + JWT
    EF->>EF: Verify JWT + Zod validate + verify notebook ownership

    par When mode is notebook or combined (and >=1 ready source)
        EF->>Emb: Embed question (768d, L2-normalized)
        Emb-->>EF: Query vector
        EF->>DB: match_source_chunks(vector, notebookId, 5)
        DB-->>EF: Top 5 ready chunks (no embeddings returned)
    and When mode is web or combined
        EF->>Tav: POST /search (max 5 results, 12s timeout, no DB writes)
        Tav-->>EF: Deduplicated snippets + URLs
    end

    EF->>LLM: Single generateRagAnswer() with mode-specific rules
    LLM-->>EF: Answer with [1] and/or [W1] markers
    EF->>EF: Validate markers against real lookup arrays (drop fake tags)
    EF-->>UI: { answer, citations, webCitations, mode }
    UI-->>User: Render CitationBadge chips + clickable WebCitationCard links
```

### Important Separation Rules
- **Tavily Extract** (`worker/.../web.extractor.ts`) is **only** for permanent webpage ingestion via Inngest.
- **Tavily Search** (`supabase/functions/_shared/rag/web-search.ts`) is **only** for temporary live chat answers — zero Inngest events, zero embeddings, zero DB writes.
- **Citation separation:** Notebook chunks use `[1]`, `[2]` (`resolveUsedCitations`); web snippets use `[W1]`, `[W2]` (`resolveUsedWebCitations`). Both drop any invented markers (e.g., `[99]`, `[W99]`).
- **Safety:** `chat.service.ts` refuses to mislabel a response if an older deployed `chat` function does not echo the requested `mode`.

---

## 4. Quiz & Flashcard Generation Pipeline

Shared helper [study-chunks.ts](../supabase/functions/_shared/rag/study-chunks.ts) serves both `generate-quiz` and `generate-flashcards`:
- **Topic provided:** calls `retrieveRelevantChunks` with `matchCount = clamp(itemCount + 5, 12, 20)`.
- **No topic (notebook-wide):** scans up to `120` chunks from `ready` sources (omitting `embedding`) via the user-scoped client under RLS and takes up to `24` evenly spaced chunks so generation spans the entire notebook.

Shared flow:
1. `authenticateWithServiceEnv()` ([_shared/auth.ts](../supabase/functions/_shared/auth.ts)) verifies JWT **before** creating `service_role` client.
2. Validates request with Zod v3; verifies notebook ownership and ≥1 `ready` source.
3. Strips `<` and `>` from optional `topic` inside `<user_topic>` and fences `<source_context>` as untrusted data.
4. Calls `gemini-3.5-flash-lite` with `responseMimeType: "application/json"`, `temperature: 0.3`.
5. Strictly validates JSON with Zod (separate schemas for MCQ vs True/False; enforces unique questions/card fronts, exact counts, and `correct_answer ∈ options`).
6. Saves parent + child rows via `service_role` (`user_id` always from verified JWT), rolling back the parent row if child insert fails.
7. For quizzes, `generate-quiz` and `get-quiz` never select or return `correct_answer` or `explanation`; only `submit-quiz` grades and reveals them.

---

## 5. Gemini Models Used (Verified with Project API Key)

| Purpose | Model | Config |
| --- | --- | --- |
| Document & Query Embeddings | `gemini-embedding-001` | `outputDimensionality: 768`, L2-normalized (`RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY`) |
| Chat, Quizzes & Flashcards | `gemini-3.5-flash-lite` | `temperature: 0.2` (chat) / `0.3` + JSON mode (quizzes & flashcards) |

---

## 6. Known Limitations
- Scanned image-only PDFs are not OCR'd (`unpdf` extracts embedded text only).
- Huge PDFs exceeding `200+` chunks on Gemini Free Tier (`100 req/min`) would need multiple minute-long waits; upgrading Gemini billing or moving batches into separate Inngest `step.sleep` steps is the future path.
- Source selection checkboxes in `SourcesPanel` are currently visual only (not passed into retrieval).
- Live Web Search snippets are temporary and cannot yet be saved as permanent notebook sources.
