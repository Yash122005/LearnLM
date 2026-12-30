import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  FileText,
  MessageSquare,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Modal } from "../../../components/ui/Modal";
import { ChatPanel } from "../../chat/components/ChatPanel";
import { FlashcardSettingsForm } from "../../flashcards/components/FlashcardSettingsForm";
import { FlashcardViewer } from "../../flashcards/components/FlashcardViewer";
import {
  useGenerateFlashcards,
  useLoadFlashcardDeck,
} from "../../flashcards/hooks/useFlashcards";
import type { FlashcardSettingsFormValues } from "../../flashcards/schemas/flashcard.schema";
import type { FlashcardDeckSession } from "../../flashcards/types/flashcard.types";
import { QuizRunner } from "../../quizzes/components/QuizRunner";
import { QuizSettingsForm } from "../../quizzes/components/QuizSettingsForm";
import { useGenerateQuiz, useLoadQuiz } from "../../quizzes/hooks/useQuizzes";
import type { QuizSettingsFormValues } from "../../quizzes/schemas/quiz.schema";
import type { GeneratedQuizSession } from "../../quizzes/types/quiz.types";
import { useSources } from "../../sources/hooks/useSources";
import { SourcesPanel } from "../../sources/components/SourcesPanel";
import { NotebookForm } from "../components/NotebookForm";
import { NotebookHeader } from "../components/NotebookHeader";
import { StudyToolsPanel } from "../components/StudyToolsPanel";
import {
  useDeleteNotebook,
  useNotebook,
  useUpdateNotebook,
} from "../hooks/useNotebooks";
import type { NotebookFormValues } from "../schemas/notebook.schema";
import { NotebookServiceError } from "../services/notebook.service";

type MobileTab = "sources" | "chat" | "study";

/**
 * Full-viewport, NotebookLM-inspired 3-panel AI learning workspace:
 * - Left:   SourcesPanel (collapsible, ~280px)
 * - Center: ChatPanel (flexible main area)
 * - Right:  StudyToolsPanel (collapsible, ~268px)
 * On tablet/mobile (< 1024px), switches smoothly to Sources / Chat / Study tabs.
 */
