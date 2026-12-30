import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
} from "lucide-react";
import type { Flashcard, FlashcardDeckSession } from "../types/flashcard.types";

interface FlashcardViewerProps {
  session: FlashcardDeckSession;
  onExit: () => void;
}

type CardReviewStatus = "known" | "review";

/**
 * Returns a shuffled shallow copy using the Fisher-Yates algorithm.
 */
function shuffleCards(items: Flashcard[]): Flashcard[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Interactive flashcard deck viewer inside the center panel of NotebookPage.
 * Supports smooth 3D card flip, previous/next navigation, shuffle, and
 * temporary session-only Known / Needs Review tracking.
 */
export function FlashcardViewer({ session, onExit }: FlashcardViewerProps) {
  const { deck } = session;

  const [orderedCards, setOrderedCards] = useState<Flashcard[]>(session.cards);
  const [isShuffled, setIsShuffled] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewStatus, setReviewStatus] = useState<
    Record<string, CardReviewStatus>
  >({});

  const totalCards = orderedCards.length;
  const currentCard = orderedCards[currentIndex];
  const currentStatus = currentCard ? reviewStatus[currentCard.id] : undefined;

  const knownCount = orderedCards.filter(
    (card) => reviewStatus[card.id] === "known"
  ).length;
  const needsReviewCount = orderedCards.filter(
    (card) => reviewStatus[card.id] === "review"
  ).length;

  const progressPercent =
    totalCards > 0 ? Math.round(((currentIndex + 1) / totalCards) * 100) : 0;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "ArrowRight") {
        setIsFlipped(false);
        setCurrentIndex((prev) => Math.min(totalCards - 1, prev + 1));
      } else if (event.key === "ArrowLeft") {
        setIsFlipped(false);
        setCurrentIndex((prev) => Math.max(0, prev - 1));
      }
    }

    if (totalCards === 0) return;
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [totalCards]);

  function handleToggleShuffle() {
    setIsFlipped(false);
    setCurrentIndex(0);
    if (isShuffled) {
      setOrderedCards(session.cards);
      setIsShuffled(false);
    } else {
      setOrderedCards(shuffleCards(session.cards));
      setIsShuffled(true);
    }
  }

  function handleMarkStatus(status: CardReviewStatus) {
    if (!currentCard) return;

    setReviewStatus((prev) => {
      const next = { ...prev };
      if (next[currentCard.id] === status) {
        delete next[currentCard.id];
      } else {
        next[currentCard.id] = status;
      }
      return next;
    });
  }

  function handleGoToCard(nextIndex: number) {
    setIsFlipped(false);
    setCurrentIndex(nextIndex);
  }

  if (totalCards === 0 || !currentCard) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-main p-6 text-center">
        <p className="text-sm font-medium text-foreground">
          This flashcard deck has no cards to display.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to chat
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-main">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-secondary px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-hover"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Chat
            </button>
            <h2 className="truncate text-sm font-semibold text-foreground sm:text-base">
              {deck.title}
            </h2>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
            <span>
              Card {currentIndex + 1} of {totalCards}
            </span>
            <span className="text-success">{knownCount} known</span>
            <span className="text-warning">{needsReviewCount} review</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleShuffle}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
            isShuffled
              ? "border-primary bg-accent-soft text-foreground"
              : "border-border bg-card text-foreground hover:bg-hover"
          }`}
        >
          {isShuffled ? (
            <>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset order
            </>
          ) : (
            <>
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle
            </>
          )}
        </button>
      </div>

      {/* Progress bar */}
      <div className="h-1 shrink-0 bg-secondary">
        <div
          className="h-full bg-primary transition-all duration-200"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Card stage */}
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-6 sm:px-6">
        <div className="w-full max-w-xl">
          {/* 3D Flip Card */}
          <div style={{ perspective: "1000px" }}>
            <button
              type="button"
              onClick={() => setIsFlipped((prev) => !prev)}
              aria-label={
                isFlipped
                  ? "Show front of flashcard"
                  : "Flip flashcard to reveal answer"
              }
              className="relative block h-72 w-full cursor-pointer text-left transition-transform duration-500 focus-visible:rounded-2xl sm:h-80"
              style={{
                transformStyle: "preserve-3d",
                transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
              }}
            >
              {/* Front face */}
              <div
                className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
                style={{
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded border border-border bg-secondary px-2 py-0.5 font-medium text-muted">
                    Concept / Question
                  </span>
                  <span className="rounded border border-border bg-secondary px-2 py-0.5 capitalize text-foreground-secondary">
                    {currentCard.difficulty}
                  </span>
                </div>

                <p className="text-center text-lg font-medium leading-relaxed text-foreground sm:text-xl">
                  {currentCard.front}
                </p>

                <p className="text-center text-xs text-muted">
                  Click card (or press Enter / Space) to reveal answer
                </p>
              </div>

              {/* Back face */}
              <div
                className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-primary/40 bg-card p-6 shadow-sm sm:p-8"
                style={{
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                  transform: "rotateY(180deg)",
                }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded border border-primary/30 bg-accent-soft px-2 py-0.5 font-medium text-accent">
                    Answer
                  </span>
                  <span className="rounded border border-border bg-secondary px-2 py-0.5 capitalize text-foreground-secondary">
                    {currentCard.difficulty}
                  </span>
                </div>

                <p className="text-center text-base leading-relaxed text-foreground sm:text-lg">
                  {currentCard.back}
                </p>

                <p className="text-center text-xs text-muted">
                  Click card to flip back
                </p>
              </div>
            </button>
          </div>

          {/* Temporary session review status */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => handleMarkStatus("review")}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-medium transition ${
                currentStatus === "review"
                  ? "border-warning bg-warning/15 text-warning"
                  : "border-border bg-card text-foreground hover:bg-hover"
              }`}
            >
              <RotateCcw className="h-4 w-4" />
              Needs review
            </button>
            <button
              type="button"
              onClick={() => handleMarkStatus("known")}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-medium transition ${
                currentStatus === "known"
                  ? "border-success bg-success/15 text-success"
                  : "border-border bg-card text-foreground hover:bg-hover"
              }`}
            >
              <Check className="h-4 w-4" />
              Known
            </button>
          </div>

          <p className="mt-2.5 text-center text-[11px] text-muted">
            Use arrow keys to switch cards. Known / Needs review marks apply to
            this session only.
          </p>
        </div>
      </div>

      {/* Footer navigation */}
      <div className="flex shrink-0 items-center justify-between border-t border-border bg-secondary px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => handleGoToCard(Math.max(0, currentIndex - 1))}
          disabled={currentIndex === 0}
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>

        <span className="text-xs font-medium text-muted">
          {currentIndex + 1} / {totalCards}
        </span>

        <button
          type="button"
          onClick={() =>
            handleGoToCard(Math.min(totalCards - 1, currentIndex + 1))
          }
          disabled={currentIndex === totalCards - 1}
          className="inline-flex items-center gap-1 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
