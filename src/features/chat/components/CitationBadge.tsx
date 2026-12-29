import {
  ExternalLink,
  FileText,
  Globe,
  PlayCircle,
  Subtitles,
} from "lucide-react";
import {
  formatCitationDetail,
  getSafeExternalUrl,
} from "../services/chat.service";
import type { ChatCitation } from "../types/chat.types";

const SOURCE_ICONS = {
  pdf: FileText,
  text: FileText,
  vtt: Subtitles,
  youtube: PlayCircle,
  web: Globe,
};

interface CitationBadgeProps {
  citation: ChatCitation;
}

/**
 * Renders one validated source citation badge below an assistant answer.
 * Only displays metadata returned by the backend — never fabricates pages,
 * timestamps, or URLs.
 */
export function CitationBadge({ citation }: CitationBadgeProps) {
  const Icon = SOURCE_ICONS[citation.sourceType];
  const detail = formatCitationDetail(citation);
  const safeUrl =
    citation.sourceType === "web" || citation.sourceType === "youtube"
      ? getSafeExternalUrl(citation.sourceUrl)
      : null;

  const content = (
    <>
      <span className="inline-flex h-4 min-w-4 items-center justify-center rounded bg-accent-soft px-1 text-[10px] font-semibold text-accent">
        {citation.citationNumber}
      </span>
      <Icon className="h-3.5 w-3.5 shrink-0 text-accent" />
      <span className="max-w-[180px] truncate font-medium text-foreground">
        {citation.sourceTitle}
      </span>
      {detail && <span className="text-muted">{detail}</span>}
      {safeUrl && <ExternalLink className="h-3 w-3 shrink-0 text-muted" />}
    </>
  );

  const baseClasses =
    "inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs transition";

  if (safeUrl) {
    return (
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={`Open ${citation.sourceTitle}`}
        className={`${baseClasses} hover:border-primary/50 hover:text-primary-hover`}
      >
        {content}
      </a>
    );
  }

  return (
    <span className={baseClasses} title={`Chunk ${citation.chunkId}`}>
      {content}
    </span>
  );
}
