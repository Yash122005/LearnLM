import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  BookOpen,
  Globe,
  Layers,
  Loader2,
  Send,
  Sparkles,
} from "lucide-react";
import { useSources } from "../../sources/hooks/useSources";
import { askNotebookQuestion } from "../services/chat.service";
import type { ChatMessage, ChatMode } from "../types/chat.types";
import { CitationBadge } from "./CitationBadge";
import { WebCitationCard } from "./WebCitationCard";

const CHAT_MODE_OPTIONS: {
  id: ChatMode;
  label: string;
  Icon: typeof BookOpen;
  loadingText: string;
  placeholder: string;
  emptyTitle: string;
  emptyDescription: string;
}[] = [
  {
    id: "notebook",
    label: "Notebook",
    Icon: BookOpen,
    loadingText: "Searching sources and generating answer...",
    placeholder: "Ask a question about your sources...",
    emptyTitle: "Ask anything about your notebook",
    emptyDescription:
      "Answers are grounded strictly in your ready sources with clickable page, timestamp, and link citations.",
  },
  {
    id: "web",
    label: "Web Search",
    Icon: Globe,
    loadingText: "Searching the web and generating answer...",
    placeholder: "Search the live web for an answer...",
    emptyTitle: "Search the live web",
    emptyDescription:
      "Retrieves fresh web results via Tavily without modifying your notebook sources or triggering ingestion.",
  },
  {
    id: "combined",
    label: "Combined",
    Icon: Layers,
    loadingText: "Searching notebook and the web...",
    placeholder: "Ask using both your notebook and the live web...",
    emptyTitle: "Combine your notebook with live web search",
    emptyDescription:
      "Compares your notebook sources [1] with live web results [W1] side by side.",
  },
];

const MODE_LABELS: Record<ChatMode, string> = {
  notebook: "Notebook",
  web: "Web Search",
  combined: "Combined",
};

const SUGGESTED_QUESTIONS: Record<ChatMode, string[]> = {
  notebook: [
    "Summarize the main ideas from my sources.",
    "What are the most important points to remember?",
    "Explain the key concepts in simple language.",
  ],
  web: [
    "What are the latest updates on this topic?",
    "Give me a beginner-friendly overview from the web.",
    "Compare common approaches used in practice.",
  ],
  combined: [
    "Compare my notebook notes with current web information.",
    "What new updates online add to my notebook sources?",
    "Verify key claims in my notebook using web sources.",
  ],
};

/**
 * Safely renders inline **bold** and `code` formatting as real JSX elements
 * (never uses `dangerouslySetInnerHTML`, so untrusted text cannot inject HTML).
 */
function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded border border-border bg-secondary px-1 py-0.5 font-mono text-[12px] text-accent"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

/**
 * Formats multi-line assistant text cleanly (headings, bullet lists, paragraphs).
 */
function renderAssistantContent(content: string): ReactNode {
  const lines = content.split("\n");
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={index} className="h-1" />;
        }

        if (line.startsWith("### ")) {
          return (
            <h4
              key={index}
              className="pt-1 text-sm font-semibold text-foreground"
            >
              {renderInlineFormatting(line.slice(4))}
            </h4>
          );
        }

        if (line.startsWith("* ") || line.startsWith("- ")) {
          return (
            <div key={index} className="flex gap-2 pl-1">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <p className="flex-1">
                {renderInlineFormatting(line.slice(2))}
              </p>
            </div>
          );
        }

        return <p key={index}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

interface ChatPanelProps {
  notebookId: string;
}

/**
 * Center AI Chat panel supporting three modes:
 * - Notebook: existing pgvector RAG over ready notebook sources
 * - Web Search: live Tavily Search (temporary, never ingested into DB)
 * - Combined: notebook RAG + live Tavily Search in parallel
 */
