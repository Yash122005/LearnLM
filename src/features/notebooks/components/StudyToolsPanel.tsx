import {
  BookMarked,
  ClipboardCheck,
  Layers,
  Sparkles,
} from "lucide-react";

interface StudyToolCardProps {
  icon: typeof ClipboardCheck;
  title: string;
  description: string;
}

function StudyToolCard({ icon: Icon, title, description }: StudyToolCardProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-primary/20 bg-accent-soft text-accent">
          <Icon className="h-4 w-4" />
        </div>
        <span className="rounded border border-border bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted">
          Coming soon
        </span>
      </div>
      <h3 className="mt-2.5 text-sm font-medium text-foreground">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
      <button
        type="button"
        disabled
        className="mt-3 w-full cursor-not-allowed rounded-md border border-border bg-secondary px-2.5 py-1.5 text-xs font-medium text-muted opacity-70"
      >
        {title}
      </button>
    </div>
  );
}

/**
 * Right-side Study Tools panel for upcoming Day 6+ features.
 * Displays honest Coming Soon cards with zero fake backend functionality.
 */
export function StudyToolsPanel() {
  return (
    <div className="flex h-full flex-col bg-secondary">
      {/* Panel header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold text-foreground">Study Tools</h2>
        </div>
      </div>

      {/* Scrollable tool cards */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        <StudyToolCard
          icon={ClipboardCheck}
          title="Generate Quiz"
          description="Create practice MCQs and short-answer checks from your ready sources."
        />
        <StudyToolCard
          icon={Layers}
          title="Generate Flashcards"
          description="Build quick-review flashcard decks covering key definitions and concepts."
        />
        <StudyToolCard
          icon={BookMarked}
          title="Study Guide"
          description="Summarize chapters, formulas, and exam highlights into one concise outline."
        />

        <div className="rounded-lg border border-dashed border-border p-3.5 text-center">
          <p className="text-xs font-medium text-foreground">More tools ahead</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
            Mind maps and audio summaries are planned for future milestones.
          </p>
        </div>
      </div>
    </div>
  );
}
