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
  selected: boolean;
  onToggleSelect: (sourceId: string) => void;
  onDelete: (source: Source) => void;
  onRetryProcess: (source: Source) => void;
  isRetrying?: boolean;
  onOpenError: (message: string) => void;
}

const SOURCE_TYPE_META: Record<
  SourceType,
  { label: string; Icon: typeof FileText }
> = {
  pdf: { label: "PDF", Icon: FileText },
  text: { label: "TXT", Icon: FileText },
  vtt: { label: "VTT", Icon: Subtitles },
  youtube: { label: "YT", Icon: PlayCircle },
  web: { label: "Web", Icon: Globe },
};

const STATUS_META: Record<SourceStatus, { label: string; className: string }> = {
  queued: {
    label: "Queued",
    className: "border border-border bg-secondary text-muted",
  },
  processing: {
    label: "Processing",
    className: "border border-warning/30 bg-warning/15 text-warning",
  },
  ready: {
    label: "Ready",
    className: "border border-success/30 bg-success/15 text-success",
  },
  failed: {
    label: "Failed",
    className: "border border-error/30 bg-error/15 text-error",
  },
};

function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/**
 * Compact source row designed for the left Sources sidebar panel.
 * Includes selection checkbox, type icon, status badge, date, open, process/retry, and delete.
 */
export function SourceListItem({
  source,
  selected,
  onToggleSelect,
  onDelete,
  onRetryProcess,
  isRetrying = false,
  onOpenError,
}: SourceListItemProps) {
  const [openingFile, setOpeningFile] = useState(false);

  const typeMeta = SOURCE_TYPE_META[source.source_type];
  const statusMeta = STATUS_META[source.status];
  const Icon = typeMeta.Icon;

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
    <li
      className={`group rounded-lg border p-2.5 transition ${
        selected
          ? "border-primary/40 bg-card"
          : "border-border bg-card/60 hover:border-border-strong hover:bg-card"
      }`}
    >
      <div className="flex items-start gap-2">
        {/* Selection checkbox */}
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggleSelect(source.id)}
          aria-label={`Select ${source.title}`}
          className="mt-1 h-3.5 w-3.5 shrink-0 cursor-pointer rounded border-border accent-primary"
        />

        {/* Icon + title + metadata */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <Icon className="h-3.5 w-3.5 shrink-0 text-accent" />
              <p
                className="truncate text-xs font-medium text-foreground"
                title={source.title}
              >
                {source.title}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onDelete(source)}
              aria-label={`Delete ${source.title}`}
              title="Delete source"
              className="shrink-0 rounded p-1 text-muted opacity-70 transition hover:bg-error/15 hover:text-error hover:opacity-100"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
            <span className="rounded bg-secondary px-1.5 py-0.5 font-medium text-muted">
              {typeMeta.label}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium ${statusMeta.className}`}
            >
              {source.status === "processing" && (
                <Loader2 className="h-2.5 w-2.5 animate-spin" />
              )}
              {statusMeta.label}
            </span>
            <span className="text-muted">{formatShortDate(source.created_at)}</span>
          </div>

          {source.status === "failed" && (
            <p className="mt-1.5 text-[11px] leading-snug text-error">
              {source.error_message || "Processing failed."}
            </p>
          )}

          {/* Compact row actions */}
          <div className="mt-2 flex items-center gap-2">
            {source.original_url ? (
              <a
                href={source.original_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted transition hover:text-accent"
              >
                Open link
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : source.storage_path ? (
              <button
                type="button"
                onClick={handleOpenPrivateFile}
                disabled={openingFile}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted transition hover:text-accent disabled:opacity-60"
              >
                {openingFile ? "Opening..." : "Open file"}
                <ExternalLink className="h-3 w-3" />
              </button>
            ) : null}

            {(source.status === "failed" || source.status === "queued") && (
              <button
                type="button"
                onClick={() => onRetryProcess(source)}
                disabled={isRetrying}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-accent transition hover:underline disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isRetrying ? "animate-spin" : ""}`}
                />
                {source.status === "failed" ? "Retry" : "Process"}
              </button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
