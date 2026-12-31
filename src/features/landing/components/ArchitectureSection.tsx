import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileText,
  Globe,
  Lock,
  PlayCircle,
  ShieldCheck,
  Subtitles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ARCHITECTURE_LAYERS } from "../data/landing.data";

/**
 * Combines three visual bands from the reference:
 * 1. Interactive 4-layer isometric stack + live detail callout
 * 2. 4-column `tabular-nums` metric strip
 * 3. Asymmetric 3-column Security & Engineering spotlight (honest replacement
 *    for fake customer testimonials)
 */
export function ArchitectureSection() {
  const [selectedLayer, setSelectedLayer] = useState(2);
  const currentLayer = ARCHITECTURE_LAYERS[selectedLayer];

  return (
    <section
      id="architecture"
      className="border-t border-border/60 px-4 py-20 sm:px-6 lg:py-28"
    >
      <div className="mx-auto max-w-6xl">
        {/* Band 1: Interactive 4-layer isometric stack */}
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5 }}
          >
            <h2
              className="max-w-[14ch] font-semibold tracking-[-0.04em] text-foreground"
              style={{
                fontSize: "clamp(2rem, 4.2vw, 3.25rem)",
                lineHeight: 1.06,
              }}
            >
              From raw PDFs to verified understanding
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-muted">
              Each layer has one clear responsibility — making LearnLM reliable
              in production and straightforward to explain in engineering
              reviews.
            </p>

            {/* Live detail card synced to hovered/clicked layer */}
            <div className="mt-6 rounded-2xl border border-primary/30 bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-accent">
                  Layer {currentLayer.step}
                </span>
                <span className="text-xs text-muted">
                  {currentLayer.subtitle}
                </span>
              </div>
              <h3 className="mt-1.5 text-lg font-semibold text-foreground">
                {currentLayer.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                {currentLayer.detail}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {currentLayer.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] text-foreground-secondary"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/signup"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
              >
                Start for free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="https://github.com/Yash122005/LearnLM"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center rounded-full border border-border bg-card px-5 text-sm font-medium text-foreground transition hover:bg-secondary"
              >
                View source on GitHub
              </a>
            </div>
          </motion.div>

          {/* Interactive 3D isometric stacked layers */}
          <div className="relative flex min-h-[360px] flex-col items-center justify-center overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-10">
            {/* Subtle fading grid floor */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-35 [background-image:linear-gradient(to_right,var(--line-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--line-border)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
            />

            <p className="relative z-10 mb-4 text-[11px] font-medium text-muted">
              Click a layer to inspect what it does
            </p>

            <div className="relative z-10 flex w-full max-w-sm flex-col gap-3">
              {[...ARCHITECTURE_LAYERS].reverse().map((layer) => {
                const realIdx = ARCHITECTURE_LAYERS.findIndex(
                  (item) => item.id === layer.id
                );
                const active = realIdx === selectedLayer;
                return (
                  <motion.button
                    key={layer.id}
                    type="button"
                    onClick={() => setSelectedLayer(realIdx)}
                    onMouseEnter={() => setSelectedLayer(realIdx)}
                    whileHover={{ x: 6, y: -2 }}
                    transition={{ duration: 0.18 }}
                    className={`flex items-center justify-between rounded-2xl border px-5 py-4 text-left shadow-sm transition ${
                      active
                        ? "border-primary bg-accent-soft shadow-md ring-1 ring-primary/30"
                        : "border-border bg-card hover:border-border-strong"
                    }`}
                  >
                    <div>
                      <span
                        className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${
                          active ? "text-accent" : "text-muted"
                        }`}
                      >
                        {layer.step} · {layer.subtitle}
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-foreground">
                        {layer.title}
                      </p>
                    </div>
                    <Database
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-accent" : "text-muted"
                      }`}
                    />
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Band 2: 4-card metrics strip */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Stat 1 */}
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-secondary p-3">
              {[FileText, Subtitles, PlayCircle, Globe, Database].map(
                (Icon, idx) => (
                  <span
                    key={idx}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-accent"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                )
              )}
            </div>
            <div className="mt-6">
              <p className="text-4xl font-semibold tracking-[-0.045em] tabular-nums text-foreground">
                5
              </p>
              <p className="mt-1.5 text-xs text-muted">
                Source formats supported in one pipeline
              </p>
            </div>
          </div>

          {/* Stat 2 */}
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5">
            <div className="space-y-1.5 rounded-xl border border-border bg-secondary p-3 font-mono text-[10px] text-muted">
              <div className="rounded bg-card px-2 py-1 text-foreground">
                gemini-embedding-001
              </div>
              <div className="rounded bg-card px-2 py-1">
                L2-normalized · HNSW cosine
              </div>
            </div>
            <div className="mt-6">
              <p className="text-4xl font-semibold tracking-[-0.045em] tabular-nums text-foreground">
                768
              </p>
              <p className="mt-1.5 text-xs text-muted">
                Vector dimensions stored in pgvector
              </p>
            </div>
          </div>

          {/* Stat 3 */}
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary p-3 text-[10px] font-medium">
              <span className="inline-flex items-center gap-1 text-foreground">
                <span className="h-2 w-2 rounded-full bg-primary" />
                RAG
              </span>
              <span className="h-px flex-1 bg-border-strong" />
              <span className="inline-flex items-center gap-1 text-tool">
                <span className="h-2 w-2 rounded-full bg-tool" />
                Web
              </span>
              <span className="h-px flex-1 bg-border-strong" />
              <span className="inline-flex items-center gap-1 text-success">
                <span className="h-2 w-2 rounded-full bg-success" />
                Both
              </span>
            </div>
            <div className="mt-6">
              <p className="text-4xl font-semibold tracking-[-0.045em] tabular-nums text-foreground">
                3
              </p>
              <p className="mt-1.5 text-xs text-muted">
                Grounded chat modes in a single panel
              </p>
            </div>
          </div>

          {/* Stat 4 */}
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5">
            <div className="space-y-1 rounded-xl border border-border bg-secondary p-3 text-[10px] text-foreground-secondary">
              {[
                "RLS enabled on all tables",
                "Private Storage bucket",
                "Server-side quiz grading",
              ].map((line) => (
                <div key={line} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-success" />
                  <span className="truncate">{line}</span>
                </div>
              ))}
            </div>
            <div className="mt-6">
              <p className="text-4xl font-semibold tracking-[-0.045em] tabular-nums text-foreground">
                0
              </p>
              <p className="mt-1.5 text-xs text-muted">
                Answer keys or secrets sent to browsers
              </p>
            </div>
          </div>
        </div>

        {/* Band 3: Asymmetric 3-column Security & Engineering Spotlight */}
        <div className="mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              <ShieldCheck className="h-3 w-3 text-accent" />
              Security &amp; Engineering
            </span>
            <h2
              className="mt-5 font-semibold tracking-[-0.04em] text-foreground"
              style={{
                fontSize: "clamp(2rem, 4.2vw, 3.25rem)",
                lineHeight: 1.06,
              }}
            >
              Built with real tenant isolation
            </h2>
            <p className="mt-4 text-base text-muted">
              Every database table, storage bucket, Edge Function, and worker
              step enforces strict ownership checks.
            </p>
          </div>

          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {/* Tall glowing spotlight card (matches reference Col 1) */}
            <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-primary/40 bg-card p-7">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-20 -right-20 h-72 w-72 rounded-full bg-primary/20 blur-[70px]"
              />
              <div className="relative z-10">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Lock className="h-5 w-5" />
                </div>
                <h3 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-foreground">
                  No shortcuts on security, even for an MVP.
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-foreground-secondary">
                  Frontend filters are never trusted as authorization. Every
                  notebook, source, chunk, quiz, and flashcard query runs behind
                  PostgreSQL Row Level Security scoped directly to{" "}
                  <code className="rounded bg-secondary px-1 py-0.5 font-mono text-xs text-accent">
                    auth.uid()
                  </code>
                  .
                </p>
              </div>

              <div className="relative z-10 mt-10 border-t border-border pt-5">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-lg text-muted line-through">
                    Public URLs
                  </span>
                  <ArrowRight className="h-4 w-4 text-accent" />
                  <span className="text-4xl font-semibold tracking-[-0.04em] text-foreground">
                    RLS
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  across 7 user tables, private Storage, and vector RPC search
                </p>
              </div>
            </div>

            {/* Column 2: 2 cards */}
            <div className="flex flex-col gap-4">
              <div className="flex-1 rounded-2xl border border-border bg-card p-6">
                <h3 className="text-base font-semibold text-foreground">
                  Server-side quiz grading
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Direct browser access to{" "}
                  <code className="rounded bg-secondary px-1 py-0.5 font-mono text-xs text-foreground">
                    quiz_questions
                  </code>{" "}
                  is revoked completely. Only{" "}
                  <code className="rounded bg-secondary px-1 py-0.5 font-mono text-xs text-foreground">
                    submit-quiz
                  </code>{" "}
                  reads the answer key and computes scores.
                </p>
              </div>
              <div className="flex-1 rounded-2xl border border-border bg-card p-6">
                <h3 className="text-base font-semibold text-foreground">
                  Durable background ingestion
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Inngest runs each source with concurrency limit 1, retries
                  transient errors, respects Gemini 429 retry delays, and writes
                  safe error messages when retries exhaust.
                </p>
              </div>
            </div>

            {/* Column 3: 3 compact cards */}
            <div className="flex flex-col gap-4">
              <div className="rounded-2xl border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-foreground">
                  Zero-secret frontend bundle
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  Only Supabase URL and publishable key use{" "}
                  <code className="font-mono text-foreground">VITE_</code>.
                  Gemini, Tavily, and service-role keys never leave servers.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-foreground">
                  Prompt-injection fencing
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  Retrieved documents, web snippets, and user topics are wrapped
                  in explicit untrusted data blocks with strict citation checks.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-5">
                <h3 className="text-sm font-semibold text-foreground">
                  SSRF-hardened URL checks
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  Worker resolves DNS and blocks localhost, credentials,
                  metadata endpoints, and private IPv4/IPv6 ranges before
                  extracting links.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
