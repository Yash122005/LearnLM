import { ExternalLink, Globe } from "lucide-react";
import { getSafeExternalUrl } from "../services/chat.service";
import type { WebCitation } from "../types/chat.types";

interface WebCitationCardProps {
  citation: WebCitation;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * Clickable web source card rendered below answers in Web Search and Combined modes.
 * Only renders links that pass the http/https check in `getSafeExternalUrl`.
 */
export function WebCitationCard({ citation }: WebCitationCardProps) {
  const safeUrl = getSafeExternalUrl(citation.url);
  if (!safeUrl) return null;

  const hostname = getHostname(safeUrl);

  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="group block rounded-lg border border-border bg-card p-2.5 text-left transition hover:border-primary/50 hover:bg-secondary"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="inline-flex h-4 shrink-0 items-center justify-center rounded bg-accent-soft px-1 text-[10px] font-semibold text-accent">
            W{citation.citationNumber}
          </span>
          <Globe className="h-3.5 w-3.5 shrink-0 text-accent" />
          <span className="truncate text-xs font-medium text-foreground group-hover:text-accent">
            {citation.title}
          </span>
        </div>
        <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-muted group-hover:text-accent" />
      </div>

      {citation.snippet && (
        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
          {citation.snippet}
        </p>
      )}

      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted">
        {hostname && <span className="truncate">{hostname}</span>}
        {citation.publishedDate && <span>• {citation.publishedDate}</span>}
      </div>
    </a>
  );
}