export default function NotebookPage() {
  const { notebookId } = useParams<{ notebookId: string }>();
  const navigate = useNavigate();

  const {
    data: notebook,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useNotebook(notebookId);
  const { data: sources = [] } = useSources(notebookId);

  const updateNotebookMutation = useUpdateNotebook();
  const deleteNotebookMutation = useDeleteNotebook();
  const generateQuizMutation = useGenerateQuiz(notebookId ?? "");
  const loadQuizMutation = useLoadQuiz();
  const generateFlashcardsMutation = useGenerateFlashcards(notebookId ?? "");
  const loadDeckMutation = useLoadFlashcardDeck();

  const readySourceCount = sources.filter(
    (source) => source.status === "ready"
  ).length;

  // Desktop panel state: Study Tools starts open on wide desktop (>=1280px), collapsed on laptop.
  const [isSourcesOpen, setIsSourcesOpen] = useState(true);
  const [isStudyOpen, setIsStudyOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1280 : true
  );
  // Tablet/mobile active tab (Chat is the default).
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat");

  // Edit/Delete modals
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Day 6 Stages 3–4: Quiz generation modal + active quiz runner in the center panel.
  const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [openQuizError, setOpenQuizError] = useState<string | null>(null);
  const [loadingQuizId, setLoadingQuizId] = useState<string | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<GeneratedQuizSession | null>(
    null
  );

  // Day 6 Stage 6: Flashcard generation modal + active deck viewer in the center panel.
  const [isDeckModalOpen, setIsDeckModalOpen] = useState(false);
  const [deckError, setDeckError] = useState<string | null>(null);
  const [openDeckError, setOpenDeckError] = useState<string | null>(null);
  const [loadingDeckId, setLoadingDeckId] = useState<string | null>(null);
  const [activeDeck, setActiveDeck] = useState<FlashcardDeckSession | null>(
    null
  );

  const isNotFound =
    error instanceof NotebookServiceError &&
    (error.code === "NOT_FOUND" || error.code === "INVALID_ID");

  async function handleEditSubmit(values: NotebookFormValues) {
    if (!notebook) return;
    setFormError(null);

    try {
      await updateNotebookMutation.mutateAsync({
        notebookId: notebook.id,
        payload: {
          title: values.title,
          description: values.description ?? null,
        },
      });
      setIsEditOpen(false);
    } catch (mutationError) {
      setFormError(
        mutationError instanceof Error
          ? mutationError.message
          : "Unable to update notebook right now. Please try again."
      );
    }
  }

  async function handleConfirmDelete() {
    if (!notebook) return;
    setDeleteError(null);

    try {
      await deleteNotebookMutation.mutateAsync(notebook.id);
      navigate("/dashboard", { replace: true });
    } catch (mutationError) {
      setDeleteError(
        mutationError instanceof Error
          ? mutationError.message
          : "Unable to delete notebook right now. Please try again."
      );
    }
  }

  async function handleGenerateQuizSubmit(values: QuizSettingsFormValues) {
    if (!notebook) return;
    setQuizError(null);
    setOpenQuizError(null);

    try {
      const session = await generateQuizMutation.mutateAsync({
        questionCount: values.questionCount,
        difficulty: values.difficulty,
        questionType: values.questionType,
        topic: values.topic || undefined,
      });
      setActiveDeck(null);
      setActiveQuiz(session);
      setIsQuizModalOpen(false);
      setMobileTab("chat");
    } catch (mutationError) {
      setQuizError(
        mutationError instanceof Error
          ? mutationError.message
          : "Unable to generate a quiz right now. Please try again."
      );
    }
  }

  async function handleOpenSavedQuiz(quizId: string) {
    setOpenQuizError(null);
    setLoadingQuizId(quizId);

    try {
      const session = await loadQuizMutation.mutateAsync(quizId);
      setActiveDeck(null);
      setActiveQuiz(session);
      setMobileTab("chat");
    } catch (mutationError) {
      setOpenQuizError(
        mutationError instanceof Error
          ? mutationError.message
          : "Unable to open this quiz right now."
      );
    } finally {
      setLoadingQuizId(null);
    }
  }

  async function handleGenerateFlashcardsSubmit(
    values: FlashcardSettingsFormValues
  ) {
    if (!notebook) return;
    setDeckError(null);
    setOpenDeckError(null);

    try {
      const session = await generateFlashcardsMutation.mutateAsync({
        cardCount: values.cardCount,
        difficulty: values.difficulty,
        topic: values.topic || undefined,
      });
      setActiveQuiz(null);
      setActiveDeck(session);
      setIsDeckModalOpen(false);
      setMobileTab("chat");
    } catch (mutationError) {
      setDeckError(
        mutationError instanceof Error
          ? mutationError.message
          : "Unable to generate flashcards right now. Please try again."
      );
    }
  }

  async function handleOpenSavedDeck(setId: string) {
    setOpenDeckError(null);
    setLoadingDeckId(setId);

    try {
      const session = await loadDeckMutation.mutateAsync(setId);
      setActiveQuiz(null);
      setActiveDeck(session);
      setMobileTab("chat");
    } catch (mutationError) {
      setOpenDeckError(
        mutationError instanceof Error
          ? mutationError.message
          : "Unable to open this flashcard deck right now."
      );
    } finally {
      setLoadingDeckId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-screen flex-col bg-main">
        <div className="h-14 shrink-0 border-b border-border bg-secondary" />
        <div className="flex flex-1 overflow-hidden">
          <div className="hidden w-[280px] animate-pulse border-r border-border bg-secondary lg:block" />
          <div className="flex-1 animate-pulse bg-main p-8">
            <div className="mx-auto h-8 w-1/3 rounded bg-secondary" />
          </div>
          <div className="hidden w-[268px] animate-pulse border-l border-border bg-secondary xl:block" />
        </div>
      </div>
    );
  }

  if (isError || !notebook) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-main px-4">
        <div
          role="alert"
          className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-error/15 text-error">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-foreground">
            {isNotFound ? "Notebook not found" : "Unable to load notebook"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {isNotFound
              ? "This notebook does not exist or you do not have permission to view it."
              : error instanceof Error
                ? error.message
                : "Something went wrong while loading this notebook."}
          </p>
          <div className="mt-6 flex items-center justify-center gap-2.5">
            {!isNotFound && (
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground hover:bg-card disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
                />
                {isFetching ? "Retrying..." : "Retry"}
              </button>
            )}
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to notebooks
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-main text-foreground">
      {/* Compact global notebook header */}
      <NotebookHeader
        title={notebook.title}
        sourceCount={sources.length}
        isSourcesOpen={isSourcesOpen}
        isStudyOpen={isStudyOpen}
        onToggleSources={() => setIsSourcesOpen((prev) => !prev)}
        onToggleStudy={() => setIsStudyOpen((prev) => !prev)}
        onEdit={() => {
          setFormError(null);
          setIsEditOpen(true);
        }}
        onDelete={() => {
          setDeleteError(null);
          setIsDeleteOpen(true);
        }}
      />

      {/* Tablet / mobile 3-tab switcher (hidden on desktop >= lg) */}
      <nav
        aria-label="Workspace panels"
        className="grid shrink-0 grid-cols-3 border-b border-border bg-secondary lg:hidden"
      >
        {(
          [
            { id: "sources", label: `Sources (${sources.length})`, Icon: FileText },
            {
              id: "chat",
              label: activeQuiz ? "Quiz" : activeDeck ? "Cards" : "Chat",
              Icon: MessageSquare,
            },
            { id: "study", label: "Study", Icon: Sparkles },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = mobileTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setMobileTab(id)}
              className={`flex h-11 items-center justify-center gap-1.5 border-b-2 text-xs font-medium transition ${
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted hover:text-foreground"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? "text-accent" : ""}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main 3-panel body — zero page scroll, each panel scrolls independently */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Panel: Sources */}
        <aside
          className={`shrink-0 overflow-hidden transition-all duration-200 ${
            mobileTab === "sources" ? "block w-full" : "hidden"
          } lg:block ${
            isSourcesOpen
              ? "lg:w-[276px] lg:border-r lg:border-border"
              : "lg:w-0 lg:border-r-0"
          }`}
        >
          <div className="h-full w-full lg:w-[276px]">
            <SourcesPanel notebookId={notebook.id} />
          </div>
        </aside>

        {/* Center Panel: AI Chat, Active Quiz, or Active Flashcards (keeps ChatPanel mounted) */}
        <main
          className={`min-h-0 min-w-0 flex-1 ${
            mobileTab === "chat" ? "block" : "hidden"
          } lg:block`}
        >
          <div className={activeQuiz || activeDeck ? "hidden" : "h-full"}>
            <ChatPanel notebookId={notebook.id} />
          </div>
          {activeQuiz && (
            <QuizRunner
              key={activeQuiz.quiz.id}
              session={activeQuiz}
              onExit={() => setActiveQuiz(null)}
            />
          )}
          {activeDeck && (
            <FlashcardViewer
              key={activeDeck.deck.id}
              session={activeDeck}
              onExit={() => setActiveDeck(null)}
            />
          )}
        </main>

        {/* Right Panel: Study Tools */}
        <aside
          className={`shrink-0 overflow-hidden transition-all duration-200 ${
            mobileTab === "study" ? "block w-full" : "hidden"
          } lg:block ${
            isStudyOpen
              ? "lg:w-[268px] lg:border-l lg:border-border"
              : "lg:w-0 lg:border-l-0"
          }`}
        >
          <div className="h-full w-full lg:w-[268px]">
            <StudyToolsPanel
              notebookId={notebook.id}
              readySourceCount={readySourceCount}
              activeQuizId={activeQuiz?.quiz.id ?? null}
              loadingQuizId={loadingQuizId}
              openQuizError={openQuizError}
              activeDeckId={activeDeck?.deck.id ?? null}
              loadingDeckId={loadingDeckId}
              openDeckError={openDeckError}
              onOpenGenerateQuiz={() => {
                setQuizError(null);
                setIsQuizModalOpen(true);
              }}
              onOpenSavedQuiz={handleOpenSavedQuiz}
              onQuizDeleted={(deletedId) => {
                if (activeQuiz?.quiz.id === deletedId) {
                  setActiveQuiz(null);
                }
              }}
              onOpenGenerateFlashcards={() => {
                setDeckError(null);
                setIsDeckModalOpen(true);
              }}
              onOpenSavedDeck={handleOpenSavedDeck}
              onDeckDeleted={(deletedId) => {
                if (activeDeck?.deck.id === deletedId) {
                  setActiveDeck(null);
                }
              }}
            />
          </div>
        </aside>
      </div>

      {/* Generate quiz modal */}
      <Modal
        open={isQuizModalOpen}
        title="Generate Quiz"
        description="Configure your practice quiz grounded in this notebook's ready sources."
        onClose={() => {
          if (!generateQuizMutation.isPending) {
            setIsQuizModalOpen(false);
          }
        }}
      >
        <QuizSettingsForm
          isSubmitting={generateQuizMutation.isPending}
          serverError={quizError}
          readySourceCount={readySourceCount}
          onSubmit={handleGenerateQuizSubmit}
          onCancel={() => setIsQuizModalOpen(false)}
        />
      </Modal>

      {/* Generate flashcards modal */}
      <Modal
        open={isDeckModalOpen}
        title="Generate Flashcards"
        description="Build a concise study deck from this notebook's ready sources."
        onClose={() => {
          if (!generateFlashcardsMutation.isPending) {
            setIsDeckModalOpen(false);
          }
        }}
      >
        <FlashcardSettingsForm
          isSubmitting={generateFlashcardsMutation.isPending}
          serverError={deckError}
          readySourceCount={readySourceCount}
          onSubmit={handleGenerateFlashcardsSubmit}
          onCancel={() => setIsDeckModalOpen(false)}
        />
      </Modal>

      {/* Edit notebook modal */}
      <Modal
        open={isEditOpen}
        title="Edit notebook"
        description="Update the title or description for this notebook."
        onClose={() => {
          if (!updateNotebookMutation.isPending) {
            setIsEditOpen(false);
          }
        }}
      >
        <NotebookForm
          defaultValues={{
            title: notebook.title,
            description: notebook.description,
          }}
          submitLabel="Save changes"
          submittingLabel="Saving..."
          isSubmitting={updateNotebookMutation.isPending}
          serverError={formError}
          onSubmit={handleEditSubmit}
          onCancel={() => setIsEditOpen(false)}
        />
      </Modal>

      {/* Delete confirmation modal */}
      <Modal
        open={isDeleteOpen}
        title="Delete notebook"
        description="This action permanently deletes this notebook and cannot be undone."
        onClose={() => {
          if (!deleteNotebookMutation.isPending) {
            setIsDeleteOpen(false);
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
          Are you sure you want to delete{" "}
          <span className="font-semibold text-foreground">
            {notebook.title}
          </span>
          ?
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setIsDeleteOpen(false)}
            disabled={deleteNotebookMutation.isPending}
            className="rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-card disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            disabled={deleteNotebookMutation.isPending}
            className="rounded-lg bg-error px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {deleteNotebookMutation.isPending ? "Deleting..." : "Delete notebook"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
