export interface MarqueeCardItem {
  id: string;
  engine: string;
  modeLabel: string;
  prompt: string;
  answerBefore: string;
  highlight: string;
  answerAfter: string;
  citationLabel: string;
  statusText: string;
  statusTone: "success" | "warning" | "tool";
  meta: string;
  tintClass: string;
}

export const MARQUEE_CARDS: MarqueeCardItem[] = [
  {
    id: "nb-pdf",
    engine: "Notebook · PDF",
    modeLabel: "RAG",
    prompt: "What split did Phase 2 use?",
    answerBefore: "Phase 2 adopted the standard inter-patient protocol, training on 22 records in ",
    highlight: "DS1 (51,000 beats)",
    answerAfter: " and testing once on 22 unseen records in DS2.",
    citationLabel: "1  ECG_Report.pdf · p. 11",
    statusText: "Grounded in ready source",
    statusTone: "success",
    meta: "Today",
    tintClass: "bg-primary/15 text-accent",
  },
  {
    id: "web-tavily",
    engine: "Web Search",
    modeLabel: "Tavily",
    prompt: "Latest pgvector HNSW guidance?",
    answerBefore: "pgvector HNSW indexes provide fast approximate cosine search with ",
    highlight: "zero separate vector DB",
    answerAfter: " required when hosted inside PostgreSQL.",
    citationLabel: "W1  github.com/pgvector/pgvector",
    statusText: "Live web card (not ingested)",
    statusTone: "tool",
    meta: "Live",
    tintClass: "bg-tool/15 text-tool",
  },
  {
    id: "combined",
    engine: "Combined Mode",
    modeLabel: "RAG + Web",
    prompt: "Compare notes with current docs",
    answerBefore: "Your notes specify 768-dim truncated vectors [1], and web docs confirm ",
    highlight: "L2 normalization improves cosine",
    answerAfter: " accuracy after truncation [W1].",
    citationLabel: "1  notes.txt  ·  W1  ai.google.dev",
    statusText: "Notebook & web separated",
    statusTone: "success",
    meta: "Verified",
    tintClass: "bg-success/15 text-success",
  },
  {
    id: "youtube",
    engine: "YouTube Source",
    modeLabel: "Timestamp",
    prompt: "Where is backprop explained?",
    answerBefore: "The chain rule walkthrough starts right after the forward pass at ",
    highlight: "14:22 – 17:05",
    answerAfter: ", showing how gradients flow backward layer by layer.",
    citationLabel: "2  Neural_Nets_Lecture · 14:22",
    statusText: "Timestamp preserved",
    statusTone: "success",
    meta: "Indexed",
    tintClass: "bg-error/15 text-error",
  },
  {
    id: "quiz",
    engine: "Quiz Generator",
    modeLabel: "Server-graded",
    prompt: "Hard MCQ · 10 questions",
    answerBefore: "Answer keys stay revoked from the browser until you click Submit. ",
    highlight: "Score: 9 / 10 (90%)",
    answerAfter: " calculated strictly inside submit-quiz.",
    citationLabel: "submit-quiz · RLS verified",
    statusText: "No answer key leak",
    statusTone: "success",
    meta: "Day 6",
    tintClass: "bg-primary/15 text-accent",
  },
  {
    id: "flashcards",
    engine: "Flashcards",
    modeLabel: "3D Flip",
    prompt: "Why use SECURITY INVOKER?",
    answerBefore: "So PostgreSQL evaluates ",
    highlight: "existing RLS policies",
    answerAfter: " for the signed-in caller during vector similarity search.",
    citationLabel: "Card 4 / 10 · Medium",
    statusText: "Saved in flashcard_sets",
    statusTone: "warning",
    meta: "Deck",
    tintClass: "bg-warning/15 text-warning",
  },
];

export interface ArchitectureLayer {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  detail: string;
  tags: string[];
}

