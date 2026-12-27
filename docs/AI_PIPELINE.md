# LearnLM AI & Ingestion Pipeline

> **Easy summary:** This document explains how a raw learning source (PDF, TXT, VTT, YouTube link, or webpage) gets converted into searchable **768-dimension vectors**, and clearly separates **what is already built** from **what is planned for RAG chat**.

Back to: [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) · [PROJECT_PROGRESS.md](./PROJECT_PROGRESS.md)

---

## 1. Pipeline Status at a Glance

| Stage | Status | File |
| --- | --- | --- |
| 1. Trigger via Edge Function | **IMPLEMENTED** *(deployment unverified)* | [supabase/functions/process-source/index.ts](../supabase/functions/process-source/index.ts) |
| 2. Inngest Queue & Orchestration | **IMPLEMENTED** *(live run unverified)* | [process-source.ts](../worker/src/inngest/functions/process-source.ts) |
| 3. Backend Validation & SSRF Checks | **IMPLEMENTED** *(unit tested)* | [file-validation.ts](../worker/src/services/extraction/file-validation.ts), [url-security.ts](../worker/src/utils/url-security.ts) |
| 4. Text Extraction (5 source types) | **IMPLEMENTED** *(TXT/VTT unit tested; live PDF/YT/Web unverified)* | [worker/src/services/extraction/](../worker/src/services/extraction) |
| 5. LangChain Chunking + Metadata | **IMPLEMENTED** *(unit tested)* | [chunker.ts](../worker/src/services/chunking/chunker.ts) |
| 6. Gemini Embeddings (768 dims) | **IMPLEMENTED** *(live API call unverified)* | [gemini-embeddings.ts](../worker/src/services/embeddings/gemini-embeddings.ts) |
| 7. Vector Storage (`pgvector`) | **IMPLEMENTED** *(migration `006` applied; `007` pending)* | [chunks.repository.ts](../worker/src/services/storage/chunks.repository.ts) |
| 8. Similarity Search (`match_source_chunks`) | **PLANNED** | *Not created yet* |
| 9. Context Retrieval & Prompt Building | **PLANNED** | *Not created yet* |
| 10. LLM Answer Generation & Citations | **PLANNED** | *Not created yet* |

---

## 2. Ingestion Flow (Implemented Code)

### Step-by-step in plain English

1. **Source Created:** Browser uploads a file or saves a URL (`status = 'queued'`).
2. **Trigger:** Frontend calls `triggerSourceProcessing(sourceId)` → Edge Function `process-source`.
3. **Security Check (Edge Function):** Verifies user's JWT, accepts **only** `{ sourceId }`, checks ownership via RLS, and dispatches `learnlm/source.process` to Inngest.
4. **Worker Claims Source:** Inngest calls `POST /api/inngest` on [worker/src/index.ts](../worker/src/index.ts). Concurrency is limited to `1` per `sourceId` so duplicate events never clash. Worker fetches authoritative metadata directly from Postgres and sets `status = 'processing'`.
5. **Validate & Extract:**
   - **PDF:** [pdf.extractor.ts](../worker/src/services/extraction/pdf.extractor.ts) — checks `%PDF-` header, extracts text **page by page** via `unpdf`, keeping `pageNumber`. (No OCR for scanned image-only PDFs.)
   - **TXT:** [text.extractor.ts](../worker/src/services/extraction/text.extractor.ts) — rejects null bytes, enforces UTF-8, normalizes line endings, strips control chars.
   - **VTT:** [vtt.extractor.ts](../worker/src/services/extraction/vtt.extractor.ts) — checks `WEBVTT` header, parses cue timestamps (`startSeconds`, `endSeconds`), removes inline tags like `<b>` / `<v Speaker>`.
   - **YouTube:** [youtube.extractor.ts](../worker/src/services/extraction/youtube.extractor.ts) — validates official YouTube domains, extracts 11-char video ID, fetches captions via `youtube-transcript` with timestamps.
   - **Webpage:** [web.extractor.ts](../worker/src/services/extraction/web.extractor.ts) — runs SSRF checks (scheme, credentials, localhost, DNS private IPs), calls **Tavily Extract API**, re-validates returned URL, normalizes text, keeps URL & title.
6. **Chunking (LangChain):** [chunker.ts](../worker/src/services/chunking/chunker.ts) wraps extracted content in LangChain `Document` objects and splits with `RecursiveCharacterTextSplitter`:
   - `chunkSize`: **1000 characters** *(not tokens)*
   - `chunkOverlap`: **150 characters**
   - `separators`: `["\n\n", "\n", " ", ""]` (paragraphs → lines → spaces → characters)
   - **Metadata preserved:**
     - PDF → `pageNumber`, `title`
     - VTT / YouTube → calculates the **actual `[startSeconds, endSeconds]` range** across all transcript cues overlapping the chunk (not just the first cue!)
     - Web → `sourceUrl`, `title`
     - TXT → `title`
