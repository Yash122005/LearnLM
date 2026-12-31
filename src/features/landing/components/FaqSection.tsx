import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, Sparkles } from "lucide-react";
import { FAQ_GROUPS } from "../data/landing.data";

/**
 * Grouped FAQ accordions with the 3-bubble decorative chat header
 * matching the Aceternity reference layout (9 questions, 3 per group).
 */
export function FaqSection() {
  const [openId, setOpenId] = useState<string>("gs-1");

  return (
    <section
      id="faq"
      className="border-t border-border/60 px-4 py-20 sm:px-6 lg:py-28"
    >
      <div className="mx-auto max-w-4xl">
        {/* Split header + decorative 3-bubble chat sequence */}
        <div className="grid items-center gap-8 sm:grid-cols-[1fr_280px]">
          <div>
            <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              FAQ
            </span>
            <h2
              className="mt-4 font-semibold tracking-[-0.04em] text-foreground"
              style={{
                fontSize: "clamp(2rem, 4.2vw, 3.25rem)",
                lineHeight: 1.06,
              }}
            >
              Questions, answered
            </h2>
            <p className="mt-3 text-sm text-muted">
              Honest details on what LearnLM does and how your sources stay
              protected.
            </p>
          </div>

          <div
            aria-hidden="true"
            className="hidden flex-col gap-2.5 sm:flex"
          >
            <div className="self-end rounded-2xl rounded-br-sm bg-foreground px-3.5 py-2 text-xs font-medium text-main shadow-sm">
              Where did that answer come from?
            </div>
            <div className="inline-flex items-center gap-2 self-start rounded-2xl rounded-bl-sm border border-border bg-card px-3 py-2">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              <span className="flex gap-1">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted [animation-delay:300ms]" />
              </span>
            </div>
            <div className="self-start rounded-2xl rounded-bl-sm border border-primary/30 bg-accent-soft px-3.5 py-2 text-xs font-medium text-foreground">
              Page 14 of your PDF [1].
            </div>
          </div>
        </div>

        {/* 3 grouped accordion lists */}
        <div className="mt-14 space-y-10">
          {FAQ_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                {group.title}
              </h3>

              <div className="divide-y divide-border border-y border-border">
                {group.items.map((item) => {
                  const isOpen = openId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={
                        isOpen
                          ? "my-2 rounded-2xl border border-border bg-card px-5 py-1 shadow-xs"
                          : ""
                      }
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenId((prev) => (prev === item.id ? "" : item.id))
                        }
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-4 py-4 text-left"
                      >
                        <span className="text-sm font-medium text-foreground sm:text-base">
                          {item.question}
                        </span>
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                            isOpen
                              ? "border-primary/40 bg-accent-soft text-accent"
                              : "border-transparent bg-foreground text-main"
                          }`}
                        >
                          {isOpen ? (
                            <Minus className="h-3.5 w-3.5" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                        </span>
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.22, ease: "easeOut" }}
                            className="overflow-hidden"
                          >
                            <p className="pb-4 pr-10 text-sm leading-relaxed text-muted">
                              {item.answer}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
