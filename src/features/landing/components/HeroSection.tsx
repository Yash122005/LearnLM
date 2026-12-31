import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  FileText,
  Globe,
  Layers,
  PlayCircle,
  Search,
  Sparkles,
  Subtitles,
} from "lucide-react";
import { Link } from "react-router-dom";

const TECH_LOGOS = [
  "React 19",
  "Supabase",
  "pgvector",
  "Gemini",
  "Inngest",
  "Tavily",
];

function InlineSourceTile({
  children,
  className,
}: {
  children: React.ReactNode;
  className: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`mx-1 inline-flex h-9 w-9 -translate-y-1 items-center justify-center rounded-xl border border-border shadow-sm align-middle sm:h-11 sm:w-11 sm:rounded-2xl ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Hero section modeled after the Aceternity AI Visibility reference:
 * - Centered tight-tracking display headline with inline source icon tiles
 * - Dual CTA buttons using LearnLM Electric Yellow / Gold primary styling
 * - Full-width 3-pane workspace mockup with live score count-up & SVG line draw
 * - Monochrome "Powered by" tech strip directly below
 */
export function HeroSection() {
  const [score, setScore] = useState(64);

  useEffect(() => {
    const start = 64;
    const end = 86;
    const durationMs = 1300;
    const startedAt = performance.now();
    let frame = 0;

    function tick(now: number) {
      const progress = Math.min((now - startedAt) / durationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setScore(Math.round(start + (end - start) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    }

    const delay = window.setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, 350);

    return () => {
      window.clearTimeout(delay);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section
      id="top"
      className="relative overflow-hidden px-4 pb-16 pt-28 sm:px-6 sm:pt-36 lg:pb-24"
    >
      {/* Restrained ambient gold/yellow glow behind the headline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-16 h-[340px] w-[720px] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]"
      />

      <div className="relative mx-auto max-w-6xl">
        {/* Centered headline + copy + CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="mx-auto max-w-4xl text-center"
        >
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Grounded RAG · Live Web Search · Server-graded Quizzes
          </div>

          <h1
            className="mx-auto max-w-[18ch] font-semibold tracking-[-0.045em] text-foreground [text-wrap:balance]"
            style={{ fontSize: "clamp(2.2rem, 5.2vw, 4.1rem)", lineHeight: 1.05 }}
          >
            Study smarter with
            <InlineSourceTile className="bg-primary/15 text-accent">
              <FileText className="h-5 w-5 sm:h-6 sm:w-6" />
            </InlineSourceTile>
            PDFs,
            <InlineSourceTile className="bg-error/15 text-error">
              <PlayCircle className="h-5 w-5 sm:h-6 sm:w-6" />
            </InlineSourceTile>
            YouTube,
            <InlineSourceTile className="bg-tool/15 text-tool">
              <Globe className="h-5 w-5 sm:h-6 sm:w-6" />
            </InlineSourceTile>
            Web and
            <InlineSourceTile className="bg-success/15 text-success">
              <Sparkles className="h-5 w-5 sm:h-6 sm:w-6" />
            </InlineSourceTile>
            every source you own
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            Upload lecture PDFs, notes, transcripts, or links into a private
            workspace. Ask cited questions across your notebook and the live
            web, then lock concepts in with AI quizzes and 3D flashcards.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/signup"
              className="group relative inline-flex h-11 items-center justify-center gap-2 overflow-hidden rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover"
            >
              Start learning free
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-6 text-sm font-medium text-foreground transition hover:border-border-strong hover:bg-secondary"
            >
              See how it works
              <ArrowRight className="h-4 w-4 text-muted" />
            </a>
          </div>
        </motion.div>

        {/* Full-width 3-pane LearnLM workspace preview mockup */}
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.15, ease: "easeOut" }}
          className="mt-14 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl shadow-black/15 dark:shadow-black/60"
          role="img"
          aria-label="LearnLM 3-panel workspace preview showing indexed sources, readiness score rising from 64 to 86, and a cited AI answer"
        >
          {/* Window chrome */}
          <div className="flex h-10 items-center justify-between border-b border-border bg-secondary px-4">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
              <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
              <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
            </div>
            <span className="text-[11px] font-medium text-muted">
              learn-lm.vercel.app / notebooks / operating-systems
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-medium text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              RLS Active
            </span>
          </div>

          {/* 3-pane inner preview */}
          <div className="grid min-h-[420px] grid-cols-1 lg:grid-cols-[200px_1fr_320px]">
            {/* Left sidebar */}
            <div className="hidden flex-col justify-between border-r border-border bg-secondary/60 p-3 lg:flex">
              <div className="space-y-4">
                <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-soft text-accent">
                    <BookOpen className="h-3.5 w-3.5" />
                  </div>
                  <span className="truncate text-xs font-semibold text-foreground">
                    OS Exam Prep
                  </span>
                </div>

                <div className="space-y-1 text-xs">
                  {[
                    { icon: FileText, label: "Sources (4)", active: true },
                    { icon: Globe, label: "Web Search", active: false },
                    { icon: ClipboardCheck, label: "Quizzes (2)", active: false },
                    { icon: Layers, label: "Flashcards", active: false },
                  ].map(({ icon: Icon, label, active }) => (
                    <div
                      key={label}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${
                        active
                          ? "bg-accent-soft font-medium text-foreground"
                          : "text-muted"
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 ${active ? "text-accent" : ""}`}
                      />
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card p-2.5 text-[10px] text-muted">
                <span className="font-semibold text-foreground">Private bucket</span>
                <p className="mt-0.5">60s signed URLs enabled</p>
              </div>
            </div>

            {/* Center metrics + source table */}
            <div className="border-b border-border p-5 lg:border-b-0 lg:border-r">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs text-muted">
                  <Search className="h-3.5 w-3.5" />
                  <span>Search chunks &amp; prompts</span>
                </div>
                <span className="rounded-full border border-primary/30 bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent">
                  pgvector HNSW · 768d
                </span>
              </div>

              {/* Readiness score + animated SVG line */}
              <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl border border-border bg-secondary/50 p-4 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-medium text-muted">
                    Quiz readiness score
                  </p>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="text-4xl font-semibold tracking-tight tabular-nums text-foreground">
                      {score}%
                    </span>
                    <span className="text-xs font-medium text-success">
                      +22 pts after review
                    </span>
                  </div>
                </div>

                <svg
                  viewBox="0 0 220 64"
                  className="h-14 w-full max-w-[220px] overflow-visible"
                  fill="none"
                >
                  <motion.path
                    d="M4 54 C 42 50, 62 34, 96 36 C 128 38, 152 18, 212 10"
                    stroke="var(--brand-primary)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.25, delay: 0.35, ease: "easeOut" }}
                  />
                  <motion.circle
                    cx="212"
                    cy="10"
                    r="4.5"
                    fill="var(--brand-primary)"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 1.5, duration: 0.25 }}
                  />
                  <motion.circle
                    cx="212"
                    cy="10"
                    r="10"
                    fill="var(--brand-primary)"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: [0.8, 1.35, 0.8], opacity: [0.35, 0.08, 0.35] }}
                    transition={{ delay: 1.55, duration: 2.4, repeat: Infinity }}
                  />
                </svg>
              </div>

              {/* Compact indexed sources table */}
              <div className="mt-5">
                <div className="grid grid-cols-[1fr_72px_72px] gap-2 border-b border-border pb-2 text-[11px] font-medium text-muted">
                  <span>Indexed source</span>
                  <span className="text-right">Status</span>
                  <span className="text-right">Chunks</span>
                </div>
                <div className="divide-y divide-border/70 text-xs">
                  {[
                    {
                      icon: FileText,
                      title: "Deadlocks_Chapter7.pdf",
                      status: "Ready",
                      chunks: "34",
                      tone: "text-success",
                    },
                    {
                      icon: PlayCircle,
                      title: "CPU Scheduling Lecture",
                      status: "Ready",
                      chunks: "22",
                      tone: "text-success",
                    },
                    {
                      icon: Subtitles,
                      title: "Week5_Transcript.vtt",
                      status: "Ready",
                      chunks: "18",
                      tone: "text-success",
                    },
                  ].map((row) => (
                    <div
                      key={row.title}
                      className="grid grid-cols-[1fr_72px_72px] items-center gap-2 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <row.icon className="h-3.5 w-3.5 shrink-0 text-accent" />
                        <span className="truncate font-medium text-foreground">
                          {row.title}
                        </span>
                      </div>
                      <span className={`text-right font-medium ${row.tone}`}>
                        {row.status}
                      </span>
                      <span className="text-right tabular-nums text-muted">
                        {row.chunks}
                      </span>
                    </div>
                  ))}
                  {/* Subtle skeleton rows matching the Aceternity mockup rhythm */}
                  {[0, 1].map((idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-[1fr_72px_72px] items-center gap-2 py-2.5 opacity-45"
                    >
                      <div className="h-2.5 w-3/5 rounded bg-secondary" />
                      <div className="ml-auto h-2.5 w-10 rounded bg-secondary" />
                      <div className="ml-auto h-2.5 w-6 rounded bg-secondary" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right chat preview pane */}
            <div className="flex flex-col justify-between bg-secondary/30 p-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-foreground">
                    Combined Mode
                  </span>
                  <span className="text-muted">Cited · [1] [W1]</span>
                </div>

                <div className="ml-auto max-w-[90%] rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground">
                  What are the four Coffman conditions for deadlock?
                </div>

                <div className="rounded-xl border border-border bg-card p-3 text-xs leading-relaxed text-foreground-secondary">
                  From your PDF, deadlock happens only when{" "}
                  <span className="rounded bg-success/15 px-1 font-medium text-success">
                    all four hold together
                  </span>
                  : mutual exclusion, hold and wait, no preemption, and circular
                  wait <span className="font-semibold text-accent">[1]</span>.
                  Modern OS docs confirm breaking any one prevents deadlock{" "}
                  <span className="font-semibold text-tool">[W1]</span>.
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[10px] font-medium text-foreground">
                    <span className="rounded bg-accent-soft px-1 text-accent">
                      1
                    </span>
                    Deadlocks_Ch7.pdf · p. 14
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[10px] font-medium text-foreground">
                    <span className="rounded bg-tool/15 px-1 text-tool">
                      W1
                    </span>
                    osdev.org
                  </span>
                </div>
              </div>

              <div className="mt-4 border-t border-border pt-3">
                <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                  Next action
                </p>
                <div className="mt-1.5 flex items-center justify-between rounded-lg border border-primary/25 bg-accent-soft px-2.5 py-2 text-[11px]">
                  <span className="font-medium text-foreground">
                    Generate 10-question quiz
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-accent" />
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Tech stack logo strip */}
        <div className="mt-12 text-center">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
            Built with
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            {TECH_LOGOS.map((name) => (
              <span
                key={name}
                className="text-sm font-semibold tracking-tight text-muted transition hover:text-foreground"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