export function ChatPanel({ notebookId }: ChatPanelProps) {
  const { data: sources = [], isLoading: isLoadingSources } =
    useSources(notebookId);

  const [mode, setMode] = useState<ChatMode>("notebook");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const readyCount = sources.filter((s) => s.status === "ready").length;
  const hasReadySources = readyCount > 0;
  const activeModeMeta =
    CHAT_MODE_OPTIONS.find((opt) => opt.id === mode) ?? CHAT_MODE_OPTIONS[0];
  const needsReadySourcesToChat = mode === "notebook";
  const canInteract = !needsReadySourcesToChat || hasReadySources;
  const canSend = canInteract && !isSending && input.trim().length > 0;

  // Auto-scroll smoothly when new messages arrive.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  async function sendQuestion(rawQuestion: string) {
    const question = rawQuestion.trim();
    if (!question || !canInteract || isSending) return;

    setError(null);
    setInput("");

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
      mode,
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsSending(true);

    try {
      const response = await askNotebookQuestion(notebookId, question, mode);
      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: response.answer,
        mode: response.mode ?? mode,
        citations: response.citations,
        webCitations: response.webCitations,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to answer your question right now. Please try again."
      );
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(input);
  }

  return (
    <div className="flex h-full min-w-0 flex-col bg-main">
      {/* Panel header with 3-mode selector */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2 sm:px-6">
        <div
          role="group"
          aria-label="Chat search mode"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-secondary p-1"
        >
          {CHAT_MODE_OPTIONS.map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                disabled={isSending}
                onClick={() => {
                  setMode(id);
                  setError(null);
                }}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition disabled:opacity-60 ${
                  active
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted hover:bg-hover hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-muted">
          {mode === "web"
            ? "Live web search"
            : hasReadySources
              ? `${readyCount} ready ${readyCount === 1 ? "source" : "sources"}`
              : mode === "combined"
                ? "Web only (no ready sources)"
                : "No ready sources"}
        </span>
      </div>

      {/* Scrollable conversation stream */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col space-y-5">
          {isLoadingSources && mode === "notebook" ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Loader2 className="h-5 w-5 animate-spin text-accent" />
              <p className="mt-2 text-xs text-muted">
                Checking notebook sources...
              </p>
            </div>
          ) : !canInteract && messages.length === 0 ? (
            <div className="mx-auto max-w-md rounded-xl border border-dashed border-border bg-card p-8 text-center">
              <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-primary/25 bg-accent-soft text-accent">
                <Sparkles className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold text-foreground">
                Add a source to start learning
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                Upload a PDF, TXT, VTT, YouTube link, or webpage in the Sources
                panel and wait until its status shows{" "}
                <span className="font-medium text-success">Ready</span>, or
                switch to{" "}
                <button
                  type="button"
                  onClick={() => setMode("web")}
                  className="font-medium text-accent underline underline-offset-2"
                >
                  Web Search
                </button>
                .
              </p>
            </div>
          ) : messages.length === 0 ? (
            <div className="py-12 text-center sm:py-16">
              <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-primary/25 bg-accent-soft text-accent">
                <activeModeMeta.Icon className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-foreground">
                {activeModeMeta.emptyTitle}
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
                {activeModeMeta.emptyDescription}
              </p>

              <div className="mx-auto mt-7 grid max-w-2xl gap-2.5 sm:grid-cols-3">
                {SUGGESTED_QUESTIONS[mode].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void sendQuestion(suggestion)}
                    className="rounded-lg border border-border bg-card p-3 text-left text-xs leading-relaxed text-foreground transition hover:border-primary/50 hover:bg-secondary"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => {
              const notebookCitations = message.citations ?? [];
              const webCitations = message.webCitations ?? [];
              const showGroupLabels =
                notebookCitations.length > 0 && webCitations.length > 0;

              return (
                <div
                  key={message.id}
                  className={`flex flex-col ${
                    message.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  {message.role === "assistant" && message.mode && (
                    <span className="mb-1 inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-muted">
                      {MODE_LABELS[message.mode]}
                    </span>
                  )}

                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      message.role === "user"
                        ? "bg-primary font-medium text-primary-foreground"
                        : "border border-border bg-card text-foreground"
                    }`}
                  >
                    {message.role === "assistant"
                      ? renderAssistantContent(message.content)
                      : message.content}
                  </div>

                  {/* Validated notebook citations */}
                  {message.role === "assistant" &&
                    notebookCitations.length > 0 && (
                      <div className="mt-2 w-full max-w-[90%]">
                        {showGroupLabels && (
                          <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted">
                            Notebook sources
                          </p>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          {notebookCitations.map((citation) => (
                            <CitationBadge
                              key={`${message.id}-${citation.chunkId}`}
                              citation={citation}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Clickable Tavily web source cards */}
                  {message.role === "assistant" && webCitations.length > 0 && (
                    <div className="mt-2.5 w-full max-w-[90%]">
                      <p className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted">
                        Web sources
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {webCitations.map((webCitation) => (
                          <WebCitationCard
                            key={`${message.id}-web-${webCitation.citationNumber}-${webCitation.url}`}
                            citation={webCitation}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex items-start">
              <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                {activeModeMeta.loadingText}
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Fixed bottom composer */}
      <div className="shrink-0 border-t border-border bg-main px-4 py-3 sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          {mode === "combined" && !hasReadySources && !isLoadingSources && (
            <p className="mb-2 text-[11px] text-muted">
              No ready notebook sources yet — Combined mode will answer using
              live web results until a source is ready.
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="mb-2.5 flex items-start gap-2 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-xs text-error"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disabled={!canInteract || isSending}
              placeholder={
                canInteract
                  ? activeModeMeta.placeholder
                  : "Upload a ready source or switch to Web Search"
              }
              className="h-11 flex-1 rounded-lg border border-border bg-card px-4 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!canSend}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
