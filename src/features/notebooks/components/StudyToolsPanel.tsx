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
import { formatShortDate } from "../../../utils/formatDate";
import {
  useDeleteFlashcardSet,
  useFlashcardSets,
} from "../../flashcards/hooks/useFlashcards";
import {
  useDeleteQuizSet,
  useQuizSets,
} from "../../quizzes/hooks/useQuizzes";

interface StudyToolsPanelProps {
  notebookId: string;
  readySourceCount: number;
  activeQuizId?: string | null;
  loadingQuizId?: string | null;
  openQuizError?: string | null;
  activeDeckId?: string | null;
  loadingDeckId?: string | null;
  openDeckError?: string | null;
  onOpenGenerateQuiz: () => void;
  onOpenSavedQuiz: (quizId: string) => void;
  onQuizDeleted?: (quizId: string) => void;
  onOpenGenerateFlashcards: () => void;
  onOpenSavedDeck: (setId: string) => void;
  onDeckDeleted?: (setId: string) => void;
}

interface DeleteTarget {
  kind: "quiz" | "deck";
  id: string;
  title: string;
}

interface StudyToolCardProps {
  icon: typeof ClipboardCheck;
  title: string;
  description: string;
  ready?: boolean;
  disabled?: boolean;
  hint?: string;
  onClick?: () => void;
}

