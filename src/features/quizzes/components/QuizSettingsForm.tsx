import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Sparkles } from "lucide-react";
import {
  QUIZ_TOPIC_MAX,
  quizSettingsSchema,
  type QuizSettingsFormValues,
} from "../schemas/quiz.schema";
import type {
  QuizDifficulty,
  QuizQuestionCount,
  QuizQuestionType,
} from "../types/quiz.types";

interface QuizSettingsFormProps {
  isSubmitting: boolean;
  serverError: string | null;
  readySourceCount: number;
  onSubmit: (values: QuizSettingsFormValues) => Promise<void> | void;
  onCancel: () => void;
}

const QUESTION_COUNTS: QuizQuestionCount[] = [5, 10, 15];

const DIFFICULTIES: { value: QuizDifficulty; label: string }[] = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

const QUESTION_TYPES: {
  value: QuizQuestionType;
  label: string;
  hint: string;
}[] = [
  { value: "mcq", label: "Multiple Choice", hint: "4 options per question" },
  { value: "true_false", label: "True / False", hint: "Quick concept checks" },
];

/**
 * Form for configuring a new AI-generated quiz.
 * Uses React Hook Form + Zod (`quizSettingsSchema`).
 */
export function QuizSettingsForm({
  isSubmitting,
  serverError,
  readySourceCount,
  onSubmit,
  onCancel,
}: QuizSettingsFormProps) {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<QuizSettingsFormValues>({
    resolver: zodResolver(quizSettingsSchema),
    defaultValues: {
      questionCount: 5,
      difficulty: "medium",
      questionType: "mcq",
      topic: "",
    },
  });

  const questionCount = useWatch({ control, name: "questionCount" });
  const difficulty = useWatch({ control, name: "difficulty" });
  const questionType = useWatch({ control, name: "questionType" });
  const topicValue = useWatch({ control, name: "topic" }) ?? "";

  const hasReadySources = readySourceCount > 0;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {!hasReadySources && (
        <div
          role="alert"
          className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning"
        >
          Wait for at least one source to finish processing (Ready) before
          generating a quiz.
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error"
        >
          {serverError}
        </div>
      )}

      {/* Question count */}
      <div>
        <span className="mb-1.5 block text-sm font-medium text-foreground">
          Number of questions
        </span>
        <div className="grid grid-cols-3 gap-2">
          {QUESTION_COUNTS.map((count) => {
            const active = questionCount === count;
            return (
              <button
                key={count}
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  setValue("questionCount", count, { shouldValidate: true })
                }
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition disabled:opacity-60 ${
                  active
                    ? "border-primary bg-accent-soft text-foreground ring-1 ring-primary/40"
                    : "border-border bg-secondary text-muted hover:border-border-strong hover:text-foreground"
                }`}
              >
                {count}
              </button>
            );
          })}
        </div>
      </div>

      {/* Difficulty */}
      <div>
        <span className="mb-1.5 block text-sm font-medium text-foreground">
          Difficulty
        </span>
        <div className="grid grid-cols-3 gap-2">
          {DIFFICULTIES.map(({ value, label }) => {
            const active = difficulty === value;
            return (
              <button
                key={value}
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  setValue("difficulty", value, { shouldValidate: true })
                }
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition disabled:opacity-60 ${
                  active
                    ? "border-primary bg-accent-soft text-foreground ring-1 ring-primary/40"
                    : "border-border bg-secondary text-muted hover:border-border-strong hover:text-foreground"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Question type */}
      <div>
        <span className="mb-1.5 block text-sm font-medium text-foreground">
          Question type
        </span>
        <div className="grid grid-cols-2 gap-2">
          {QUESTION_TYPES.map(({ value, label, hint }) => {
            const active = questionType === value;
            return (
              <button
                key={value}
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  setValue("questionType", value, { shouldValidate: true })
                }
                className={`rounded-lg border px-3 py-2.5 text-left transition disabled:opacity-60 ${
                  active
                    ? "border-primary bg-accent-soft ring-1 ring-primary/40"
                    : "border-border bg-secondary hover:border-border-strong"
                }`}
              >
                <span className="block text-sm font-medium text-foreground">
                  {label}
                </span>
                <span className="mt-0.5 block text-[11px] text-muted">
                  {hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional topic */}
      <div>
        <div className="mb-1 flex items-center justify-between">
          <label
            htmlFor="quiz-topic"
            className="text-sm font-medium text-foreground"
          >
            Focus topic <span className="text-muted">(optional)</span>
          </label>
          <span className="text-xs text-muted">
            {topicValue.trim().length}/{QUIZ_TOPIC_MAX}
          </span>
        </div>
        <input
          id="quiz-topic"
          type="text"
          disabled={isSubmitting}
          placeholder="Leave blank to cover the whole notebook"
          className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
          {...register("topic")}
        />
        {errors.topic && (
          <p className="mt-1 text-xs text-error">{errors.topic.message}</p>
        )}
      </div>

      <div className="flex items-center justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting || !hasReadySources}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Generate quiz
            </>
          )}
        </button>
      </div>
    </form>
  );
}
