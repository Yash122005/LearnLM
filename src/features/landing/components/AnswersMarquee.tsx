import { motion } from "framer-motion";
import { MARQUEE_CARDS, type MarqueeCardItem } from "../data/landing.data";

const TILT_PATTERN = [-2.5, -1, 0, 1.2, 2.5, -1.5];

function MarqueeCard({
  card,
  tilt,
}: {
  card: MarqueeCardItem;
  tilt: number;
}) {
  const dotColor =
    card.statusTone === "success"
      ? "bg-success text-success"
      : card.statusTone === "tool"
        ? "bg-tool text-tool"
        : "bg-warning text-warning";

  return (
    <article
      style={{ transform: `rotate(${tilt}deg)` }}
      className="flex h-[250px] w-[320px] shrink-0 flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-md transition duration-300 hover:translate-y-[-6px] hover:rotate-0 hover:border-primary/50 sm:w-[350px]"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${card.tintClass}`}
          >
            {card.engine}
          </span>
          <span className="max-w-[165px] truncate rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[10px] text-muted">
            {card.prompt}
          </span>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-foreground-secondary">
          {card.answerBefore}
          <span className="rounded bg-accent-soft px-1 py-0.5 font-medium text-foreground">
            {card.highlight}
          </span>
          {card.answerAfter}
        </p>
      </div>

      <div className="space-y-2.5">
        <div className="rounded-lg border border-border bg-secondary px-3 py-1.5 font-mono text-[10px] text-muted">
          {card.citationLabel}
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-muted">
            <span className={`h-1.5 w-1.5 rounded-full ${dotColor.split(" ")[0]}`} />
            <span>{card.statusText}</span>
          </span>
          <span className="text-muted">{card.meta}</span>
        </div>
      </div>
    </article>
  );
}

/**
 * Problem statement + infinite arched tilted card marquee with edge masks.
 * Pauses smoothly on hover.
 */
export function AnswersMarquee() {
  const repeated = [...MARQUEE_CARDS, ...MARQUEE_CARDS];

  return (
    <section className="overflow-hidden border-t border-border/60 py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5 }}
          className="grid gap-6 lg:grid-cols-2 lg:items-end"
        >
          <h2
            className="max-w-[15ch] font-semibold tracking-[-0.04em] text-foreground"
            style={{ fontSize: "clamp(2rem, 4.2vw, 3.25rem)", lineHeight: 1.06 }}
          >
            Stop skimming endless pages. Just ask.
          </h2>
          <p className="max-w-lg text-base leading-relaxed text-muted lg:justify-self-end">
            Generic chat tools guess from memory and hide where claims came
            from. LearnLM grounds every answer inside your own sources, flags
            gaps honestly, and keeps live web snippets clearly separated.
          </p>
        </motion.div>
      </div>

      {/* Arched tilted infinite marquee */}
      <div className="relative mt-14 w-full py-6">
        {/* Left & right vignette fades */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-main to-transparent sm:w-36"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-main to-transparent sm:w-36"
        />

        <div className="learnlm-marquee flex w-max gap-5 px-4">
          {repeated.map((card, index) => (
            <MarqueeCard
              key={`${card.id}-${index}`}
              card={card}
              tilt={TILT_PATTERN[index % TILT_PATTERN.length]}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
