/**
 * Reads the safe `{ error: "..." }` JSON message returned by a Supabase Edge
 * Function HTTP error response, falling back to a friendly default message.
 */
export async function extractEdgeFunctionError(
  error: unknown,
  fallback: string
): Promise<string> {
  if (error && typeof error === "object" && "context" in error) {
    const response = (error as { context?: Response }).context;
    if (response && typeof response.json === "function") {
      const body = await response.json().catch(() => null);
      if (body && typeof body.error === "string" && body.error.trim()) {
        return body.error;
      }
    }
  }
  return fallback;
}
