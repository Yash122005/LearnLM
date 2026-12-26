import { useState } from "react";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LearnLMLogo } from "../../../components/ui/LearnLMLogo";
import { ThemeToggle } from "../../../components/ui/ThemeToggle";
import { loginSchema, type LoginInput } from "../schemas/auth.schema";
import {
  getAuthErrorMessage,
  signIn,
} from "../services/auth.service";
import { useAuth } from "../AuthContext";

interface LocationState {
  from?: { pathname: string };
}

/**
 * Public login page (`/login`).
 * Minimal centered layout framed by fading dashed crosshair guide lines,
 * with Zod validation, Supabase Auth sign-in, and the LearnLM logo mark.
 */
export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authError, clearAuthError } = useAuth();

  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Return to the protected route the user originally tried to open.
  const redirectTo =
    (location.state as LocationState | null)?.from?.pathname ?? "/dashboard";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    clearAuthError();

    try {
      await signIn(values.email, values.password);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setFormError(
        getAuthErrorMessage(
          error,
          "Unable to sign in right now. Please try again."
        )
      );
    }
  }

  const displayedError = formError ?? authError;

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-main px-4 py-12">
      {/* Subtle theme toggle in the top-right corner */}
      <div className="absolute right-5 top-5 z-10">
        <ThemeToggle />
      </div>

      {/* Centered auth frame with fading dashed crosshair grid lines */}
      <div className="relative w-full max-w-[390px]">
        {/* Top horizontal dashed guide */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 -right-16 top-0 h-px border-t border-dashed border-border"
          style={{
            WebkitMaskImage:
              "linear-gradient(to right, transparent, black 16%, black 84%, transparent)",
            maskImage:
              "linear-gradient(to right, transparent, black 16%, black 84%, transparent)",
          }}
        />
        {/* Bottom horizontal dashed guide */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 -right-16 bottom-0 h-px border-b border-dashed border-border"
          style={{
            WebkitMaskImage:
              "linear-gradient(to right, transparent, black 16%, black 84%, transparent)",
            maskImage:
              "linear-gradient(to right, transparent, black 16%, black 84%, transparent)",
          }}
        />
        {/* Left vertical dashed guide */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -top-16 left-0 w-px border-l border-dashed border-border"
          style={{
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent, black 16%, black 84%, transparent)",
            maskImage:
              "linear-gradient(to bottom, transparent, black 16%, black 84%, transparent)",
          }}
        />
        {/* Right vertical dashed guide */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -top-16 right-0 w-px border-r border-dashed border-border"
          style={{
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent, black 16%, black 84%, transparent)",
            maskImage:
              "linear-gradient(to bottom, transparent, black 16%, black 84%, transparent)",
          }}
        />

        {/* Inner form surface */}
        <div className="relative bg-main px-8 py-10 sm:px-10 sm:py-11">
          {/* Centered LearnLM logo + wordmark */}
          <div className="mb-8 flex justify-center">
            <LearnLMLogo
              sizeClassName="h-10 w-10"
              wordmarkClassName="text-[22px] font-semibold tracking-tight text-foreground"
            />
          </div>

          {/* Auth error banner */}
          {displayedError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-xs text-error"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{displayedError}</span>
            </div>
          )}

          {/* Login form */}
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-medium text-foreground"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                autoFocus
                disabled={isSubmitting}
                placeholder="you@example.com"
                className="h-10 w-full rounded-lg border border-border bg-card px-3.5 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
                {...register("email")}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-error">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-medium text-foreground"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  disabled={isSubmitting}
                  placeholder="••••••••"
                  className="h-10 w-full rounded-lg border border-border bg-card px-3.5 pr-10 text-sm text-foreground outline-none transition placeholder:tracking-widest placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted transition hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-error">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-primary-hover/60 bg-primary text-sm font-semibold text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          {/* Subtle link to signup */}
          <p className="mt-6 text-center text-xs text-muted">
            Don&apos;t have an account?{" "}
            <Link
              to="/signup"
              className="font-medium text-accent transition hover:underline"
            >
              Create one
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
