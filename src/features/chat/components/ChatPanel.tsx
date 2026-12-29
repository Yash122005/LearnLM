import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AlertCircle, Loader2, Send, Sparkles } from "lucide-react";
import { useSources } from "../../sources/hooks/useSources";
import { askNotebookQuestion } from "../services/chat.service";
import type { ChatMessage } from "../types/chat.types";
import { CitationBadge } from "./CitationBadge";

const SUGGESTED_QUESTIONS = [
  "Summarize the main ideas from my sources.",
  "What are the most important points to remember?",
  "Explain the key concepts in simple language.",
];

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
 * Center AI Chat panel — the primary workspace filling all flexible space.
 * Features readable max-width messages, clickable citations, starter prompts,
 * and a composer pinned cleanly at the bottom.
 */
export function ChatPanel({ notebookId }: ChatPanelProps) {
  const { data: sources = [], isLoading: isLoadingSources } =
    useSources(notebookId);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const readyCount = sources.filter((s) => s.status === "ready").length;
  const hasReadySources = readyCount > 0;
  const canSend = hasReadySources && !isSending && input.trim().length > 0;

  // Auto-scroll smoothly when new messages arrive.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  async function sendQuestion(rawQuestion: string) {
    const question = rawQuestion.trim();
    if (!question || !hasReadySources || isSending) return;

    setError(null);
    setInput("");

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsSending(true);

    try {
      const response = await askNotebookQuestion(notebookId, question);
      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: response.answer,
        citations: response.citations,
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
      {/* Subtle panel sub-header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4 sm:px-6">
        <span className="text-sm font-semibold text-foreground">Chat</span>
        {hasReadySources && (
          <span className="text-xs text-muted">
            {readyCount} ready {readyCount === 1 ? "source" : "sources"}
          </span>
        )}
      </div>

      {/* Scrollable conversation stream */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col space-y-5">
          {isLoadingSources ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Loader2 className="h-5 w-5 animate-spin text-accent" />
              <p className="mt-2 text-xs text-muted">
                Checking notebook sources...
              </p>
            </div>
          ) : !hasReadySources ? (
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
                <span className="font-medium text-success">Ready</span>.
              </p>
            </div>
          ) : messages.length === 0 ? (
            /* Empty state with suggested starter questions */
            <div className="py-12 text-center sm:py-16">
              <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-primary/25 bg-accent-soft text-accent">
                <Sparkles className="h-5 w-5" />
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-foreground">
                Ask anything about your notebook
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
                Answers are grounded strictly in your ready sources with
                clickable page, timestamp, and link citations.
              </p>

              <div className="mx-auto mt-7 grid max-w-2xl gap-2.5 sm:grid-cols-3">
                {SUGGESTED_QUESTIONS.map((suggestion) => (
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
            messages.map((message) => (
              <div
                key={message.id}
                className={`flex flex-col ${
                  message.role === "user" ? "items-end" : "items-start"
                }`}
              >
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

                {/* Clickable backend-validated citations */}
                {message.role === "assistant" &&
                  message.citations &&
                  message.citations.length > 0 && (
                    <div className="mt-2 flex max-w-[90%] flex-wrap gap-1.5">
                      {message.citations.map((citation) => (
                        <CitationBadge
                          key={`${message.id}-${citation.chunkId}`}
                          citation={citation}
                        />
                      ))}
                    </div>
                  )}
              </div>
            ))
          )}

          {isSending && (
            <div className="flex items-start">
              <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
                Searching sources and generating answer...
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Fixed bottom composer */}
      <div className="shrink-0 border-t border-border bg-main px-4 py-3 sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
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
              disabled={!hasReadySources || isSending}
              placeholder={
                hasReadySources
                  ? "Ask a question about your sources..."
                  : "Upload a ready source to start chatting"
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
