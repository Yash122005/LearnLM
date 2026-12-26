import { z } from "zod";

/**
 * Validates required server-side environment variables once when accessed.
 * Lazy validation lets utility modules and tests run without needing live keys.
 */
const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  SUPABASE_URL: z.string().url("SUPABASE_URL must be a valid URL."),
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .min(1, "SUPABASE_SERVICE_ROLE_KEY is required."),
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is required."),
  TAVILY_API_KEY: z.string().optional(),
  INNGEST_EVENT_KEY: z.string().optional(),
  INNGEST_SIGNING_KEY: z.string().optional(),
});

export type WorkerEnv = z.infer<typeof envSchema>;

let cachedEnv: WorkerEnv | null = null;

/**
 * Returns validated worker environment variables.
 * Throws a clear startup error if a required server secret is missing.
 */
export function getWorkerEnv(): WorkerEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid worker environment configuration: ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
