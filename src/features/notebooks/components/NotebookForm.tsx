import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  NOTEBOOK_DESCRIPTION_MAX,
  NOTEBOOK_TITLE_MAX,
  notebookSchema,
  type NotebookFormValues,
} from "../schemas/notebook.schema";

interface NotebookFormProps {
  defaultValues?: {
    title: string;
    description?: string | null;
  };
  submitLabel: string;
  submittingLabel?: string;
  isSubmitting?: boolean;
  serverError?: string | null;
  onSubmit: (values: NotebookFormValues) => Promise<void> | void;
  onCancel?: () => void;
}

/**
 * Reusable form for both creating and editing notebooks.
 * Validates inputs with Zod (`notebookSchema`) and React Hook Form.
 */
export function NotebookForm({
  defaultValues,
  submitLabel,
  submittingLabel = "Saving...",
  isSubmitting = false,
  serverError = null,
  onSubmit,
  onCancel,
}: NotebookFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<NotebookFormValues>({
    resolver: zodResolver(notebookSchema),
    defaultValues: {
      title: defaultValues?.title ?? "",
      description: defaultValues?.description ?? "",
    },
  });

  // Sync form fields when the user switches between creating and editing notebooks.
  useEffect(() => {
    reset({
      title: defaultValues?.title ?? "",
      description: defaultValues?.description ?? "",
    });
  }, [defaultValues?.title, defaultValues?.description, reset]);

  // `useWatch` avoids the React Compiler warning emitted by `useForm().watch()`.
  const titleValue = useWatch({ control, name: "title" }) ?? "";
  const descriptionValue = useWatch({ control, name: "description" }) ?? "";

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error"
        >
          {serverError}
        </div>
      )}

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label
            htmlFor="notebook-title"
            className="text-sm font-medium text-foreground"
          >
            Title <span className="text-error">*</span>
          </label>
          <span className="text-xs text-muted">
            {titleValue.trim().length}/{NOTEBOOK_TITLE_MAX}
          </span>
        </div>
        <input
          id="notebook-title"
          type="text"
          autoFocus
          disabled={isSubmitting}
          placeholder="e.g., Operating Systems Exam Prep"
          className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
          {...register("title")}
        />
        {errors.title && (
          <p className="mt-1 text-xs text-error">{errors.title.message}</p>
        )}
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label
            htmlFor="notebook-description"
            className="text-sm font-medium text-foreground"
          >
            Description <span className="text-muted">(optional)</span>
          </label>
          <span className="text-xs text-muted">
            {descriptionValue.trim().length}/{NOTEBOOK_DESCRIPTION_MAX}
          </span>
        </div>
        <textarea
          id="notebook-description"
          rows={4}
          disabled={isSubmitting}
          placeholder="What topics or goals does this notebook cover?"
          className="w-full resize-none rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
          {...register("description")}
        />
        {errors.description && (
          <p className="mt-1 text-xs text-error">
            {errors.description.message}
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-2.5 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-card disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? submittingLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}
