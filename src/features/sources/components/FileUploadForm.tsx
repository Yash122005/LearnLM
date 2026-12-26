import { useRef, useState, type ChangeEvent } from "react";
import { FileText, Upload } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ACCEPTED_FILE_INPUT,
  MAX_FILE_SIZE_LABEL,
  SOURCE_TITLE_MAX,
  sourceTitleSchema,
  validateSourceFile,
} from "../schemas/source.schema";

const fileUploadTitleSchema = z.object({
  title: sourceTitleSchema,
});

type FileUploadTitleValues = z.infer<typeof fileUploadTitleSchema>;

interface FileUploadFormProps {
  isSubmitting?: boolean;
  serverError?: string | null;
  onSubmit: (data: { file: File; title: string }) => Promise<void> | void;
  onCancel: () => void;
}

/**
 * Turns a filename like "lecture_notes.pdf" into a friendly default title.
 */
function titleFromFileName(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  const baseName = lastDot > 0 ? fileName.slice(0, lastDot) : fileName;
  return baseName.replace(/[_-]+/g, " ").trim().slice(0, SOURCE_TITLE_MAX);
}

/**
 * Formats file size into a short readable string (KB or MB).
 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Form for selecting, validating, and uploading a PDF, TXT, or VTT file
 * to private Supabase Storage.
 */
export function FileUploadForm({
  isSubmitting = false,
  serverError = null,
  onSubmit,
  onCancel,
}: FileUploadFormProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<FileUploadTitleValues>({
    resolver: zodResolver(fileUploadTitleSchema),
    defaultValues: {
      title: "",
    },
  });

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setFileError(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    // Run client-side size, extension, and MIME checks right away for fast feedback.
    const check = validateSourceFile(file);
    if (!check.ok) {
      setSelectedFile(null);
      setFileError(check.message);
      event.target.value = "";
      return;
    }

    setSelectedFile(file);

    // Auto-fill the title if the user has not typed one yet.
    if (!getValues("title").trim()) {
      setValue("title", titleFromFileName(file.name), { shouldValidate: true });
    }
  }

  async function handleFormSubmit(values: FileUploadTitleValues) {
    if (!selectedFile) {
      setFileError("Please select a PDF, TXT, or VTT file to upload.");
      return;
    }

    const check = validateSourceFile(selectedFile);
    if (!check.ok) {
      setFileError(check.message);
      return;
    }

    setFileError(null);
    await onSubmit({ file: selectedFile, title: values.title });
  }

  return (
    <form
      onSubmit={handleSubmit(handleFormSubmit)}
      noValidate
      className="space-y-4"
    >
      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error"
        >
          {serverError}
        </div>
      )}

      {/* Hidden native file input triggered by the custom upload box */}
      <div>
        <span className="mb-1 block text-sm font-medium text-foreground">
          File <span className="text-error">*</span>
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_FILE_INPUT}
          onChange={handleFileChange}
          disabled={isSubmitting}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isSubmitting}
          className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary px-4 py-6 text-center transition hover:border-primary/60 hover:bg-secondary/80 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {selectedFile ? (
            <>
              <FileText className="h-7 w-7 text-accent" />
              <p className="mt-2 max-w-full truncate text-sm font-medium text-foreground">
                {selectedFile.name}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {formatFileSize(selectedFile.size)} · Click to choose a
                different file
              </p>
            </>
          ) : (
            <>
              <Upload className="h-7 w-7 text-accent" />
              <p className="mt-2 text-sm font-medium text-foreground">
                Click to choose a file
              </p>
              <p className="mt-0.5 text-xs text-muted">
                PDF, TXT, or VTT · Max {MAX_FILE_SIZE_LABEL}
              </p>
            </>
          )}
        </button>

        {fileError && <p className="mt-1.5 text-xs text-error">{fileError}</p>}
      </div>

      <div>
        <label
          htmlFor="upload-source-title"
          className="mb-1 block text-sm font-medium text-foreground"
        >
          Title <span className="text-error">*</span>
        </label>
        <input
          id="upload-source-title"
          type="text"
          maxLength={SOURCE_TITLE_MAX}
          disabled={isSubmitting}
          placeholder="e.g., Chapter 3 Lecture Slides"
          className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
          {...register("title")}
        />
        {errors.title && (
          <p className="mt-1 text-xs text-error">{errors.title.message}</p>
        )}
      </div>

      <p className="text-xs text-muted">
        Files are uploaded to private storage. Basic file checks run here for
        quick feedback; full backend file verification happens during processing
        in Day 4.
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
          {isSubmitting ? "Uploading..." : "Upload source"}
        </button>
      </div>
    </form>
  );
}
