import { useState } from "react";
import { AlertCircle, BookOpen, Plus, RefreshCw } from "lucide-react";
import { AppLayout } from "../../../components/layout/AppLayout";
import { Modal } from "../../../components/ui/Modal";
import { useAuth } from "../../auth/AuthContext";
import { NotebookCard } from "../components/NotebookCard";
import { NotebookForm } from "../components/NotebookForm";
import {
  useCreateNotebook,
  useDeleteNotebook,
  useNotebooks,
  useUpdateNotebook,
} from "../hooks/useNotebooks";
import type { NotebookFormValues } from "../schemas/notebook.schema";
import type { Notebook } from "../types/notebook.types";

/**
 * Displays the authenticated user's LearnLM dashboard with full notebook CRUD.
 */
export default function DashboardPage() {
  const { user } = useAuth();
  const {
    data: notebooks = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useNotebooks();

  const createNotebookMutation = useCreateNotebook();
  const updateNotebookMutation = useUpdateNotebook();
  const deleteNotebookMutation = useDeleteNotebook();

  // Modal state for creating, editing, or deleting a notebook.
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingNotebook, setEditingNotebook] = useState<Notebook | null>(null);
  const [deletingNotebook, setDeletingNotebook] = useState<Notebook | null>(
    null
  );

  // User-facing error messages scoped to the active dialog.
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const displayName =
    typeof user?.user_metadata?.full_name === "string" &&
    user.user_metadata.full_name.trim().length > 0
      ? user.user_metadata.full_name.trim()
      : user?.email?.split("@")[0] ?? "Learner";

  function openCreateModal() {
    setFormError(null);
    setIsCreateOpen(true);
  }

  function closeCreateModal() {
    if (createNotebookMutation.isPending) return;
    setFormError(null);
    setIsCreateOpen(false);
  }

  function openEditModal(notebook: Notebook) {
    setFormError(null);
    setEditingNotebook(notebook);
  }

  function closeEditModal() {
    if (updateNotebookMutation.isPending) return;
    setFormError(null);
    setEditingNotebook(null);
  }

  function openDeleteModal(notebook: Notebook) {
    setDeleteError(null);
    setDeletingNotebook(notebook);
  }

  function closeDeleteModal() {
    if (deleteNotebookMutation.isPending) return;
    setDeleteError(null);
    setDeletingNotebook(null);
  }

  async function handleCreateSubmit(values: NotebookFormValues) {
    setFormError(null);

    try {
      await createNotebookMutation.mutateAsync({
        title: values.title,
        description: values.description ?? null,
      });
      setIsCreateOpen(false);
    } catch (mutationError) {
      setFormError(
        mutationError instanceof Error
          ? mutationError.message
          : "Unable to create notebook right now. Please try again."
      );
    }
  }

  async function handleEditSubmit(values: NotebookFormValues) {
    if (!editingNotebook) return;
    setFormError(null);

    try {
      await updateNotebookMutation.mutateAsync({
        notebookId: editingNotebook.id,
        payload: {
          title: values.title,
          description: values.description ?? null,
        },
      });
      setEditingNotebook(null);
    } catch (mutationError) {
      setFormError(
        mutationError instanceof Error
          ? mutationError.message
          : "Unable to update notebook right now. Please try again."
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deletingNotebook) return;
    setDeleteError(null);

    try {
      await deleteNotebookMutation.mutateAsync(deletingNotebook.id);
      setDeletingNotebook(null);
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
      {/* Welcome header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-accent">Welcome back</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {displayName}&apos;s Notebooks
          </h1>
          <p className="mt-1 text-sm text-muted">
            Organize your courses, research topics, and study guides in one
            place.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-xs transition hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          New notebook
        </button>
      </section>

      {/* Main content states */}
      <section className="mt-8">
        {isLoading ? (
          /* Loading skeleton grid */
          <div
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            aria-label="Loading notebooks"
          >
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-48 animate-pulse rounded-xl border border-border bg-card p-5"
              >
                <div className="h-10 w-10 rounded-lg bg-secondary" />
                <div className="mt-4 h-5 w-2/3 rounded bg-secondary" />
                <div className="mt-2 h-4 w-full rounded bg-secondary/70" />
                <div className="mt-1.5 h-4 w-4/5 rounded bg-secondary/70" />
                <div className="mt-8 h-3 w-1/3 rounded bg-secondary/70" />
              </div>
            ))}
          </div>
        ) : isError ? (
          /* Error state with retry action */
          <div
            role="alert"
            className="flex flex-col items-center justify-center rounded-2xl border border-error/30 bg-card px-6 py-12 text-center"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-error/15 text-error">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              Could not load your notebooks
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              {error instanceof Error
                ? error.message
                : "Something went wrong while fetching your notebooks."}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-card disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
              />
              {isFetching ? "Retrying..." : "Retry"}
            </button>
          </div>
        ) : notebooks.length === 0 ? (
          /* Empty state */
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
              <BookOpen className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              No notebooks yet
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted">
              Create your first notebook to start organizing study materials and
              learning notes.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover"
            >
              <Plus className="h-4 w-4" />
              Create notebook
            </button>
          </div>
        ) : (
          /* Populated notebook grid */
          <>
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-muted">
                {notebooks.length}{" "}
                {notebooks.length === 1 ? "notebook" : "notebooks"}
              </p>
              {isFetching && (
                <span className="text-xs text-accent">Syncing...</span>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {notebooks.map((notebook) => (
                <NotebookCard
                  key={notebook.id}
                  notebook={notebook}
                  onEdit={openEditModal}
                  onDelete={openDeleteModal}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Create notebook modal */}
      <Modal
        open={isCreateOpen}
        title="Create notebook"
        description="Give your notebook a clear title and an optional description."
        onClose={closeCreateModal}
      >
        <NotebookForm
          submitLabel="Create notebook"
          submittingLabel="Creating..."
          isSubmitting={createNotebookMutation.isPending}
          serverError={formError}
          onSubmit={handleCreateSubmit}
          onCancel={closeCreateModal}
        />
      </Modal>

      {/* Edit notebook modal */}
      <Modal
        open={Boolean(editingNotebook)}
        title="Edit notebook"
        description="Update the title or description for this notebook."
        onClose={closeEditModal}
      >
        <NotebookForm
          defaultValues={{
            title: editingNotebook?.title ?? "",
            description: editingNotebook?.description ?? "",
          }}
          submitLabel="Save changes"
          submittingLabel="Saving..."
          isSubmitting={updateNotebookMutation.isPending}
          serverError={formError}
          onSubmit={handleEditSubmit}
          onCancel={closeEditModal}
        />
      </Modal>

      {/* Delete confirmation modal */}
      <Modal
        open={Boolean(deletingNotebook)}
        title="Delete notebook"
        description="This action permanently deletes this notebook and cannot be undone."
        onClose={closeDeleteModal}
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
            {deletingNotebook?.title}
          </span>
          ?
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={closeDeleteModal}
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
    </AppLayout>
  );
}
