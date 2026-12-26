import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  FileUp,
  Globe,
  PlayCircle,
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

interface SourcesSectionProps {
  notebookId: string;
}

/**
 * Full source management workspace rendered inside a notebook page.
 * Supports uploading PDF/TXT/VTT files, adding YouTube/webpage links,
 * listing sources with statuses, opening private files via signed URLs,
 * and deleting sources with confirmation.
 */
export function SourcesSection({ notebookId }: SourcesSectionProps) {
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
  const [retryingSourceId, setRetryingSourceId] = useState<string | null>(null);

  // Dialog states
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [activeUrlType, setActiveUrlType] = useState<UrlSourceType | null>(null);
  const [deletingSource, setDeletingSource] = useState<Source | null>(null);

  // Feedback banners
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [sectionWarning, setSectionWarning] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  function closeUploadModal() {
    if (uploadMutation.isPending) return;
    setFormError(null);
    setIsUploadOpen(false);
  }

  function closeUrlModal() {
    if (addUrlMutation.isPending) return;
    setFormError(null);
    setActiveUrlType(null);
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
      // Keep the newly created source intact; inform the user honestly.
      setSectionWarning(
        "Source saved, but background processing could not be started yet. You can click Process to retry once the Edge Function and worker are running."
      );
    }
  }

  async function handleFileUpload(data: { file: File; title: string }) {
    setFormError(null);
    setActionError(null);
    setSectionWarning(null);

    try {
      const created = await uploadMutation.mutateAsync({
        notebookId,
        file: data.file,
        title: data.title,
      });
      setIsUploadOpen(false);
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
    if (!activeUrlType) return;
    setFormError(null);
    setActionError(null);
    setSectionWarning(null);

    try {
      const created = await addUrlMutation.mutateAsync({
        notebookId,
        sourceType: activeUrlType,
        title: values.title,
        url: values.url,
      });
      setActiveUrlType(null);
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
    setSectionWarning(null);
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
    setSectionWarning(null);
    setActionError(null);

    try {
      const result = await deleteMutation.mutateAsync(deletingSource.id);
      setDeletingSource(null);

      // Honestly inform the user if DB deletion worked but Storage cleanup failed.
      if (result.warning) {
        setSectionWarning(result.warning);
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
    <section className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
      {/* Section header and add-source buttons */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Sources
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Upload PDF, TXT, or VTT files, or save YouTube and webpage links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setIsUploadOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover"
          >
            <FileUp className="h-4 w-4" />
            Upload file
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setActiveUrlType("youtube");
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 py-2 text-sm font-medium text-foreground transition hover:border-primary/50"
          >
            <PlayCircle className="h-4 w-4 text-accent" />
            YouTube
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setActiveUrlType("web");
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 py-2 text-sm font-medium text-foreground transition hover:border-primary/50"
          >
            <Globe className="h-4 w-4 text-accent" />
            Webpage
          </button>
        </div>
      </div>

      {/* Warning banner for partial delete failure */}
      {sectionWarning && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/15 px-3 py-2.5 text-sm text-warning"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="flex-1">{sectionWarning}</p>
        </div>
      )}

      {/* Error banner for actions like opening a private signed URL */}
      {actionError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-error/30 bg-error/10 px-3 py-2.5 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="flex-1">{actionError}</p>
        </div>
      )}

      {/* Source list states */}
      <div className="mt-6">
        {isLoading ? (
          <div className="space-y-3" aria-label="Loading sources">
            {[0, 1].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-xl border border-border bg-secondary"
              />
            ))}
          </div>
        ) : isError ? (
          <div
            role="alert"
            className="flex flex-col items-center justify-center rounded-xl border border-error/30 bg-error/10 px-4 py-10 text-center"
          >
            <AlertCircle className="h-6 w-6 text-error" />
            <p className="mt-2 text-sm font-medium text-foreground">
              Could not load sources
            </p>
            <p className="mt-1 max-w-sm text-xs text-muted">
              {error instanceof Error
                ? error.message
                : "Something went wrong while fetching your sources."}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
              />
              {isFetching ? "Retrying..." : "Retry"}
            </button>
          </div>
        ) : sources.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-secondary px-6 py-12 text-center">
            <FileUp className="mx-auto h-7 w-7 text-accent" />
            <h3 className="mt-3 text-sm font-semibold text-foreground">
              No sources yet
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-xs text-muted">
              Upload a PDF, TXT, or VTT file, or add a YouTube or webpage link
              to build this notebook&apos;s knowledge base.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between text-xs text-muted">
              <span>
                {sources.length} {sources.length === 1 ? "source" : "sources"}
              </span>
              {isFetching && <span className="text-accent">Syncing...</span>}
            </div>
            <ul className="space-y-3">
              {sources.map((source) => (
                <SourceListItem
                  key={source.id}
                  source={source}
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
          </>
        )}
      </div>

      {/* Upload file modal */}
      <Modal
        open={isUploadOpen}
        title="Upload a source file"
        description="Files are stored privately and belong only to this notebook."
        onClose={closeUploadModal}
      >
        <FileUploadForm
          isSubmitting={uploadMutation.isPending}
          serverError={formError}
          onSubmit={handleFileUpload}
          onCancel={closeUploadModal}
        />
      </Modal>

      {/* Add YouTube or webpage URL modal */}
      <Modal
        open={Boolean(activeUrlType)}
        title={
          activeUrlType === "youtube" ? "Add YouTube link" : "Add webpage URL"
        }
        description={
          activeUrlType === "youtube"
            ? "Save a YouTube video link as a source in this notebook."
            : "Save a webpage link as a source in this notebook."
        }
        onClose={closeUrlModal}
      >
        {activeUrlType && (
          <AddUrlSourceForm
            sourceType={activeUrlType}
            isSubmitting={addUrlMutation.isPending}
            serverError={formError}
            onSubmit={handleAddUrl}
            onCancel={closeUrlModal}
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
    </section>
  );
}
