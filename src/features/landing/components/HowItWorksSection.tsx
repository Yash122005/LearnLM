import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";

const STEP_DURATION_MS = 5500;

const STEPS = [
  {
    number: "01",
    title: "Upload & index",
    description:
      "Add PDFs, TXT, VTT, YouTube links, or web pages. Inngest triggers the worker to extract, chunk, and embed every page.",
  },
  {
    number: "02",
    title: "Ask with citations",
    description:
      "Query your notebook with pgvector cosine search or combine it with live Tavily web results — every claim links back to a source.",
  },
  {
    number: "03",
    title: "Quiz & master",
    description:
      "Generate grounded MCQ / True-False quizzes graded strictly on the server, plus 3D flip flashcard decks for fast review.",
  },
];

function StepMockup({ stepIndex }: { stepIndex: number }) {
  if (stepIndex === 0) {
    return (
      <div className="relative h-full min-h-[340px] p-5 sm:p-6">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">
              Inngest workflow · process-source
            </span>
            <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-medium text-success">
              Concurrency 1
            </span>
          </div>
          <div className="mt-4 space-y-2.5 text-xs">
            {[
              { step: "load-and-claim-source", time: "1.1s" },
              { step: "extract-chunk-embed-persist", time: "6.4s" },
              { step: "mark-source-ready", time: "0.3s" },
            ].map((row) => (
              <div
                key={row.step}
                className="flex items-center justify-between rounded-lg border border-border bg-secondary px-3 py-2"
              >
                <span className="flex items-center gap-2 font-mono text-[11px] text-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                  {row.step}
                </span>
                <span className="tabular-nums text-muted">{row.time}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Floating metadata card */}
        <div className="mt-4 rounded-xl border border-primary/30 bg-card p-4 shadow-xl sm:ml-auto sm:max-w-xs">
          <p className="text-[11px] font-semibold text-accent">
            Preserved chunk metadata
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px]">
            {[
              "page_number: 14",
              "start_seconds: 862",
              "vector(768)",
              "HNSW cosine",
            ].map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-border bg-secondary px-2 py-1 font-mono text-foreground-secondary"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    return (
      <div className="relative h-full min-h-[340px] p-5 sm:p-6">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 text-[11px]">
            <span className="font-semibold text-foreground">
              Semantic retrieval · Top 5 chunks
            </span>
            <span className="text-muted">SECURITY INVOKER</span>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            {[
              { tag: "1", title: "OS_Chapter7.pdf · p. 14", score: "0.89" },
              { tag: "2", title: "OS_Chapter7.pdf · p. 15", score: "0.83" },
              { tag: "W1", title: "tavily · osdev.org", score: "Live" },
            ].map((row) => (
              <div
                key={row.tag}
                className="flex items-center justify-between rounded-lg border border-border bg-secondary px-3 py-2"
              >
                <span className="flex items-center gap-2 text-foreground">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      row.tag.startsWith("W")
                        ? "bg-tool/15 text-tool"
                        : "bg-accent-soft text-accent"
                    }`}
                  >
                    {row.tag}
                  </span>
                  <span className="truncate">{row.title}</span>
                </span>
                <span className="font-mono text-[11px] text-muted">
                  {row.score}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-border bg-card p-4 shadow-xl sm:ml-auto sm:max-w-sm">
          <p className="text-xs leading-relaxed text-foreground-secondary">
            Banker&apos;s algorithm checks whether granting a resource keeps the
            system in a{" "}
            <span className="rounded bg-success/15 px-1 font-medium text-success">
              safe state
            </span>{" "}
            before allocating <span className="font-semibold text-accent">[1]</span>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[340px] p-5 sm:p-6">
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
            <ClipboardCheck className="h-4 w-4 text-accent" />
            Hard MCQ · Question 4 of 10
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-success">
            <ShieldCheck className="h-3.5 w-3.5" />
            Key hidden
          </span>
        </div>
        <p className="mt-3 text-xs font-medium text-foreground">
          Which condition is broken by imposing a strict lock ordering?
        </p>
        <div className="mt-3 space-y-1.5 text-[11px]">
          {[
            { label: "Mutual exclusion", chosen: false },
            { label: "Circular wait", chosen: true },
            { label: "Hold and wait", chosen: false },
          ].map((opt) => (
            <div
              key={opt.label}
              className={`flex items-center justify-between rounded-lg border px-3 py-2 ${
                opt.chosen
                  ? "border-primary bg-accent-soft font-medium text-foreground"
                  : "border-border bg-secondary text-muted"
              }`}
            >
              <span>{opt.label}</span>
              {opt.chosen && <Check className="h-3.5 w-3.5 text-accent" />}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl border border-primary/30 bg-card p-3.5 shadow-xl sm:ml-auto sm:max-w-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Layers className="h-4 w-4" />
          </div>
          <div className="text-xs">
            <p className="font-semibold text-foreground">Flashcard deck saved</p>
            <p className="text-[11px] text-muted">10 cards · flip &amp; shuffle</p>
          </div>
        </div>
        <FileText className="h-4 w-4 text-muted" />
      </div>
    </div>
  );
}

/**
 * Auto-advancing 3-step showcase matching the Aceternity reference:
 * left vertical tabs with sweeping bottom progress bar + crossfading mockup.
 */
export function HowItWorksSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % STEPS.length);
    }, STEP_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section
      id="how-it-works"
      className="border-t border-border/60 px-4 py-20 sm:px-6 lg:py-28"
    >
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            <Sparkles className="h-3 w-3 text-accent" />
            How it works
          </span>
          <h2
            className="mt-5 font-semibold tracking-[-0.04em] text-foreground"
            style={{ fontSize: "clamp(2rem, 4.2vw, 3.25rem)", lineHeight: 1.06 }}
          >
            Upload the source, ask anything, test yourself
          </h2>
          <p className="mt-4 text-base text-muted">
            Every stage is separated cleanly between the browser, Supabase Edge
            Functions, Inngest, and the Node.js worker.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/signup"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
            >
              Try it free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#architecture"
              className="inline-flex h-10 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground transition hover:bg-secondary"
            >
              Explore architecture
            </a>
          </div>
        </motion.div>

        {/* Split interactive panel */}
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className="mt-14 grid overflow-hidden rounded-3xl border border-border bg-card lg:grid-cols-[360px_1fr]"
        >
          {/* Left vertical step tabs */}
          <div className="divide-y divide-border border-b border-border lg:border-b-0 lg:border-r">
            {STEPS.map((step, index) => {
              const active = index === activeIndex;
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  className={`relative w-full p-6 text-left transition ${
                    active ? "bg-secondary/70" : "hover:bg-secondary/35"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        active ? "text-accent" : "text-muted"
                      }`}
                    >
                      {step.number}
                    </span>
                    <h3
                      className={`text-base font-semibold tracking-[-0.02em] ${
                        active ? "text-foreground" : "text-muted"
                      }`}
                    >
                      {step.title}
                    </h3>
                  </div>
                  <p className="mt-2 pl-7 text-xs leading-relaxed text-muted">
                    {step.description}
                  </p>

                  {/* Animated bottom progress bar on active tab */}
                  {active && (
                    <motion.span
                      key={activeIndex}
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 h-[2px] bg-primary"
                      initial={{ width: "0%" }}
                      animate={{ width: "100%" }}
                      transition={{
                        duration: STEP_DURATION_MS / 1000,
                        ease: "linear",
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Right dynamic mockup */}
          <div className="bg-secondary/40">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeIndex}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="h-full"
              >
                <StepMockup stepIndex={activeIndex} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
