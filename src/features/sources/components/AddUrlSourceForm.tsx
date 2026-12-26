import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createUrlSourceSchema,
  SOURCE_TITLE_MAX,
  type UrlSourceFormValues,
} from "../schemas/source.schema";
import type { UrlSourceType } from "../types/source.types";

interface AddUrlSourceFormProps {
  sourceType: UrlSourceType;
  isSubmitting?: boolean;
  serverError?: string | null;
  onSubmit: (values: UrlSourceFormValues) => Promise<void> | void;
  onCancel: () => void;
}

/**
 * Reusable form for adding either a YouTube link or a webpage URL source.
 * Uses React Hook Form + Zod validation.
 */
export function AddUrlSourceForm({
  sourceType,
  isSubmitting = false,
  serverError = null,
  onSubmit,
  onCancel,
}: AddUrlSourceFormProps) {
  const isYouTube = sourceType === "youtube";

  // Build the matching Zod schema (strict YouTube domain check vs generic http/https URL).
  const schema = useMemo(() => createUrlSourceSchema(sourceType), [sourceType]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<UrlSourceFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: "",
      url: "",
    },
  });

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
        <label
          htmlFor={`source-title-${sourceType}`}
          className="mb-1 block text-sm font-medium text-foreground"
        >
          Title <span className="text-error">*</span>
        </label>
        <input
          id={`source-title-${sourceType}`}
          type="text"
          autoFocus
          maxLength={SOURCE_TITLE_MAX}
          disabled={isSubmitting}
          placeholder={
            isYouTube
              ? "e.g., Operating Systems Lecture 1"
              : "e.g., PostgreSQL Row Level Security Docs"
          }
          className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
          {...register("title")}
        />
        {errors.title && (
          <p className="mt-1 text-xs text-error">{errors.title.message}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`source-url-${sourceType}`}
          className="mb-1 block text-sm font-medium text-foreground"
        >
          {isYouTube ? "YouTube URL" : "Webpage URL"}{" "}
          <span className="text-error">*</span>
        </label>
        <input
          id={`source-url-${sourceType}`}
          type="url"
          disabled={isSubmitting}
          placeholder={
            isYouTube
              ? "https://www.youtube.com/watch?v=..."
              : "https://example.com/article"
          }
          className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
          {...register("url")}
        />
        {errors.url && (
          <p className="mt-1 text-xs text-error">{errors.url.message}</p>
        )}
      </div>

      <p className="text-xs text-muted">
        {isYouTube
          ? "Only the link is saved right now. Transcript extraction will be added in a later step."
          : "Only the link is saved right now. Webpage reading will be added in a later step."}
      </p>

      <div className="flex items-center justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground transition hover:bg-card disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting
            ? "Adding..."
            : isYouTube
              ? "Add YouTube link"
              : "Add webpage"}
        </button>
      </div>
    </form>
  );
}
