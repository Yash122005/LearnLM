import { motion } from "framer-motion";
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Globe,
  Layers,
  PlayCircle,
  Search,
  Subtitles,
} from "lucide-react";

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.25 },
  transition: { duration: 0.5 },
};

/**
 * 2×2 Bento grid matching the Aceternity reference rhythm:
 * illustrated visual panel -> centered H3 -> short hairline -> centered copy.
 */
export function FeaturesBento() {
  return (
    <section
      id="features"
      className="border-t border-border/60 px-4 py-20 sm:px-6 lg:py-28"
    >
      <div className="mx-auto max-w-6xl">
        <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Features
          </span>
          <h2
            className="mt-5 font-semibold tracking-[-0.04em] text-foreground"
            style={{ fontSize: "clamp(2rem, 4.2vw, 3.25rem)", lineHeight: 1.06 }}
          >
            Everything you need to actually retain it
          </h2>
          <p className="mt-4 text-base text-muted">
            From raw lecture uploads to cited answers, web verification, and
            server-graded practice checks — inside one clean workspace.
          </p>
        </motion.div>

        <div className="mt-14 grid gap-5 md:grid-cols-2">
          {/* Card 1: Cited RAG answers with magnifying lens */}
          <motion.article
            {...fadeUp}
            className="group flex flex-col items-center rounded-3xl border border-border bg-card p-6 text-center transition hover:border-border-strong sm:p-8"
          >
            <div className="relative flex h-56 w-full items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary p-5 text-left">
              <p className="max-w-sm text-xs leading-relaxed text-muted/60">
                The scheduler allocates CPU cycles to the highest-priority ready
                thread. Without aging, low-priority tasks can wait indefinitely
                while shorter interactive bursts preempt the queue during heavy
                workloads.
              </p>

              {/* Magnifying glass lens */}
              <div className="absolute flex h-32 w-48 flex-col justify-center rounded-2xl border-2 border-primary/60 bg-card/95 p-3.5 shadow-xl transition-transform duration-300 group-hover:scale-105">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-accent">[1] p. 14</span>
                  <Search className="h-3.5 w-3.5 text-accent" />
                </div>
                <p className="mt-1.5 text-xs font-medium leading-snug text-foreground">
                  <span className="underline decoration-primary decoration-2 underline-offset-4">
                    wait indefinitely
                  </span>{" "}
                  without aging
                </p>
              </div>
            </div>

            <h3 className="mt-7 text-lg font-semibold tracking-[-0.02em] text-foreground">
              Cited RAG answers
            </h3>
            <div className="my-3 h-px w-10 bg-border-strong" />
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              Every answer maps back to real retrieved chunks with exact PDF
              pages, video timestamps, or URLs. Invented tags are stripped.
            </p>
          </motion.article>

          {/* Card 2: 5 source formats, one pipeline */}
          <motion.article
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="group flex flex-col items-center rounded-3xl border border-border bg-card p-6 text-center transition hover:border-border-strong sm:p-8"
          >
            <div className="flex h-56 w-full flex-col justify-between overflow-hidden rounded-2xl border border-border bg-secondary p-4 text-left">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-foreground">
                  Ingestion queue
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 font-medium text-success">
                  <CheckCircle2 className="h-3 w-3" />
                  All ready
                </span>
              </div>

              <div className="space-y-1.5">
                {[
                  { Icon: FileText, name: "Lecture_Notes.pdf", meta: "PDF · 34 chunks" },
                  { Icon: FileText, name: "Summary.txt", meta: "TXT · 12 chunks" },
                  { Icon: Subtitles, name: "Seminar.vtt", meta: "VTT · 19 chunks" },
                  { Icon: PlayCircle, name: "MIT_6.824_Intro", meta: "YouTube · 28 chunks" },
                  { Icon: Globe, name: "Docs Reference", meta: "Web · 15 chunks" },
                ].map(({ Icon, name, meta }) => (
                  <div
                    key={name}
                    className="flex items-center justify-between rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-accent" />
                      <span className="truncate">{name}</span>
                    </span>
                    <span className="shrink-0 text-muted">{meta}</span>
                  </div>
                ))}
              </div>
            </div>

            <h3 className="mt-7 text-lg font-semibold tracking-[-0.02em] text-foreground">
              Five formats, one pipeline
            </h3>
            <div className="my-3 h-px w-10 bg-border-strong" />
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              Drop in PDFs, text files, VTT captions, YouTube videos, or web
              pages. Inngest and LangChain turn them into 768-dim vectors.
            </p>
          </motion.article>

          {/* Card 3: Live web + notebook together */}
          <motion.article
            {...fadeUp}
            className="group flex flex-col items-center rounded-3xl border border-border bg-card p-6 text-center transition hover:border-border-strong sm:p-8"
          >
            <div className="flex h-56 w-full flex-col justify-center gap-3 overflow-hidden rounded-2xl border border-border bg-secondary p-4 text-left">
              <div className="flex items-center gap-1 self-start rounded-full border border-border bg-card p-1 text-[10px] font-medium">
                <span className="rounded-full px-2 py-0.5 text-muted">
                  Notebook
                </span>
                <span className="rounded-full px-2 py-0.5 text-muted">Web</span>
                <span className="rounded-full bg-primary px-2.5 py-0.5 font-semibold text-primary-foreground">
                  Combined
                </span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-xl border border-primary/30 bg-card p-3">
                  <span className="text-[10px] font-semibold text-accent">
                    [1] Notebook source
                  </span>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-foreground-secondary">
                    Matches your uploaded syllabus terminology and exact slide
                    definitions.
                  </p>
                </div>
                <div className="rounded-xl border border-tool/30 bg-card p-3">
                  <span className="text-[10px] font-semibold text-tool">
                    [W1] Live Tavily web
                  </span>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-foreground-secondary">
                    Pulls current benchmarks without polluting your permanent
                    vector store.
                  </p>
                </div>
              </div>
            </div>

            <h3 className="mt-7 text-lg font-semibold tracking-[-0.02em] text-foreground">
              Notebook meets live web
            </h3>
            <div className="my-3 h-px w-10 bg-border-strong" />
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              Switch between Notebook, Web Search, and Combined modes in one
              click. Web results stay temporary and never trigger ingestion.
            </p>
          </motion.article>

          {/* Card 4: Quizzes & 3D flashcards */}
          <motion.article
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="group flex flex-col items-center rounded-3xl border border-border bg-card p-6 text-center transition hover:border-border-strong sm:p-8"
          >
            <div className="flex h-56 w-full flex-col justify-between overflow-hidden rounded-2xl border border-border bg-secondary p-4 text-left">
              <div className="rounded-xl border border-border bg-card p-3.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-muted">
                    <ClipboardCheck className="h-3.5 w-3.5 text-accent" />
                    Practice quiz accuracy
                  </span>
                  <span className="font-semibold text-success">Server-graded</span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tabular-nums text-foreground">
                    84%
                  </span>
                  <span className="text-[11px] text-muted">MCQ &amp; True/False</span>
                </div>
                <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="h-full w-[58%] bg-primary" />
                  <div className="h-full w-[26%] bg-success" />
                  <div className="h-full w-[16%] bg-border-strong" />
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-muted">
                  <span>● Easy 58%</span>
                  <span>● Medium 26%</span>
                  <span>● Review 16%</span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-primary/25 bg-accent-soft px-3.5 py-2.5 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-foreground">
                  <Layers className="h-4 w-4 text-accent" />
                  3D flip flashcard decks
                </span>
                <span className="text-[10px] font-medium text-accent">
                  Shuffle &amp; track
                </span>
              </div>
            </div>

            <h3 className="mt-7 text-lg font-semibold tracking-[-0.02em] text-foreground">
              Quizzes &amp; 3D flashcards
            </h3>
            <div className="my-3 h-px w-10 bg-border-strong" />
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              Generate grounded MCQ, True/False, and flashcard decks in seconds.
              Answer keys stay locked on the server until you submit.
            </p>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