export const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    id: "sources",
    step: "01",
    title: "Private Sources",
    subtitle: "PDF · TXT · VTT · YouTube · Web",
    detail:
      "Files land in a private Supabase Storage bucket scoped to user-id/notebook-id/source-id with 60-second signed preview URLs.",
    tags: ["learnlm-sources", "10 MB max", "Signed URLs"],
  },
  {
    id: "worker",
    step: "02",
    title: "Worker & Embeddings",
    subtitle: "Inngest · LangChain · Gemini",
    detail:
      "Standalone Node.js worker verifies file bytes, blocks SSRF URLs, splits with LangChain while keeping page & timestamp metadata, and embeds 768-dim vectors.",
    tags: ["No Express", "Concurrency 1", "429 retryDelay"],
  },
  {
    id: "rag",
    step: "03",
    title: "pgvector RAG + Web",
    subtitle: "match_source_chunks · Tavily",
    detail:
      "Semantic cosine search runs under SECURITY INVOKER + RLS. Live Tavily Search stays temporary in memory with [W1] cards separated from [1] chunks.",
    tags: ["HNSW index", "Notebook / Web / Combined", "No DB bloat"],
  },
  {
    id: "study",
    step: "04",
    title: "Study Tools",
    subtitle: "Quizzes · Flashcards",
    detail:
      "Gemini generates structured JSON validated with Zod. Quiz answer keys stay completely revoked from browser reads and are graded server-side.",
    tags: ["MCQ & T/F", "submit-quiz", "3D flip decks"],
  },
];

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FaqGroup {
  title: string;
  items: FaqItem[];
}

export const FAQ_GROUPS: FaqGroup[] = [
  {
    title: "Getting started",
    items: [
      {
        id: "gs-1",
        question: "What file types and links can I add to a notebook?",
        answer:
          "You can upload PDF, TXT, and VTT subtitle files (up to 10 MB each) into private storage, or save YouTube video links and webpage URLs. Every source is processed in the background into searchable chunks.",
      },
      {
        id: "gs-2",
        question: "Do I need to install anything to study?",
        answer:
          "No. Sign up in the browser, create a notebook, drop in your study material, and start chatting or generating quizzes and flashcards as soon as a source shows Ready.",
      },
      {
        id: "gs-3",
        question: "Does LearnLM work in both dark and light mode?",
        answer:
          "Yes. Every page — from this landing page to the 3-panel notebook workspace — shares LearnLM's Obsidian dark theme and warm off-white light theme with high-contrast Electric Yellow / Gold actions.",
      },
    ],
  },
  {
    title: "How LearnLM works",
    items: [
      {
        id: "hw-1",
        question: "How are Notebook, Web Search, and Combined chat modes different?",
        answer:
          "Notebook mode searches only your ready sources with [1] citations. Web Search calls the Tavily Search API for live results ([W1]) without saving or embedding them. Combined mode runs both in parallel and clearly labels each source type.",
      },
      {
        id: "hw-2",
        question: "Why does document processing happen in the background with Inngest?",
        answer:
          "Extracting PDFs, splitting text, and generating 768-dim embeddings takes longer than a normal HTTP click. Running it durably through Inngest and a standalone Node.js worker adds per-source concurrency control, retries, and clean status tracking.",
      },
      {
        id: "hw-3",
        question: "Can the AI invent citations or fake page numbers?",
        answer:
          "No. Every citation number ([1], [W1]) is validated strictly against the backend's retrieved chunk or Tavily result lookup list. Unknown or hallucinated tags are dropped before reaching the UI.",
      },
    ],
  },
  {
    title: "Security & privacy",
    items: [
      {
        id: "sp-1",
        question: "Are my uploaded PDFs public?",
        answer:
          "Never. Uploads live in a private Supabase Storage bucket scoped to your user ID and owned notebook ID. Preview links are short-lived 60-second signed URLs, and Row Level Security protects every table.",
      },
      {
        id: "sp-2",
        question: "Can someone inspect quiz answers in DevTools before submitting?",
        answer:
          "No. Direct client access to public.quiz_questions is completely revoked in PostgreSQL. generate-quiz and get-quiz never select or return correct_answer or explanation — only submit-quiz reads and grades them server-side.",
      },
      {
        id: "sp-3",
        question: "Are any Gemini, Tavily, or service-role keys exposed to the browser?",
        answer:
          "No. Only VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY exist in the frontend bundle. All AI, Tavily, and service-role credentials stay strictly inside Supabase Edge Functions and the standalone worker.",
      },
    ],
  },
];
