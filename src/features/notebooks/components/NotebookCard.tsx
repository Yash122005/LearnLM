import { ArrowUpRight, BookOpen, Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import type { Notebook } from "../types/notebook.types";

interface NotebookCardProps {
  notebook: Notebook;
  onEdit: (notebook: Notebook) => void;
  onDelete: (notebook: Notebook) => void;
}

/**
 * Formats an ISO timestamp into a short, readable local date string.
 */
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

/**
 * Displays a single notebook summary card with navigation, edit, and delete actions.
 */
export function NotebookCard({
  notebook,
  onEdit,
  onDelete,
}: NotebookCardProps) {
  const updatedLabel = formatDate(notebook.updated_at);
  const createdLabel = formatDate(notebook.created_at);
  const dateLabel =
    notebook.updated_at !== notebook.created_at
      ? `Updated ${updatedLabel}`
      : `Created ${createdLabel}`;

  return (
    <article className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 shadow-xs transition hover:border-primary/50 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent transition group-hover:bg-primary group-hover:text-primary-foreground">
          <BookOpen className="h-5 w-5" />
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(notebook)}
            aria-label={`Edit ${notebook.title}`}
            className="rounded-lg p-1.5 text-muted transition hover:bg-secondary hover:text-foreground"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(notebook)}
            aria-label={`Delete ${notebook.title}`}
            className="rounded-lg p-1.5 text-muted transition hover:bg-error/15 hover:text-error"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 flex-1">
        <h3 className="text-base font-semibold tracking-tight text-foreground">
          <Link
            to={`/notebooks/${notebook.id}`}
            className="line-clamp-2 hover:text-primary-hover hover:underline"
          >
            {notebook.title}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-3 text-sm text-muted">
          {notebook.description ?? "No description added yet."}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-3">
        <span className="text-xs text-muted">{dateLabel}</span>
        <Link
          to={`/notebooks/${notebook.id}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-accent transition hover:text-primary-hover"
        >
          Open
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}