7. **Embedding (Gemini):** [gemini-embeddings.ts](../worker/src/services/embeddings/gemini-embeddings.ts) calls `@google/genai` with:
   - Model: **`gemini-embedding-001`**
   - `outputDimensionality`: **`768`** (matches `extensions.vector(768)`)
   - `taskType`: **`RETRIEVAL_DOCUMENT`**
   - Batches of 50 strings; checks every returned vector has 768 finite numbers; **L2-normalizes** vectors for accurate cosine similarity after truncation.
8. **Persist (Idempotent):** [chunks.repository.ts](../worker/src/services/storage/chunks.repository.ts) validates unique `chunkIndex` and vector length, then replaces all chunks for that `source_id` atomically via the `replace_source_chunks()` RPC (migration `007`), or falls back to delete + 100-row batched inserts if `007` isn't applied yet.
9. **Mark Ready / Failed:** Source is set to `status = 'ready'` **only after** all chunks are saved. On permanent errors (`NonRetriableError`) or after 2 retries, `onFailure` saves a safe, user-friendly `error_message` and sets `status = 'failed'`.

> **Smart design note for interviews:** Extraction, chunking, embedding, and persistence currently run inside one durable Inngest step (`extract-chunk-embed-persist`) so raw PDF buffers and huge arrays of 768-float vectors are not serialized into Inngest's step-state payload.

---

## 3. Question-Answering Pipeline (Planned — Not Yet Built)

> This sequence diagram shows **how a user's question WILL travel** once Day 5 (RAG) is implemented. **Only `source_chunks` storage exists today; retrieval, prompting, and LLM answer generation are PLANNED.**

```mermaid
sequenceDiagram
    actor User
    participant UI as Notebook Chat UI (PLANNED)
    participant API as Backend / Edge Function (PLANNED)
    participant Emb as Gemini Embedding API (RETRIEVAL_QUERY - PLANNED)
    participant DB as pgvector source_chunks (TABLE EXISTS)
    participant LLM as Gemini LLM (PLANNED)

    User->>UI: Ask a question about this notebook
    UI->>API: POST question + notebookId + user JWT
    API->>Emb: Embed user question (768 dims, RETRIEVAL_QUERY)
    Emb-->>API: Query vector [768 floats]
    API->>DB: match_source_chunks (RLS-scoped cosine similarity, PLANNED RPC)
    DB-->>API: Top-K relevant chunks + page_number / start_seconds / source_url
    API->>API: Build grounded prompt with chunk context + citation instructions
    API->>LLM: Generate answer from context only
    LLM-->>API: Answer + inline citations
    API-->>UI: Response text + source references
    UI-->>User: Render answer with clickable page/timestamp links
```

---

## 4. What Exists vs What Still Needs Work

### Already Built & Verified Locally
- Worker TypeScript build (`cd worker && npm run build`) passes.
- 11/11 unit tests in [worker/src/tests/pipeline.test.ts](../worker/src/tests/pipeline.test.ts) pass:
  - PDF/TXT/VTT byte validation
  - TXT normalization & VTT timestamp parsing
  - SSRF private-IP, scheme, localhost, credential, and YouTube domain blocking
  - LangChain PDF `pageNumber` preservation, deterministic multi-segment transcript timestamp ranges, and webpage metadata preservation

### Not Yet Verified Live
- Downloading real multi-page PDFs from private Supabase Storage
- Live YouTube transcript fetching & live Tavily webpage extraction
- Live `gemini-embedding-001` API requests and real inserts into `public.source_chunks`
- Deploying and invoking [supabase/functions/process-source/index.ts](../supabase/functions/process-source/index.ts)
- Two-user RLS test verifying User B cannot read User A's `source_chunks`

### Known Simplification Opportunity
- `gemini-embeddings.ts` currently includes a custom retry loop (`MAX_RETRIES = 3`) even though Inngest already retries failed steps (`retries: 2`). Keeping retries only in Inngest is simpler to explain and debug.
- `chunks.repository.ts` keeps a fallback insert path for before migration `007` is applied; once `007` is applied, the RPC path alone is enough.
- `stripControlChars` is duplicated across `pdf.extractor.ts`, `text.extractor.ts`, and `vtt.extractor.ts` and can move to one small shared helper.
