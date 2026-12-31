import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { LearnLMLogo } from "../../../components/ui/LearnLMLogo";

/**
 * Centered Final CTA + clean multi-column footer matching the reference.
 */
export function LandingFooter() {
  return (
    <>
      {/* Final CTA */}
      <section className="relative overflow-hidden border-t border-border/60 px-4 py-24 sm:px-6 lg:py-32">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[110px]"
        />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.5 }}
          className="relative mx-auto max-w-2xl text-center"
        >
          <div className="mx-auto mb-6 inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/30 bg-card shadow-lg">
            <LearnLMLogo sizeClassName="h-11 w-11" showWordmark={false} />
          </div>

          <h2
            className="font-semibold tracking-[-0.045em] text-foreground [text-wrap:balance]"
            style={{
              fontSize: "clamp(2rem, 4.5vw, 3.5rem)",
              lineHeight: 1.06,
            }}
          >
            Turn your study stack into answers you can trust
          </h2>
          <p className="mx-auto mt-4 max-w-md text-base text-muted">
            Create a private notebook in under a minute. No credit card, no
            setup friction, and full ownership of your files.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/signup"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
            >
              Start for free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex h-11 items-center gap-1.5 rounded-full border border-border bg-card px-6 text-sm font-medium text-foreground transition hover:bg-secondary"
            >
              Log in to workspace
              <ArrowRight className="h-4 w-4 text-muted" />
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Multi-column footer */}
      <footer className="border-t border-border bg-secondary/40 px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-10 lg:grid-cols-[1.5fr_2fr]">
            <div>
              <LearnLMLogo
                sizeClassName="h-9 w-9"
                wordmarkClassName="text-lg font-semibold tracking-tight text-foreground"
              />
              <p className="mt-3 max-w-xs text-sm text-muted">
                Personal AI learning workspace with grounded RAG citations, live
                web search, quizzes, and 3D flashcards.
              </p>

              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted">
                <span className="h-2 w-2 rounded-full bg-success" />
                RLS &amp; private signed URLs enabled
              </div>

              <div className="mt-5 flex items-center gap-2">
                <a
                  href="https://github.com/Yash122005/LearnLM"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LearnLM on GitHub"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted transition hover:border-border-strong hover:text-foreground"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4 fill-current"
                    aria-hidden="true"
                  >
                    <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.11.78-.25.78-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.95 10.95 0 0 1 5.77 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.25 5.68.41.35.78 1.05.78 2.12 0 1.53-.01 2.77-.01 3.15 0 .3.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                  </svg>
                </a>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Product
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-muted">
                  <li>
                    <a href="#features" className="hover:text-foreground">
                      Features
                    </a>
                  </li>
                  <li>
                    <a href="#how-it-works" className="hover:text-foreground">
                      How it works
                    </a>
                  </li>
                  <li>
                    <a href="#faq" className="hover:text-foreground">
                      FAQ
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Sources
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-muted">
                  <li>PDF documents</li>
                  <li>TXT &amp; VTT files</li>
                  <li>YouTube links</li>
                  <li>Web pages</li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Stack
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-muted">
                  <li>React + Vite</li>
                  <li>Supabase + pgvector</li>
                  <li>Inngest Worker</li>
                  <li>Gemini + Tavily</li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Account
                </h3>
                <ul className="mt-3 space-y-2 text-sm text-muted">
                  <li>
                    <Link to="/signup" className="hover:text-foreground">
                      Sign up
                    </Link>
                  </li>
                  <li>
                    <Link to="/login" className="hover:text-foreground">
                      Log in
                    </Link>
                  </li>
                  <li>
                    <a
                      href="https://github.com/Yash122005/LearnLM"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-foreground"
                    >
                      GitHub repo
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-border pt-6 text-xs text-muted sm:flex-row">
            <p>© {new Date().getFullYear()} LearnLM. Built as a personal learning platform.</p>
            <p>Obsidian dark · Warm off-white light</p>
          </div>
        </div>
      </footer>
    </>
  );
}
