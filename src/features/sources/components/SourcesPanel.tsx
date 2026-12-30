import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  FileUp,
  Globe,
  PlayCircle,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Modal } from "../../../components/ui/Modal";
import {
  useAddUrlSource,
  useDeleteSource,
  useSources,
  useTriggerSourceProcessing,
  useUploadSource,
} from "../hooks/useSources";
import type { UrlSourceFormValues } from "../schemas/source.schema";
import type { Source, UrlSourceType } from "../types/source.types";
import { AddUrlSourceForm } from "./AddUrlSourceForm";
import { FileUploadForm } from "./FileUploadForm";
import { SourceListItem } from "./SourceListItem";

type AddSourceTab = "file" | UrlSourceType;

interface SourcesPanelProps {
  notebookId: string;
}

/**
 * Left Sources sidebar panel for the 3-panel notebook workspace.
 * Reuses all existing source hooks, forms, and delete confirmation logic.
 */
export function SourcesPanel({ notebookId }: SourcesPanelProps) {
  const {
    data: sources = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useSources(notebookId);

  const uploadMutation = useUploadSource();
  const addUrlMutation = useAddUrlSource();
  const triggerProcessingMutation = useTriggerSourceProcessing(notebookId);
  const deleteMutation = useDeleteSource(notebookId);

  // Dialog & UI selection state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addTab, setAddTab] = useState<AddSourceTab>("file");
  const [deletingSource, setDeletingSource] = useState<Source | null>(null);
  const [retryingSourceId, setRetryingSourceId] = useState<string | null>(null);
  // Tracks which sources are deselected locally in the sidebar checklist.
  const [deselectedIds, setDeselectedIds] = useState<Set<string>>(new Set());

  // Feedback banners
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [panelWarning, setPanelWarning] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const selectedCount = sources.filter((s) => !deselectedIds.has(s.id)).length;
  const allSelected = sources.length > 0 && selectedCount === sources.length;

  function toggleSourceSelected(sourceId: string) {
    setDeselectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(sourceId)) {
        next.delete(sourceId);
      } else {
        next.add(sourceId);
      }
      return next;
    });
  }

  function toggleSelectAll() {
    if (allSelected) {
      setDeselectedIds(new Set(sources.map((s) => s.id)));
    } else {
      setDeselectedIds(new Set());
    }
  }

  function openAddModal(tab: AddSourceTab = "file") {
    setFormError(null);
    setAddTab(tab);
    setIsAddOpen(true);
  }

  function closeAddModal() {
    if (uploadMutation.isPending || addUrlMutation.isPending) return;
    setFormError(null);
    setIsAddOpen(false);
  }

  function closeDeleteModal() {
    if (deleteMutation.isPending) return;
    setDeleteError(null);
    setDeletingSource(null);
  }

  async function dispatchProcessing(sourceId: string) {
    try {
      await triggerProcessingMutation.mutateAsync(sourceId);
    } catch {
      setPanelWarning(
        "Source saved, but background processing could not start yet. Click Process to retry."
      );
    }
  }

  async function handleFileUpload(data: { file: File; title: string }) {
    setFormError(null);
    setActionError(null);
    setPanelWarning(null);

    try {
      const created = await uploadMutation.mutateAsync({
        notebookId,
        file: data.file,
        title: data.title,
      });
      setIsAddOpen(false);
      await dispatchProcessing(created.id);
    } catch (uploadError) {
      setFormError(
        uploadError instanceof Error
          ? uploadError.message
          : "Unable to upload file right now. Please try again."
      );
    }
  }

  async function handleAddUrl(values: UrlSourceFormValues) {
    if (addTab === "file") return;
    setFormError(null);
    setActionError(null);
    setPanelWarning(null);

    try {
      const created = await addUrlMutation.mutateAsync({
        notebookId,
        sourceType: addTab,
        title: values.title,
        url: values.url,
      });
      setIsAddOpen(false);
      await dispatchProcessing(created.id);
    } catch (urlError) {
      setFormError(
        urlError instanceof Error
          ? urlError.message
          : "Unable to add this URL right now. Please try again."
      );
    }
  }

  async function handleRetryProcess(source: Source) {
    setActionError(null);
    setPanelWarning(null);
    setRetryingSourceId(source.id);

    try {
      await triggerProcessingMutation.mutateAsync(source.id);
    } catch (retryError) {
      setActionError(
        retryError instanceof Error
          ? retryError.message
          : "Unable to queue source processing right now."
      );
    } finally {
      setRetryingSourceId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingSource) return;
    setDeleteError(null);
    setPanelWarning(null);
    setActionError(null);

    try {
      const result = await deleteMutation.mutateAsync(deletingSource.id);
      setDeletingSource(null);
      if (result.warning) {
        setPanelWarning(result.warning);
      }
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Unable to delete this source right now. Please try again."
      );
    }
  }

  return (
    <div className="flex h-full flex-col bg-secondary">
      {/* Panel header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-foreground">Sources</h2>
          <span className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted">
            {sources.length}
          </span>
        </div>

        {isFetching && !isLoading && (
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-accent" />
        )}
      </div>

      {/* Add Source primary action + select all bar */}
      <div className="shrink-0 space-y-2.5 border-b border-border p-3">
        <button
          type="button"
          onClick={() => openAddModal("file")}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover"
        >
          <Plus className="h-3.5 w-3.5" />
          Add source
        </button>

        {sources.length > 0 && (
          <label
            className="flex cursor-pointer items-center justify-between px-1 text-[11px] text-muted"
            title="Selection is currently visual only — chat, quizzes, and flashcards use all ready sources."
          >
            <span>
              Select all{" "}
              <span className="text-[10px] opacity-80">(visual only)</span>
            </span>
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleSelectAll}
              className="h-3.5 w-3.5 cursor-pointer rounded border-border accent-primary"
            />
          </label>
        )}
      </div>

      {/* Inline status banners */}
      {(panelWarning || actionError) && (
        <div className="shrink-0 space-y-2 px-3 pt-3">
          {panelWarning && (
            <div
              role="status"
              className="flex items-start gap-1.5 rounded-md border border-warning/30 bg-warning/15 p-2 text-[11px] text-warning"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{panelWarning}</span>
            </div>
          )}
          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-1.5 rounded-md border border-error/30 bg-error/10 p-2 text-[11px] text-error"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}
        </div>
      )}

      {/* Scrollable source list */}
      <div className="flex-1 overflow-y-auto p-3">
        {isLoading ? (
          <div className="space-y-2" aria-label="Loading sources">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-lg border border-border bg-card"
              />
            ))}
          </div>
        ) : isError ? (
          <div
            role="alert"
            className="rounded-lg border border-error/30 bg-error/10 p-4 text-center"
          >
            <AlertCircle className="mx-auto h-5 w-5 text-error" />
            <p className="mt-2 text-xs font-medium text-foreground">
              Failed to load sources
            </p>
            <p className="mt-1 text-[11px] text-muted">
              {error instanceof Error ? error.message : "Please try again."}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="mt-3 inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary/50"
            >
              <RefreshCw
                className={`h-3 w-3 ${isFetching ? "animate-spin" : ""}`}
              />
              Retry
            </button>
          </div>
        ) : sources.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center">
            <FileUp className="mx-auto h-6 w-6 text-accent" />
            <p className="mt-2 text-xs font-medium text-foreground">
              No sources yet
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Add a PDF, TXT, VTT, YouTube link, or webpage to start chatting.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {sources.map((source) => (
              <SourceListItem
                key={source.id}
                source={source}
                selected={!deselectedIds.has(source.id)}
                onToggleSelect={toggleSourceSelected}
                isRetrying={retryingSourceId === source.id}
                onRetryProcess={handleRetryProcess}
                onDelete={(selected) => {
                  setDeleteError(null);
                  setDeletingSource(selected);
                }}
                onOpenError={(message) => setActionError(message)}
              />
            ))}
          </ul>
        )}
      </div>

      {/* Unified Add Source modal with File / YouTube / Webpage tabs */}
      <Modal
        open={isAddOpen}
        title="Add a source"
        description="Upload a private document or save a link to this notebook."
        onClose={closeAddModal}
      >
        <div
          role="tablist"
          className="mb-4 grid grid-cols-3 gap-1 rounded-lg border border-border bg-secondary p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={addTab === "file"}
            onClick={() => {
              setFormError(null);
              setAddTab("file");
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition ${
              addTab === "file"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            <FileUp className="h-3.5 w-3.5" />
            File
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={addTab === "youtube"}
            onClick={() => {
              setFormError(null);
              setAddTab("youtube");
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition ${
              addTab === "youtube"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            <PlayCircle className="h-3.5 w-3.5" />
            YouTube
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={addTab === "web"}
            onClick={() => {
              setFormError(null);
              setAddTab("web");
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition ${
              addTab === "web"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            Webpage
          </button>
        </div>

        {addTab === "file" ? (
          <FileUploadForm
            isSubmitting={uploadMutation.isPending}
            serverError={formError}
            onSubmit={handleFileUpload}
            onCancel={closeAddModal}
          />
        ) : (
          <AddUrlSourceForm
            key={addTab}
            sourceType={addTab}
            isSubmitting={addUrlMutation.isPending}
            serverError={formError}
            onSubmit={handleAddUrl}
            onCancel={closeAddModal}
          />
        )}
      </Modal>

      {/* Delete confirmation modal */}
      <Modal
        open={Boolean(deletingSource)}
        title="Delete source"
        description="This removes the source from this notebook and deletes its private file if one was uploaded."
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
            {deletingSource?.title}
          </span>
          ?
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={closeDeleteModal}
            disabled={deleteMutation.isPending}
            className="rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-card disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            disabled={deleteMutation.isPending}
            className="rounded-lg bg-error px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {deleteMutation.isPending ? "Deleting..." : "Delete source"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
