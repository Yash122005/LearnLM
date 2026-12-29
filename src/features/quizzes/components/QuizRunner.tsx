import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Send,
  Trophy,
  XCircle,
} from "lucide-react";
import { Modal } from "../../../components/ui/Modal";
import { useSubmitQuiz } from "../hooks/useQuizzes";
import type {
  GeneratedQuizSession,
  QuizSubmissionResult,
} from "../types/quiz.types";

interface QuizRunnerProps {
  session: GeneratedQuizSession;
  onExit: () => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D"];

function getScoreSummaryLabel(percentage: number): string {
  if (percentage >= 80) return "Great work! You have a strong grasp of this material.";
  if (percentage >= 60) return "Solid effort! Review the missed explanations below.";
  return "Good practice run! Check the explanations below and try again.";
}

/**
 * Interactive quiz workspace displayed in the center panel of NotebookPage.
 * - During the quiz: stores answer selections locally in React state.
 * - On submit: sends selections to the `submit-quiz` Edge Function so grading
 *   and answer-key retrieval happen strictly on the backend.
 * - After grading: displays final score and per-question review with explanations.
 */
export function QuizRunner({ session, onExit }: QuizRunnerProps) {
  const { quiz, questions } = session;
  const totalQuestions = questions.length;

  const submitQuizMutation = useSubmitQuiz();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, string>
  >({});
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<QuizSubmissionResult | null>(null);

  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter((q) =>
    Boolean(selectedAnswers[q.id])
  ).length;
  const unansweredCount = totalQuestions - answeredCount;
  const progressPercent =
    totalQuestions > 0
      ? Math.round(((currentIndex + 1) / totalQuestions) * 100)
      : 0;

  function handleSelectOption(option: string) {
    if (!currentQuestion || result || submitQuizMutation.isPending) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: option,
    }));
  }

  async function handleConfirmSubmit() {
    setIsConfirmOpen(false);
    setSubmitError(null);

    const answers = Object.entries(selectedAnswers).map(
      ([questionId, selectedAnswer]) => ({
        questionId,
        selectedAnswer,
      })
    );

    try {
      const graded = await submitQuizMutation.mutateAsync({
        quizId: quiz.id,
        answers,
      });
      setResult(graded);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Unable to grade your quiz right now. Please try again."
      );
    }
  }

  function handleRetake() {
    setSelectedAnswers({});
    setResult(null);
    setSubmitError(null);
    setCurrentIndex(0);
  }

  if (totalQuestions === 0 || !currentQuestion) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-main p-6 text-center">
        <p className="text-sm font-medium text-foreground">
          This quiz has no questions to display.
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
      {/* Quiz header */}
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
              {quiz.title}
            </h2>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
            <span className="rounded border border-border bg-card px-1.5 py-0.5 capitalize text-foreground-secondary">
              {quiz.difficulty}
            </span>
            <span className="rounded border border-border bg-card px-1.5 py-0.5 text-foreground-secondary">
              {quiz.questionType === "mcq" ? "Multiple Choice" : "True / False"}
            </span>
            <span>
              {result
                ? `Score: ${result.score.correct}/${result.score.total} (${result.score.percentage}%)`
                : `${answeredCount} of ${totalQuestions} answered`}
            </span>
          </div>
        </div>

        {!result ? (
          <button
            type="button"
            disabled={submitQuizMutation.isPending}
            onClick={() => setIsConfirmOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          >
            {submitQuizMutation.isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Grading...
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                Submit
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleRetake}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition hover:bg-hover sm:text-sm"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retake
          </button>
        )}
      </div>

      {/* Progress bar */}
      <div className="h-1 shrink-0 bg-secondary">
        <div
          className="h-full bg-primary transition-all duration-200"
          style={{ width: `${result ? 100 : progressPercent}%` }}
        />
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-2xl space-y-5">
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-error/30 bg-error/10 px-3.5 py-2.5 text-sm text-error"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {result ? (
            <>
              {/* Score summary card */}
              <div className="rounded-xl border border-border bg-card p-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-primary/25 bg-accent-soft text-accent">
                  <Trophy className="h-6 w-6" />
                </div>
                <p className="mt-3 text-3xl font-bold tracking-tight text-foreground">
                  {result.score.correct} / {result.score.total}
                </p>
                <p className="mt-1 text-sm font-medium text-accent">
                  {result.score.percentage}% score
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                  {getScoreSummaryLabel(result.score.percentage)}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-hover"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Retake quiz
                  </button>
                  <button
                    type="button"
                    onClick={onExit}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to chat
                  </button>
                </div>
              </div>

              {/* Per-question answer review */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-foreground">
                  Answer Review
                </h3>
                {result.results.map((item, idx) => {
                  const wasAnswered = item.selectedAnswer !== null;
                  return (
                    <div
                      key={item.questionId}
                      className="rounded-xl border border-border bg-card p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-muted">Question {idx + 1}</span>
                        {item.isCorrect ? (
                          <span className="inline-flex items-center gap-1 rounded border border-success/30 bg-success/10 px-2 py-0.5 font-medium text-success">
                            <CheckCircle2 className="h-3 w-3" />
                            Correct
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded border border-error/30 bg-error/10 px-2 py-0.5 font-medium text-error">
                            <XCircle className="h-3 w-3" />
                            {wasAnswered ? "Incorrect" : "Unanswered"}
                          </span>
                        )}
                      </div>

                      <p className="mt-2.5 text-sm font-medium leading-relaxed text-foreground sm:text-base">
                        {item.question}
                      </p>

                      <div className="mt-3.5 space-y-2">
                        {item.options.map((option, optIdx) => {
                          const isCorrectOption = option === item.correctAnswer;
                          const isUserChoice = option === item.selectedAnswer;
                          const isWrongChoice = isUserChoice && !isCorrectOption;

                          const style = isCorrectOption
                            ? "border-success/40 bg-success/10 text-foreground"
                            : isWrongChoice
                              ? "border-error/40 bg-error/10 text-foreground"
                              : "border-border bg-secondary text-muted";

                          const badge =
                            quiz.questionType === "mcq"
                              ? OPTION_LETTERS[optIdx] ?? String(optIdx + 1)
                              : option === "True"
                                ? "T"
                                : "F";

                          return (
                            <div
                              key={`${item.questionId}-${optIdx}`}
                              className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-sm ${style}`}
                            >
                              <span className="mt-0.5 text-xs font-semibold">
                                {badge}.
                              </span>
                              <span className="flex-1">{option}</span>
                              {isCorrectOption && (
                                <span className="shrink-0 text-[11px] font-medium text-success">
                                  Correct answer
                                </span>
                              )}
                              {isWrongChoice && (
                                <span className="shrink-0 text-[11px] font-medium text-error">
                                  Your answer
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-3.5 rounded-lg border border-border bg-secondary p-3 text-xs leading-relaxed text-foreground-secondary">
                        <span className="font-semibold text-foreground">
                          Explanation:{" "}
                        </span>
                        {item.explanation}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              {/* Step navigator */}
              <div className="flex flex-wrap items-center gap-1.5">
                {questions.map((q, index) => {
                  const isCurrent = index === currentIndex;
                  const isAnswered = Boolean(selectedAnswers[q.id]);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(index)}
                      aria-label={`Go to question ${index + 1}`}
                      className={`h-8 min-w-8 rounded-md border px-2 text-xs font-medium transition ${
                        isCurrent
                          ? "border-primary bg-primary text-primary-foreground"
                          : isAnswered
                            ? "border-primary/40 bg-accent-soft text-foreground"
                            : "border-border bg-card text-muted hover:border-border-strong hover:text-foreground"
                      }`}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>

              {/* Active question card */}
              <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span>
                    Question {currentIndex + 1} of {totalQuestions}
                  </span>
                  <span className="capitalize">
                    {currentQuestion.difficulty}
                  </span>
                </div>

                <h3 className="mt-3 text-base font-medium leading-relaxed text-foreground sm:text-lg">
                  {currentQuestion.question}
                </h3>

                <div className="mt-5 space-y-2.5">
                  {currentQuestion.options.map((option, optionIdx) => {
                    const selected =
                      selectedAnswers[currentQuestion.id] === option;
                    const badge =
                      quiz.questionType === "mcq"
                        ? OPTION_LETTERS[optionIdx] ?? String(optionIdx + 1)
                        : option === "True"
                          ? "T"
                          : "F";

                    return (
                      <button
                        key={`${currentQuestion.id}-${optionIdx}`}
                        type="button"
                        disabled={submitQuizMutation.isPending}
                        onClick={() => handleSelectOption(option)}
                        className={`flex w-full items-start gap-3 rounded-lg border p-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-70 ${
                          selected
                            ? "border-primary bg-accent-soft text-foreground ring-1 ring-primary/40"
                            : "border-border bg-secondary text-foreground hover:border-border-strong hover:bg-hover"
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold ${
                            selected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card text-muted"
                          }`}
                        >
                          {badge}
                        </span>
                        <span className="flex-1 text-sm leading-relaxed">
                          {option}
                        </span>
                        {selected && (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Footer navigation */}
      {!result && (
        <div className="flex shrink-0 items-center justify-between border-t border-border bg-secondary px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0 || submitQuizMutation.isPending}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>

          {currentIndex < totalQuestions - 1 ? (
            <button
              type="button"
              onClick={() =>
                setCurrentIndex((prev) => Math.min(totalQuestions - 1, prev + 1))
              }
              disabled={submitQuizMutation.isPending}
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover disabled:opacity-60"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitQuizMutation.isPending}
              onClick={() => setIsConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover disabled:opacity-60"
            >
              {submitQuizMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Grading...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Finish &amp; submit
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Submit confirmation modal */}
      <Modal
        open={isConfirmOpen}
        title="Submit quiz?"
        description="Your answers will be graded securely on the server."
        onClose={() => setIsConfirmOpen(false)}
      >
        <p className="text-sm text-muted">
          You have answered{" "}
          <span className="font-semibold text-foreground">
            {answeredCount} of {totalQuestions}
          </span>{" "}
          questions.
          {unansweredCount > 0 && (
            <>
              {" "}
              <span className="font-medium text-warning">
                {unansweredCount} unanswered{" "}
                {unansweredCount === 1 ? "question remains" : "questions remain"}.
              </span>
            </>
          )}
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setIsConfirmOpen(false)}
            className="rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-hover"
          >
            Keep editing
          </button>
          <button
            type="button"
            onClick={handleConfirmSubmit}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover"
          >
            Submit &amp; grade
          </button>
        </div>
      </Modal>
    </div>
  );
}
