import { useState } from "react";
import {
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  PlayCircle,
  RefreshCw,
  Subtitles,
  Trash2,
} from "lucide-react";
import { getSourceSignedUrl } from "../services/source.service";
import type { Source, SourceStatus, SourceType } from "../types/source.types";

interface SourceListItemProps {
  source: Source;
  onDelete: (source: Source) => void;
  onRetryProcess: (source: Source) => void;
  isRetrying?: boolean;
  onOpenError: (message: string) => void;
}

// Friendly label and icon for each source type.
const SOURCE_TYPE_META: Record<
  SourceType,
  { label: string; Icon: typeof FileText }
> = {
  pdf: { label: "PDF", Icon: FileText },
  text: { label: "Text", Icon: FileText },
  vtt: { label: "VTT", Icon: Subtitles },
  youtube: { label: "YouTube", Icon: PlayCircle },
  web: { label: "Webpage", Icon: Globe },
};

// Semantic status badges powered by the LearnLM color tokens.
const STATUS_META: Record<SourceStatus, { label: string; className: string }> = {
  queued: {
    label: "Queued",
    className: "bg-secondary text-muted border border-border",
  },
  processing: {
    label: "Processing",
    className: "bg-warning/15 text-warning border border-warning/30",
  },
  ready: {
    label: "Ready",
    className: "bg-success/15 text-success border border-success/30",
  },
  failed: {
    label: "Failed",
    className: "bg-error/15 text-error border border-error/30",
  },
};

function formatDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getDisplayHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/**
 * Displays one source row with its type, processing status, link or
 * short-lived signed file preview button, and delete button.
 */
export function SourceListItem({
  source,
  onDelete,
  onRetryProcess,
  isRetrying = false,
  onOpenError,
}: SourceListItemProps) {
  const [openingFile, setOpeningFile] = useState(false);

  const typeMeta = SOURCE_TYPE_META[source.source_type];
  const statusMeta = STATUS_META[source.status];
  const Icon = typeMeta.Icon;

  // Opens private files with a short-lived signed URL (expires in 60 seconds).
  async function handleOpenPrivateFile() {
    if (!source.storage_path) return;
    setOpeningFile(true);

    try {
      const signedUrl = await getSourceSignedUrl(source.storage_path, 60);
      window.open(signedUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      onOpenError(
        error instanceof Error
          ? error.message
          : "Unable to open this file right now."
      );
    } finally {
      setOpeningFile(false);
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-secondary p-4 transition hover:border-primary/40 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent border border-primary/25">
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {source.title}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="rounded-md border border-border bg-card px-2 py-0.5 font-medium text-foreground">
              {typeMeta.label}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${statusMeta.className}`}
            >
              {source.status === "processing" && (
                <Loader2 className="h-3 w-3 animate-spin" />
              )}
              {statusMeta.label}
            </span>
            <span>Added {formatDate(source.created_at)}</span>
          </div>

          {source.original_url && (
            <p className="mt-1 truncate text-xs text-muted">
              {getDisplayHost(source.original_url)}
            </p>
          )}

          {source.status === "failed" && (
            <p className="mt-1 text-xs text-error">
              {source.error_message ||
                "This source could not be processed. You can retry or delete it."}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
        {(source.status === "failed" || source.status === "queued") && (
          <button
            type="button"
            onClick={() => onRetryProcess(source)}
            disabled={isRetrying}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/50 hover:text-primary-hover disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRetrying ? "animate-spin" : ""}`}
            />
            {source.status === "failed" ? "Retry" : "Process"}
          </button>
        )}

        {source.original_url ? (
          <a
            href={source.original_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/50 hover:text-primary-hover"
          >
            Open link
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : source.storage_path ? (
          <button
            type="button"
            onClick={handleOpenPrivateFile}
            disabled={openingFile}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/50 hover:text-primary-hover disabled:opacity-60"
          >
            {openingFile ? "Opening..." : "Open file"}
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => onDelete(source)}
          aria-label={`Delete ${source.title}`}
          className="rounded-lg p-1.5 text-muted transition hover:bg-error/15 hover:text-error"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}
