import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  MoreVertical,
  PanelLeft,
  PanelRight,
  Pencil,
  Trash2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ThemeToggle } from "../../../components/ui/ThemeToggle";

interface NotebookHeaderProps {
  title: string;
  sourceCount: number;
  isSourcesOpen: boolean;
  isStudyOpen: boolean;
  onToggleSources: () => void;
  onToggleStudy: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * Compact top header for the 3-panel notebook workspace.
 * Replaces the old tall notebook info card with clean navigation,
 * source count, panel toggles, theme switch, and an Edit/Delete menu.
 */
export function NotebookHeader({
  title,
  sourceCount,
  isSourcesOpen,
  isStudyOpen,
  onToggleSources,
  onToggleStudy,
  onEdit,
  onDelete,
}: NotebookHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Close the three-dot menu when clicking outside or pressing Escape.
  useEffect(() => {
    if (!menuOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-secondary px-3 sm:px-4">
      {/* Left: Back link, notebook icon, title, and source count */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Link
          to="/dashboard"
          aria-label="Back to notebooks"
          title="Back to notebooks"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted transition hover:border-primary/50 hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <BookOpen className="h-4 w-4" />
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-sm font-semibold tracking-tight text-foreground sm:text-base">
            {title}
          </h1>
          <span className="hidden shrink-0 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted sm:inline-flex">
            {sourceCount} {sourceCount === 1 ? "source" : "sources"}
          </span>
        </div>
      </div>

      {/* Right: Panel toggles (desktop), theme toggle, and 3-dot settings menu */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleSources}
          aria-label={isSourcesOpen ? "Hide sources panel" : "Show sources panel"}
          title={isSourcesOpen ? "Hide sources panel" : "Show sources panel"}
          className={`hidden h-8 w-8 items-center justify-center rounded-md border transition lg:inline-flex ${
            isSourcesOpen
              ? "border-primary/40 bg-accent-soft text-accent"
              : "border-border bg-card text-muted hover:text-foreground"
          }`}
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleStudy}
          aria-label={isStudyOpen ? "Hide study tools panel" : "Show study tools panel"}
          title={isStudyOpen ? "Hide study tools panel" : "Show study tools panel"}
          className={`hidden h-8 w-8 items-center justify-center rounded-md border transition lg:inline-flex ${
            isStudyOpen
              ? "border-primary/40 bg-accent-soft text-accent"
              : "border-border bg-card text-muted hover:text-foreground"
          }`}
        >
          <PanelRight className="h-4 w-4" />
        </button>

        <ThemeToggle className="h-8 w-8 px-0 py-0" />

        {/* Three-dot notebook settings menu */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Notebook options"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted transition hover:border-primary/50 hover:text-foreground"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-10 z-40 w-44 rounded-lg border border-border bg-card p-1 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-foreground transition hover:bg-secondary"
              >
                <Pencil className="h-3.5 w-3.5 text-muted" />
                Edit notebook
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-error transition hover:bg-error/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete notebook
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
