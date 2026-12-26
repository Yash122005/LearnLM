import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AppLayout } from "../../../components/layout/AppLayout";
import { Modal } from "../../../components/ui/Modal";
import { SourcesSection } from "../../sources/components/SourcesSection";
import { NotebookForm } from "../components/NotebookForm";
import {
  useDeleteNotebook,
  useNotebook,
  useUpdateNotebook,
} from "../hooks/useNotebooks";
import type { NotebookFormValues } from "../schemas/notebook.schema";
import { NotebookServiceError } from "../services/notebook.service";

function formatDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Detail view for a single notebook (`/notebooks/:notebookId`).
 * Supports viewing, editing, deleting, and managing sources.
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

  const updateNotebookMutation = useUpdateNotebook();
  const deleteNotebookMutation = useDeleteNotebook();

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

  return (
    <AppLayout>
      <div className="mb-6">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to notebooks
        </Link>
      </div>

      {isLoading ? (
        <div
          className="animate-pulse rounded-2xl border border-border bg-card p-8"
          aria-label="Loading notebook"
        >
          <div className="h-8 w-1/2 rounded bg-secondary" />
          <div className="mt-4 h-4 w-3/4 rounded bg-secondary/70" />
          <div className="mt-2 h-4 w-2/3 rounded bg-secondary/70" />
          <div className="mt-8 h-32 w-full rounded-xl bg-secondary/70" />
        </div>
      ) : isError || !notebook ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-14 text-center"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-error/15 text-error">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-foreground">
            {isNotFound ? "Notebook not found" : "Unable to load notebook"}
          </h1>
          <p className="mt-1 max-w-md text-sm text-muted">
            {isNotFound
              ? "This notebook does not exist or you do not have permission to view it."
              : error instanceof Error
                ? error.message
                : "Something went wrong while loading this notebook."}
          </p>
          <div className="mt-6 flex items-center gap-3">
            {!isNotFound && (
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-card disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
                />
                {isFetching ? "Retrying..." : "Retry"}
              </button>
            )}
            <Link
              to="/dashboard"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover"
            >
              Go to dashboard
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Notebook overview card */}
          <section className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <h1 className="truncate text-2xl font-semibold tracking-tight text-foreground">
                    {notebook.title}
                  </h1>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted">
                  {notebook.description ?? "No description added yet."}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setIsEditOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 py-2 text-sm font-medium text-foreground transition hover:border-primary/50"
                >
                  <Pencil className="h-4 w-4" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setIsDeleteOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm font-medium text-error transition hover:bg-error/20"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-border/70 pt-4 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-accent" />
                Created {formatDateTime(notebook.created_at)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-accent" />
                Updated {formatDateTime(notebook.updated_at)}
              </span>
            </div>
          </section>

          {/* Source management workspace */}
          <SourcesSection notebookId={notebook.id} />

          {/* Placeholder for upcoming LearnLM AI features */}
          <section className="rounded-2xl border border-dashed border-border bg-secondary p-6 text-center">
            <h2 className="text-sm font-semibold text-foreground">
              AI study tools coming soon
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-muted">
              Document parsing, embeddings, RAG chat, quizzes, and flashcards
              will be added in upcoming milestones.
            </p>
          </section>

          {/* Edit modal */}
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
                {deleteNotebookMutation.isPending
                  ? "Deleting..."
                  : "Delete notebook"}
              </button>
            </div>
          </Modal>
        </div>
      )}
    </AppLayout>
  );
}
