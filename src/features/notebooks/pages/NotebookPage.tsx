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
            { id: "chat", label: "Chat", Icon: MessageSquare },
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

        {/* Center Panel: AI Chat (primary flexible workspace) */}
        <main
          className={`min-h-0 min-w-0 flex-1 ${
            mobileTab === "chat" ? "block" : "hidden"
          } lg:block`}
        >
          <ChatPanel notebookId={notebook.id} />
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
            <StudyToolsPanel />
          </div>
        </aside>
      </div>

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
            {deleteMutationLabel(deleteNotebookMutation.isPending)}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function deleteMutationLabel(isPending: boolean): string {
  return isPending ? "Deleting..." : "Delete notebook";
}
