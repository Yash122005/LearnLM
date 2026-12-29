import { useState } from "react";
import {
  AlertCircle,
  BookMarked,
  ClipboardCheck,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Modal } from "../../../components/ui/Modal";
import {
  useDeleteQuizSet,
  useQuizSets,
} from "../../quizzes/hooks/useQuizzes";
import type { QuizSet } from "../../quizzes/types/quiz.types";

interface StudyToolsPanelProps {
  notebookId: string;
  readySourceCount: number;
  activeQuizId?: string | null;
  loadingQuizId?: string | null;
  openQuizError?: string | null;
  onOpenGenerateQuiz: () => void;
  onOpenSavedQuiz: (quizId: string) => void;
  onQuizDeleted?: (quizId: string) => void;
}

interface ComingSoonToolCardProps {
  icon: typeof ClipboardCheck;
  title: string;
  description: string;
}

function ComingSoonToolCard({
  icon: Icon,
  title,
  description,
}: ComingSoonToolCardProps) {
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

function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/**
 * Right-side Study Tools panel inside NotebookPage.
 * - Generate Quiz: active in Day 6 Stage 3 (lists saved quiz sets & deletion).
 * - Generate Flashcards & Study Guide: honest Coming Soon cards until built.
 */
export function StudyToolsPanel({
  notebookId,
  readySourceCount,
  activeQuizId = null,
  loadingQuizId = null,
  openQuizError = null,
  onOpenGenerateQuiz,
  onOpenSavedQuiz,
  onQuizDeleted,
}: StudyToolsPanelProps) {
  const {
    data: quizSets = [],
    isLoading: isQuizzesLoading,
    isError: isQuizzesError,
    error: quizzesError,
    refetch: refetchQuizzes,
    isFetching: isQuizzesFetching,
  } = useQuizSets(notebookId);

  const deleteQuizMutation = useDeleteQuizSet(notebookId);
  const [quizToDelete, setQuizToDelete] = useState<QuizSet | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const hasReadySources = readySourceCount > 0;

  async function handleConfirmDeleteQuiz() {
    if (!quizToDelete) return;
    setDeleteError(null);

    try {
      await deleteQuizMutation.mutateAsync(quizToDelete.id);
      onQuizDeleted?.(quizToDelete.id);
      setQuizToDelete(null);
    } catch (mutationError) {
      setDeleteError(
        mutationError instanceof Error
          ? mutationError.message
          : "Unable to delete this quiz right now."
      );
    }
  }

  return (
    <div className="flex h-full flex-col bg-secondary">
      {/* Panel header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold text-foreground">Study Tools</h2>
        </div>
      </div>

      {/* Scrollable tool cards & saved quizzes */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {/* Active: Generate Quiz card */}
        <div className="rounded-lg border border-border bg-card p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-primary/25 bg-accent-soft text-accent">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <span className="rounded border border-primary/25 bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent">
              Ready
            </span>
          </div>
          <h3 className="mt-2.5 text-sm font-medium text-foreground">
            Generate Quiz
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Create practice MCQ or True/False quizzes from your ready sources.
          </p>
          <button
            type="button"
            onClick={onOpenGenerateQuiz}
            disabled={!hasReadySources}
            className="mt-3 w-full rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Generate Quiz
          </button>
          {!hasReadySources && (
            <p className="mt-1.5 text-[11px] text-muted">
              Process at least one source first.
            </p>
          )}
        </div>

        {/* Saved quizzes list */}
        <div className="rounded-lg border border-border bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
              Saved Quizzes
            </h3>
            <span className="text-[11px] text-muted">{quizSets.length}</span>
          </div>

          {openQuizError && (
            <div
              role="alert"
              className="mt-2 rounded-md border border-error/30 bg-error/10 px-2.5 py-1.5 text-[11px] text-error"
            >
              {openQuizError}
            </div>
          )}

          {isQuizzesLoading ? (
            <div className="mt-2.5 space-y-2">
              <div className="h-12 animate-pulse rounded-md bg-secondary" />
              <div className="h-12 animate-pulse rounded-md bg-secondary" />
            </div>
          ) : isQuizzesError ? (
            <div className="mt-2.5 rounded-md border border-error/30 bg-error/10 p-2.5 text-xs text-error">
              <div className="flex items-start gap-1.5">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {quizzesError instanceof Error
                    ? quizzesError.message
                    : "Unable to load quizzes."}
                </span>
              </div>
              <button
                type="button"
                onClick={() => refetchQuizzes()}
                disabled={isQuizzesFetching}
                className="mt-2 inline-flex items-center gap-1 rounded border border-error/30 bg-card px-2 py-1 text-[11px] font-medium text-foreground hover:bg-hover disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isQuizzesFetching ? "animate-spin" : ""}`}
                />
                Retry
              </button>
            </div>
          ) : quizSets.length === 0 ? (
            <p className="mt-2 text-xs text-muted">
              No quizzes generated yet.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-2">
              {quizSets.map((quiz) => {
                const isActive = activeQuizId === quiz.id;
                const isOpening = loadingQuizId === quiz.id;
                return (
                  <li
                    key={quiz.id}
                    className={`rounded-md border p-2.5 transition ${
                      isActive
                        ? "border-primary/50 bg-accent-soft"
                        : "border-border bg-secondary hover:border-border-strong"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenSavedQuiz(quiz.id)}
                        disabled={Boolean(loadingQuizId)}
                        className="min-w-0 flex-1 text-left disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        <p className="truncate text-xs font-medium text-foreground">
                          {quiz.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-muted">
                          <span className="rounded border border-border bg-card px-1 py-0.5 capitalize text-foreground-secondary">
                            {quiz.difficulty}
                          </span>
                          <span className="rounded border border-border bg-card px-1 py-0.5 text-foreground-secondary">
                            {quiz.questionType === "mcq" ? "MCQ" : "T/F"}
                          </span>
                          <span>{formatShortDate(quiz.createdAt)}</span>
                        </div>
                        {isOpening ? (
                          <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-accent">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Opening...
                          </p>
                        ) : isActive ? (
                          <p className="mt-1 text-[10px] font-medium text-accent">
                            Open in center panel
                          </p>
                        ) : (
                          <p className="mt-1 text-[10px] text-muted">
                            Click to take quiz
                          </p>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setQuizToDelete(quiz);
                        }}
                        aria-label={`Delete quiz ${quiz.title}`}
                        className="shrink-0 rounded p-1 text-muted transition hover:bg-hover hover:text-error"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Upcoming Day 6+ tools */}
        <ComingSoonToolCard
          icon={Layers}
          title="Generate Flashcards"
          description="Build quick-review flashcard decks covering key definitions and concepts."
        />
        <ComingSoonToolCard
          icon={BookMarked}
          title="Study Guide"
          description="Summarize chapters, formulas, and exam highlights into one concise outline."
        />
      </div>

      {/* Delete quiz confirmation modal */}
      <Modal
        open={Boolean(quizToDelete)}
        title="Delete quiz"
        description="This permanently removes the quiz set and its questions."
        onClose={() => {
          if (!deleteQuizMutation.isPending) {
            setQuizToDelete(null);
          }
        }}
      >
        {deleteError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error"
          >
            {deleteError}
          </div>
        )}
        <p className="text-sm text-muted">
          Delete{" "}
          <span className="font-semibold text-foreground">
            {quizToDelete?.title}
          </span>
          ?
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setQuizToDelete(null)}
            disabled={deleteQuizMutation.isPending}
            className="rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-hover disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDeleteQuiz}
            disabled={deleteQuizMutation.isPending}
            className="rounded-lg bg-error px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {deleteQuizMutation.isPending ? "Deleting..." : "Delete quiz"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
