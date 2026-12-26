import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../../../lib/supabase/client";

// Result returned after registering a new user.
export interface SignUpResult {
  user: User | null;
  session: Session | null;
  requiresEmailConfirmation: boolean;
}

/**
 * Registers a new user with email, password, and full name.
 * Sets `requiresEmailConfirmation` to true when Supabase awaits email verification.
 */
export async function signUp(
  email: string,
  password: string,
  fullName: string
): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: fullName.trim(),
      },
      // Redirect back to the login page after the user clicks the confirmation link.
      emailRedirectTo: `${window.location.origin}/login`,
    },
  });

  if (error) {
    throw error;
  }

  return {
    user: data.user,
    session: data.session,
    requiresEmailConfirmation: Boolean(data.user && !data.session),
  };
}

/**
 * Signs in an existing user using email and password.
 */
export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Signs out the current user and clears the Supabase session.
 */
export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}

/**
 * Fetches the currently authenticated user from Supabase.
 * Returns null if unauthenticated or if the request fails.
 */
export async function getCurrentUser(): Promise<User | null> {
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    return null;
  }

  return data.user;
}

/**
 * Converts a Supabase Auth error into a short, user-friendly message
 * so internal error details are never shown directly in the UI.
 */
export function getAuthErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  if (
    typeof error !== "object" ||
    error === null ||
    !("message" in error) ||
    typeof (error as { message: unknown }).message !== "string"
  ) {
    return fallback;
  }

  const code =
    "code" in error && typeof (error as { code: unknown }).code === "string"
      ? (error as { code: string }).code
      : "";
  const message = (error as { message: string }).message.toLowerCase();

  if (code === "invalid_credentials" || message.includes("invalid login")) {
    return "Invalid email or password.";
  }

  if (code === "email_not_confirmed" || message.includes("not confirmed")) {
    return "Please confirm your email address before signing in.";
  }

  if (code === "user_already_exists" || message.includes("already registered")) {
    return "An account with this email already exists.";
  }

  if (code.includes("rate_limit") || message.includes("rate limit")) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  if (code === "weak_password") {
    return "Please choose a stronger password.";
  }

  if (message.includes("network") || message.includes("fetch")) {
    return "Network error. Please check your internet connection.";
  }

  return fallback;
}

/**
 * Fetches the current Supabase session, or null if none exists.
 */
export async function getCurrentSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    return null;
  }

  return data.session;
}