function StudyToolCard({
  icon: Icon,
  title,
  description,
  ready = false,
  disabled = false,
  hint,
  onClick,
}: StudyToolCardProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border bg-accent-soft text-accent ${
            ready ? "border-primary/25" : "border-primary/20"
          }`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <span
          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
            ready
              ? "border-primary/25 bg-accent-soft text-accent"
              : "border-border bg-secondary text-muted"
          }`}
        >
          {ready ? "Ready" : "Coming soon"}
        </span>
      </div>
      <h3 className="mt-2.5 text-sm font-medium text-foreground">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">{description}</p>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`mt-3 w-full rounded-md px-2.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed ${
          ready
            ? "bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
            : "border border-border bg-secondary text-muted opacity-70"
        }`}
      >
        {title}
      </button>
      {hint && <p className="mt-1.5 text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

/**
 * Right-side Study Tools panel inside NotebookPage.
 * - Generate Quiz & Saved Quizzes (Day 6 Stages 2–4)
 * - Generate Flashcards & Saved Decks (Day 6 Stages 5–6)
 * - Study Guide remains an honest Coming Soon card.
 */
export function StudyToolsPanel({
  notebookId,
  readySourceCount,
  activeQuizId = null,
  loadingQuizId = null,
  openQuizError = null,
  activeDeckId = null,
  loadingDeckId = null,
  openDeckError = null,
  onOpenGenerateQuiz,
  onOpenSavedQuiz,
  onQuizDeleted,
  onOpenGenerateFlashcards,
  onOpenSavedDeck,
  onDeckDeleted,
}: StudyToolsPanelProps) {
  const {
    data: quizSets = [],
    isLoading: isQuizzesLoading,
    isError: isQuizzesError,
    error: quizzesError,
    refetch: refetchQuizzes,
    isFetching: isQuizzesFetching,
  } = useQuizSets(notebookId);

  const {
    data: flashcardSets = [],
    isLoading: isDecksLoading,
    isError: isDecksError,
    error: decksError,
    refetch: refetchDecks,
    isFetching: isDecksFetching,
  } = useFlashcardSets(notebookId);

  const deleteQuizMutation = useDeleteQuizSet(notebookId);
  const deleteDeckMutation = useDeleteFlashcardSet(notebookId);

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const hasReadySources = readySourceCount > 0;
  const isDeleting =
    deleteQuizMutation.isPending || deleteDeckMutation.isPending;

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteError(null);

    try {
      if (deleteTarget.kind === "quiz") {
        await deleteQuizMutation.mutateAsync(deleteTarget.id);
        onQuizDeleted?.(deleteTarget.id);
      } else {
        await deleteDeckMutation.mutateAsync(deleteTarget.id);
        onDeckDeleted?.(deleteTarget.id);
      }
      setDeleteTarget(null);
    } catch (mutationError) {
      const label =
        deleteTarget.kind === "quiz" ? "quiz" : "flashcard deck";
      setDeleteError(
        mutationError instanceof Error
          ? mutationError.message
          : `Unable to delete this ${label} right now.`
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

      {/* Scrollable tool cards & saved collections */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        <StudyToolCard
          icon={ClipboardCheck}
          title="Generate Quiz"
          description="Create practice MCQ or True/False quizzes from your ready sources."
          ready
          disabled={!hasReadySources}
          hint={!hasReadySources ? "Process at least one source first." : undefined}
          onClick={onOpenGenerateQuiz}
        />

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
                          setDeleteTarget({
                            kind: "quiz",
                            id: quiz.id,
                            title: quiz.title,
                          });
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

        <StudyToolCard
          icon={Layers}
          title="Generate Flashcards"
          description="Build quick-review flashcard decks covering key definitions and concepts."
          ready
          disabled={!hasReadySources}
          hint={!hasReadySources ? "Process at least one source first." : undefined}
          onClick={onOpenGenerateFlashcards}
        />

        {/* Saved flashcard decks list */}
        <div className="rounded-lg border border-border bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
              Flashcard Decks
            </h3>
            <span className="text-[11px] text-muted">
              {flashcardSets.length}
            </span>
          </div>

          {openDeckError && (
            <div
              role="alert"
              className="mt-2 rounded-md border border-error/30 bg-error/10 px-2.5 py-1.5 text-[11px] text-error"
            >
              {openDeckError}
            </div>
          )}

          {isDecksLoading ? (
            <div className="mt-2.5 space-y-2">
              <div className="h-12 animate-pulse rounded-md bg-secondary" />
            </div>
          ) : isDecksError ? (
            <div className="mt-2.5 rounded-md border border-error/30 bg-error/10 p-2.5 text-xs text-error">
              <div className="flex items-start gap-1.5">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {decksError instanceof Error
                    ? decksError.message
                    : "Unable to load flashcard decks."}
                </span>
              </div>
              <button
                type="button"
                onClick={() => refetchDecks()}
                disabled={isDecksFetching}
                className="mt-2 inline-flex items-center gap-1 rounded border border-error/30 bg-card px-2 py-1 text-[11px] font-medium text-foreground hover:bg-hover disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isDecksFetching ? "animate-spin" : ""}`}
                />
                Retry
              </button>
            </div>
          ) : flashcardSets.length === 0 ? (
            <p className="mt-2 text-xs text-muted">
              No flashcard decks yet.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-2">
              {flashcardSets.map((deck) => {
                const isActive = activeDeckId === deck.id;
                const isOpening = loadingDeckId === deck.id;
                return (
                  <li
                    key={deck.id}
                    className={`rounded-md border p-2.5 transition ${
                      isActive
                        ? "border-primary/50 bg-accent-soft"
                        : "border-border bg-secondary hover:border-border-strong"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenSavedDeck(deck.id)}
                        disabled={Boolean(loadingDeckId)}
                        className="min-w-0 flex-1 text-left disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        <p className="truncate text-xs font-medium text-foreground">
                          {deck.title}
                        </p>
                        <p className="mt-1 text-[10px] text-muted">
                          {formatShortDate(deck.createdAt)}
                        </p>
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
                            Click to study cards
                          </p>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({
                            kind: "deck",
                            id: deck.id,
                            title: deck.title,
                          });
                        }}
                        aria-label={`Delete flashcard deck ${deck.title}`}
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

        <StudyToolCard
          icon={BookMarked}
          title="Study Guide"
          description="Summarize chapters, formulas, and exam highlights into one concise outline."
          disabled
        />
      </div>

      {/* Shared delete confirmation modal for quizzes and flashcard decks */}
      <Modal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.kind === "quiz"
            ? "Delete quiz"
            : "Delete flashcard deck"
        }
        description={
          deleteTarget?.kind === "quiz"
            ? "This permanently removes the quiz set and its questions."
            : "This permanently removes the deck and all of its flashcards."
        }
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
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
            {deleteTarget?.title}
          </span>
          ?
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            disabled={isDeleting}
            className="rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-hover disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            disabled={isDeleting}
            className="rounded-lg bg-error px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting
              ? "Deleting..."
              : deleteTarget?.kind === "quiz"
                ? "Delete quiz"
                : "Delete deck"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
